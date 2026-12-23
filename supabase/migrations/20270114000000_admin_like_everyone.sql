-- A switch for admins: the same rules as for everyone else. The admin area stays open to them.

alter table public.admins add column like_everyone boolean not null default false;

-- Admins without the switch: no limit for the dice, no check of the place, the day can be reset.
create function private.skips_rules()
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins a where a.user_id = auth.uid() and a.role = 'admin' and not a.like_everyone) $$;
revoke execute on function private.skips_rules() from public, anon, authenticated;

create function public.admin_like_everyone(p_on boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.admins set like_everyone = coalesce(p_on, false) where user_id = auth.uid();
  perform private.audit('like_everyone', auth.uid()::text, jsonb_build_object('on', coalesce(p_on, false)));
end;
$$;
revoke execute on function public.admin_like_everyone(boolean) from public, anon;
grant execute on function public.admin_like_everyone(boolean) to authenticated;

-- The same functions as before, with the switch.
CREATE OR REPLACE FUNCTION private.rolls_left(p_user uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  select case when private.done_today(p_user) >= private.max_quests() then 0
              when private.skips_rules() then 99
              else greatest(0, private.cfg_int('quests.rolls_per_day', 3) - coalesce((
                select d.rolls from public.daily_choices d
                where d.user_id = p_user and d.quest_date = private.today()), 0)) end::integer
$$;

CREATE OR REPLACE FUNCTION private.choices_json_base(p_user uuid, p_lang text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  c public.daily_choices := private.choices_of(p_user);
  cards jsonb;
begin
  select coalesce(jsonb_agg(private.card_json(p_user, x.kind, x.id, p_lang) order by x.pos), '[]'::jsonb) into cards
  from (
    select 'home' as kind, h.id, h.pos from unnest(c.home_quest_ids) with ordinality h(id, pos)
    union all
    select v.kind, v.id, v.pos from (values
      ('friends', case when not c.friends_declined then c.friends_quest_id end, 10),
      ('city', c.city_quest_id, 11), ('own', c.own_quest_id, 12), ('brave', c.brave_quest_id, 13)
    ) v(kind, id, pos)
    where v.id is not null
      and (not c.sick or exists (select 1 from public.quest_completions d
                                 where d.user_id = p_user and d.quest_id = v.id and d.quest_date = c.quest_date))
  ) x
  where exists (select 1 from public.quests q where q.id = x.id);
  return jsonb_build_object(
    'date', c.quest_date, 'city_id', c.city_id, 'cards', cards,
    'done', private.done_today(p_user), 'max', private.max_quests(),
    'month', (select count(distinct quest_date) from public.quest_completions
              where user_id = p_user and not participant and quest_date >= date_trunc('month', c.quest_date)::date),
    'bad_weather', c.bad_weather, 'dark', private.is_dark(c.city_id), 'sick', c.sick, 'sick_left', private.sick_days_left(p_user),
    'free_day', c.free_day, 'free_left', private.free_days_left(p_user),
    'week', private.week_json(p_user), 'time', private.time_json(p_user),
    'rules', private.rules_json(p_user), 'test_mode', private.skips_rules());
end;
$$;

CREATE OR REPLACE FUNCTION public.complete_choice(p_quest_id uuid, p_photo_back_path text, p_photo_front_path text, p_latitude double precision DEFAULT NULL::double precision, p_longitude double precision DEFAULT NULL::double precision, p_accuracy_m double precision DEFAULT NULL::double precision, p_district_id text DEFAULT NULL::text, p_away boolean DEFAULT false, p_for_friends boolean DEFAULT true, p_group_ids uuid[] DEFAULT NULL::uuid[], p_tagged_user_ids uuid[] DEFAULT NULL::uuid[], p_lang text DEFAULT 'de'::text, p_done_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_client_id uuid DEFAULT NULL::uuid, p_note text DEFAULT NULL::text, p_title text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_user();
  at timestamptz := private.done_at(p_done_at);
  c public.daily_choices;
  q public.quests;
  r public.user_rules := private.rules_of(uid);
  id uuid;
  visit uuid;
  tagged uuid;
  own text := private.clean_text(p_title, 60);
begin
  c := private.choices_on(uid, (at at time zone 'Europe/Vienna')::date);
  -- Sent twice because the first answer got lost.
  select x.id into id from public.quest_completions x where x.user_id = uid and x.client_id = p_client_id;
  if id is not null then return private.visit_result(uid, id, p_lang); end if;
  if p_title is not null then
    if own is null then raise exception 'TITLE_REQUIRED'; end if;
    if not private.skips_rules() and coalesce(c.rolls, 0) < private.cfg_int('quests.rolls_per_day', 3) then raise exception 'QUEST_NOT_ASSIGNED'; end if;
    select * into q from public.quests where slug = 'own-quest';
  else
    select * into q from public.quests where quests.id = p_quest_id;
  end if;
  if q.id is null or own is null and not (q.id = any (array[c.city_quest_id, c.own_quest_id, c.brave_quest_id, c.friends_quest_id] || c.home_quest_ids || c.offered)) then
    raise exception 'QUEST_NOT_ASSIGNED';
  end if;
  if own is null and exists (select 1 from public.quest_completions x where x.user_id = uid and x.quest_date = c.quest_date and x.quest_id = q.id) then
    raise exception 'ALREADY_COMPLETED';
  end if;
  if private.done_on(uid, c.quest_date) >= private.max_quests() then raise exception 'DAY_FULL'; end if;
  if not q.indoor and not private.skips_rules() then
    if p_latitude is null or p_longitude is null then raise exception 'LOCATION_REQUIRED'; end if;
    if not coalesce(p_away, false) then raise exception 'TOO_CLOSE_TO_HOME'; end if;
    if q.latitude is not null and private.distance_m(p_latitude, p_longitude, q.latitude, q.longitude)
       > q.radius_m + least(greatest(coalesce(p_accuracy_m, 0), 0), private.cfg_int('location.max_accuracy_bonus_m', 50)) then
      raise exception 'OUT_OF_RANGE';
    end if;
  end if;
  if cardinality(p_tagged_user_ids) > private.cfg_int('coop.max_tags', 3) then raise exception 'TOO_MANY_TAGS'; end if;
  if exists (select 1 from unnest(coalesce(p_tagged_user_ids, '{}')) t(id) where not private.are_friends(uid, t.id)) then
    raise exception 'NOT_FRIENDS';
  end if;

  -- A quest at home is not a place on the map.
  id := private.save_visit(uid, q.id, case when own is null then 'pick' else 'own' end, p_photo_back_path, p_photo_front_path,
    case when q.indoor then null else p_latitude end, case when q.indoor then null else p_longitude end,
    p_district_id, q.latitude is not null, p_for_friends, p_group_ids, own, c.quest_date, p_client_id);
  visit := id;
  update public.quest_completions x set note = private.clean_text(p_note, 140) where x.id = visit;
  insert into public.time_credits (id, user_id, quest_date, source, minutes, completion_id, starts_at, ends_at)
  values (coalesce(p_client_id, gen_random_uuid()), uid, c.quest_date, 'quest', r.minutes, id, at, private.midnight(c.quest_date));
  foreach tagged in array coalesce(p_tagged_user_ids, '{}') loop
    insert into public.completion_tags (completion_id, tagged_user_id) values (id, tagged) on conflict do nothing;
    if found and coalesce(p_for_friends, true) then
      perform private.notify(tagged, 'tagged', uid, jsonb_build_object('completion_id', id,
        'quest_title', private.completion_title(id, 'de')));
    end if;
  end loop;
  return private.visit_result(uid, id, p_lang);
end;
$$;

CREATE OR REPLACE FUNCTION public.complete_event(p_title text, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone, p_photo_back_path text, p_photo_front_path text, p_latitude double precision DEFAULT NULL::double precision, p_longitude double precision DEFAULT NULL::double precision, p_district_id text DEFAULT NULL::text, p_away boolean DEFAULT false, p_for_friends boolean DEFAULT true, p_group_ids uuid[] DEFAULT NULL::uuid[], p_lang text DEFAULT 'de'::text, p_done_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_client_id uuid DEFAULT NULL::uuid, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_user();
  at timestamptz := private.done_at(p_done_at);
  c public.daily_choices := private.choices_on(uid, (at at time zone 'Europe/Vienna')::date);
  r public.user_rules := private.rules_of(uid);
  over timestamptz := coalesce(p_ends_at, p_starts_at + interval '2 hours');
  title text := left(btrim(coalesce(p_title, '')), 120);
  id uuid;
  visit uuid;
begin
  select x.id into id from public.quest_completions x where x.user_id = uid and x.client_id = p_client_id;
  if id is not null then return private.visit_result(uid, id, p_lang); end if;
  if title = '' or p_starts_at is null or p_starts_at > at + interval '1 hour'
     or over < at - interval '1 hour' or over < p_starts_at or over > p_starts_at + interval '24 hours' then
    raise exception 'EVENT_NOT_NOW';
  end if;
  if exists (select 1 from public.quest_completions x where x.user_id = uid and x.quest_date = c.quest_date and x.event_title = title) then
    raise exception 'ALREADY_COMPLETED';
  end if;
  if private.done_on(uid, c.quest_date) >= private.max_quests() then raise exception 'DAY_FULL'; end if;
  if not private.skips_rules() then
    if p_latitude is null or p_longitude is null then raise exception 'LOCATION_REQUIRED'; end if;
    if not coalesce(p_away, false) then raise exception 'TOO_CLOSE_TO_HOME'; end if;
  end if;
  id := private.save_visit(uid, (select q.id from public.quests q where q.slug = 'event-visit'), 'event',
    p_photo_back_path, p_photo_front_path, p_latitude, p_longitude, p_district_id, false,
    p_for_friends, p_group_ids, title, c.quest_date, p_client_id);
  visit := id;
  update public.quest_completions x set note = private.clean_text(p_note, 140) where x.id = visit;
  over := greatest(over, at);
  insert into public.time_credits (id, user_id, quest_date, source, minutes, completion_id, starts_at, ends_at)
  values (coalesce(p_client_id, gen_random_uuid()), uid, c.quest_date, 'event', r.minutes, id, over,
          private.midnight((over at time zone 'Europe/Vienna')::date + 1));
  return private.visit_result(uid, id, p_lang);
end;
$$;
