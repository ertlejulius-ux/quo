-- Before the start: send photos later without losing anything, quests at home after dark,
-- staying at home without a limit, a delay for strangers in city groups.
-- Function signatures that older app versions use keep working.

-- ---------- Columns ----------

alter table public.quest_completions add column client_id uuid;
create unique index quest_completions_client on public.quest_completions (user_id, client_id);
-- Every quest that was on somebody's list today, also when the card went away again
-- (friend left, other city). Photos of it still count.
alter table public.daily_choices add column offered uuid[] not null default '{}';
alter table public.user_rules alter column weekly_goal set default 3;

-- ---------- Darkness ----------

-- Height of the sun in degrees, good to about half a degree.
create function private.sun_height(p_latitude double precision, p_longitude double precision, p_at timestamptz)
returns double precision
language sql immutable set search_path = ''
as $$
  with d as (select (extract(epoch from p_at)::double precision - 946728000) / 86400 as n),
  e as (select n, radians(280.460 + 0.9856474 * n) as l, radians(357.528 + 0.9856003 * n) as g from d),
  s as (select n, l + radians(1.915 * sin(g) + 0.020 * sin(2 * g)) as lambda from e),
  p as (select n, atan2(cos(radians(23.439)) * sin(lambda), cos(lambda)) as ra,
               asin(sin(radians(23.439)) * sin(lambda)) as dec from s)
  select degrees(asin(sin(radians(p_latitude)) * sin(dec) + cos(radians(p_latitude)) * cos(dec)
    * cos(radians(280.46061837 + 360.98564736629 * n + p_longitude) - ra)))
  from p
$$;

-- From about half an hour after sunset until shortly before sunrise.
create function private.is_dark(p_city text, p_at timestamptz default now())
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select private.sun_height(center_lat, center_lng, p_at) < -4 from public.cities where id = p_city), false)
$$;

-- ---------- Staying at home: whenever someone needs it ----------

-- Only older app versions still show a number.
create or replace function private.sick_days_left(p_user uuid)
returns integer
language sql stable security definer set search_path = ''
as $$ select 31 $$;

create or replace function public.set_sick_day(p_lang text default 'de')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  c public.daily_choices := private.choices_of(uid);
begin
  if not c.sick then
    update public.daily_choices set sick = true where user_id = uid and quest_date = c.quest_date;
    perform private.fill_home(uid, 3);
  end if;
  return private.choices_json(uid, p_lang);
end;
$$;

-- ---------- Choices ----------

create or replace function private.choices_of(p_user uuid)
returns public.daily_choices
language plpgsql security definer set search_path = ''
as $$
declare
  prof public.profiles;
  r public.user_rules := private.rules_of(p_user);
  d date := private.today();
  c public.daily_choices;
  brave text[];
begin
  select * into prof from public.profiles where id = p_user for update;
  if prof.onboarding_completed_at is null then raise exception 'ONBOARDING_INCOMPLETE'; end if;
  select * into c from public.daily_choices where user_id = p_user and quest_date = d;
  -- Another city (moved or travelling): new quests, unless one is already done.
  if c.user_id is not null and (c.city_id = prof.city_id or private.done_today(p_user) > 0) then return c; end if;

  c.user_id := p_user; c.quest_date := d; c.city_id := prof.city_id;
  c.friends_declined := coalesce(c.friends_declined, false);
  c.bad_weather := false;
  c.sick := coalesce(c.sick, false);
  c.free_day := coalesce(c.free_day, false);
  c.home_quest_ids := coalesce(c.home_quest_ids, '{}');
  -- What was there before stays valid for photos that are still on their way.
  c.offered := array(select distinct x from unnest(coalesce(c.offered, '{}') || c.home_quest_ids
    || array[c.city_quest_id, c.own_quest_id, c.brave_quest_id, c.friends_quest_id]) x where x is not null);
  c.friends_quest_id := null;
  c.city_quest_id := private.city_quest(prof.city_id, d);
  c.own_quest_id := private.pick_choice(p_user, prof.city_id, d, array['easy', 'explore'],
                                        array[c.city_quest_id], false, false, r.interests);
  brave := case coalesce(prof.courage_level, 1) when 1 then array['social_light']
                when 2 then array['social_light', 'brave'] else array['brave'] end;
  c.brave_quest_id := private.pick_choice(p_user, prof.city_id, d, brave,
                                          array[c.city_quest_id, c.own_quest_id], false, false, r.interests);
  if c.city_quest_id is null and c.own_quest_id is null then raise exception 'NO_QUESTS_AVAILABLE'; end if;
  insert into public.daily_choices select c.*
  on conflict (user_id, quest_date) do update set
    city_id = excluded.city_id, city_quest_id = excluded.city_quest_id, own_quest_id = excluded.own_quest_id,
    brave_quest_id = excluded.brave_quest_id, friends_quest_id = null, bad_weather = false,
    offered = excluded.offered;
  return c;
end;
$$;

create or replace function private.choices_json(p_user uuid, p_lang text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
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
    'rules', private.rules_json(p_user), 'test_mode', private.is_admin());
end;
$$;

create or replace function public.get_choices(p_lang text default 'de', p_bad_weather boolean default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  c public.daily_choices := private.choices_of(uid);
begin
  if p_bad_weather and not c.bad_weather then
    update public.daily_choices set bad_weather = true where user_id = uid and quest_date = c.quest_date;
    perform private.fill_home(uid, 1);
  end if;
  -- Nobody has to go out at night to open their apps.
  if private.is_dark(c.city_id) then perform private.fill_home(uid, 1); end if;
  -- With a friend: only when one is really around. Without anyone the card goes away again.
  if not c.friends_declined and not c.sick then
    if private.friend_nearby(uid) then
      if c.friends_quest_id is null then
        update public.daily_choices set friends_quest_id = private.pick_choice(uid, c.city_id, c.quest_date,
          array['easy', 'explore', 'social_light', 'brave'], null, false, true, (private.rules_of(uid)).interests)
        where user_id = uid and quest_date = c.quest_date;
        update public.daily_choices set offered = offered || friends_quest_id
        where user_id = uid and quest_date = c.quest_date and friends_quest_id is not null;
      end if;
    elsif c.friends_quest_id is not null and not exists (select 1 from public.quest_completions x
        where x.user_id = uid and x.quest_date = c.quest_date and x.quest_id = c.friends_quest_id) then
      update public.daily_choices set friends_quest_id = null where user_id = uid and quest_date = c.quest_date;
    end if;
  end if;
  return private.choices_json(uid, p_lang);
end;
$$;

-- ---------- Finishing, also later ----------

drop function private.save_visit(uuid, uuid, text, text, text, double precision, double precision, text, boolean, boolean, uuid[], text);
create function private.save_visit(p_user uuid, p_quest uuid, p_slot text, p_back text, p_front text,
  p_latitude double precision, p_longitude double precision, p_district text, p_verified boolean,
  p_for_friends boolean, p_groups uuid[], p_event_title text,
  p_day date, p_client_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  d date := p_day;
  prof public.profiles;
  pattern text := '^' || p_user::text || '/[A-Za-z0-9_-]+\.jpg$';
  new_id uuid;
begin
  select * into prof from public.profiles where id = p_user;
  if p_back is null or p_front is null or p_back !~ pattern or p_front !~ pattern or p_back = p_front
     or exists (select 1 from public.quest_completions
                where user_id = p_user and (photo_back_path in (p_back, p_front) or photo_front_path in (p_back, p_front))) then
    raise exception 'INVALID_PHOTO_PATH';
  end if;
  if (select count(*) from storage.objects where bucket_id = 'proofs' and name in (p_back, p_front)) <> 2 then
    raise exception 'PHOTO_NOT_UPLOADED';
  end if;
  if exists (select 1 from unnest(coalesce(p_groups, '{}')) g(id) where not private.in_group(p_user, g.id)) then
    raise exception 'GROUP_NOT_FOUND';
  end if;

  insert into public.quest_completions (user_id, quest_id, slot, quest_date, week_start, photo_back_path,
    photo_front_path, location_verified, xp_awarded, for_friends, city_id, event_title, client_id)
  values (p_user, p_quest, p_slot, d, private.week_start(d), p_back, p_front, p_verified, 0,
          coalesce(p_for_friends, true), prof.city_id, p_event_title, p_client_id)
  returning id into new_id;
  insert into public.completion_groups (completion_id, group_id)
  select distinct new_id, g.id from unnest(coalesce(p_groups, '{}')) g(id);
  if p_latitude between -90 and 90 and p_longitude between -180 and 180 then
    -- About 100 metres exact, like before.
    insert into public.completion_places (completion_id, user_id, latitude, longitude, district_id)
    values (new_id, p_user, round(p_latitude::numeric, 3), round(p_longitude::numeric, 3),
            (select id from public.districts where id = p_district));
  end if;
  -- "Done today" for friends and older app versions.
  update public.profiles set
    current_streak = case when last_completed_on >= d then current_streak
                          when last_completed_on = d - 1 then current_streak + 1 else 1 end,
    longest_streak = greatest(longest_streak, case when last_completed_on = d - 1 then current_streak + 1 else 1 end),
    last_completed_on = greatest(last_completed_on, d)
  where id = p_user;
  -- The invitation counts once the invited person has done a quest.
  update public.referrals set rewarded_at = now() where invitee_id = p_user and rewarded_at is null;
  return new_id;
end;
$$;

create function private.done_on(p_user uuid, p_day date)
returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer from public.quest_completions
  where user_id = p_user and quest_date = p_day and not participant
$$;

-- When the photos were taken. The phone may send them up to three days later.
create function private.done_at(p_at timestamptz)
returns timestamptz
language plpgsql stable set search_path = ''
as $$
begin
  if p_at is null or p_at > now() then return now(); end if;
  if p_at < now() - interval '3 days' then raise exception 'TOO_LATE'; end if;
  return p_at;
end;
$$;

-- The choices of that day. Locks the profile, so two quick taps cannot count twice.
create function private.choices_on(p_user uuid, p_day date)
returns public.daily_choices
language plpgsql security definer set search_path = ''
as $$
declare c public.daily_choices;
begin
  if p_day = private.today() then return private.choices_of(p_user); end if;
  perform 1 from public.profiles where id = p_user for update;
  select * into c from public.daily_choices where user_id = p_user and quest_date = p_day;
  if c.user_id is null then raise exception 'QUEST_NOT_ASSIGNED'; end if;
  return c;
end;
$$;

drop function public.complete_choice(uuid, text, text, double precision, double precision, double precision, text, boolean, boolean, uuid[], uuid[], text);
create function public.complete_choice(p_quest_id uuid, p_photo_back_path text, p_photo_front_path text,
  p_latitude double precision default null, p_longitude double precision default null,
  p_accuracy_m double precision default null, p_district_id text default null, p_away boolean default false,
  p_for_friends boolean default true, p_group_ids uuid[] default null, p_tagged_user_ids uuid[] default null,
  p_lang text default 'de', p_done_at timestamptz default null, p_client_id uuid default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  at timestamptz := private.done_at(p_done_at);
  c public.daily_choices;
  q public.quests;
  r public.user_rules := private.rules_of(uid);
  id uuid;
  tagged uuid;
begin
  c := private.choices_on(uid, (at at time zone 'Europe/Vienna')::date);
  -- Sent twice because the first answer got lost.
  select x.id into id from public.quest_completions x where x.user_id = uid and x.client_id = p_client_id;
  if id is not null then return private.visit_result(uid, id, p_lang); end if;
  select * into q from public.quests where quests.id = p_quest_id;
  if q.id is null or not (q.id = any (array[c.city_quest_id, c.own_quest_id, c.brave_quest_id, c.friends_quest_id] || c.home_quest_ids || c.offered)) then
    raise exception 'QUEST_NOT_ASSIGNED';
  end if;
  if exists (select 1 from public.quest_completions x where x.user_id = uid and x.quest_date = c.quest_date and x.quest_id = q.id) then
    raise exception 'ALREADY_COMPLETED';
  end if;
  if private.done_on(uid, c.quest_date) >= private.max_quests() then raise exception 'DAY_FULL'; end if;
  if not q.indoor and not private.is_admin() then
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
  id := private.save_visit(uid, q.id, 'pick', p_photo_back_path, p_photo_front_path,
    case when q.indoor then null else p_latitude end, case when q.indoor then null else p_longitude end,
    p_district_id, q.latitude is not null, p_for_friends, p_group_ids, null, c.quest_date, p_client_id);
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

drop function public.complete_event(text, timestamptz, timestamptz, text, text, double precision, double precision, text, boolean, boolean, uuid[], text);
create function public.complete_event(p_title text, p_starts_at timestamptz, p_ends_at timestamptz,
  p_photo_back_path text, p_photo_front_path text,
  p_latitude double precision default null, p_longitude double precision default null,
  p_district_id text default null, p_away boolean default false,
  p_for_friends boolean default true, p_group_ids uuid[] default null, p_lang text default 'de',
  p_done_at timestamptz default null, p_client_id uuid default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  at timestamptz := private.done_at(p_done_at);
  c public.daily_choices := private.choices_on(uid, (at at time zone 'Europe/Vienna')::date);
  r public.user_rules := private.rules_of(uid);
  over timestamptz := coalesce(p_ends_at, p_starts_at + interval '2 hours');
  title text := left(btrim(coalesce(p_title, '')), 120);
  id uuid;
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
  if not private.is_admin() then
    if p_latitude is null or p_longitude is null then raise exception 'LOCATION_REQUIRED'; end if;
    if not coalesce(p_away, false) then raise exception 'TOO_CLOSE_TO_HOME'; end if;
  end if;
  id := private.save_visit(uid, (select q.id from public.quests q where q.slug = 'event-visit'), 'event',
    p_photo_back_path, p_photo_front_path, p_latitude, p_longitude, p_district_id, false,
    p_for_friends, p_group_ids, title, c.quest_date, p_client_id);
  over := greatest(over, at);
  insert into public.time_credits (id, user_id, quest_date, source, minutes, completion_id, starts_at, ends_at)
  values (coalesce(p_client_id, gen_random_uuid()), uid, c.quest_date, 'event', r.minutes, id, over,
          private.midnight((over at time zone 'Europe/Vienna')::date + 1));
  return private.visit_result(uid, id, p_lang);
end;
$$;

-- ---------- City groups: strangers see a photo some hours later ----------

create function private.group_delay(p_kind text)
returns interval
language sql stable security definer set search_path = ''
as $$ select make_interval(hours => case when p_kind = 'city' then private.cfg_int('groups.city_delay_hours', 3) else 0 end) $$;

create or replace function private.shares_group_post(p_viewer uuid, p_completion uuid, p_author uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.completion_groups cg
    join public.group_members v on v.group_id = cg.group_id and v.user_id = p_viewer
    join public.group_members a on a.group_id = cg.group_id and a.user_id = p_author
    join public.groups g on g.id = cg.group_id
    join public.quest_completions c on c.id = cg.completion_id
    where cg.completion_id = p_completion and c.created_at <= now() - private.group_delay(g.kind)
  ) and not private.is_blocked(p_viewer, p_author) and not private.is_banned(p_author)
$$;

create or replace function public.get_group_feed(p_group_id uuid, p_lang text default 'de',
                                      p_before timestamptz default null, p_limit integer default 20)
returns table (
  completion_id uuid, user_id uuid, username text, display_name text, avatar_path text,
  quest_title text, tier text, xp_awarded integer, location_verified boolean,
  photo_back_path text, photo_front_path text, created_at timestamptz,
  flame_count integer, i_reacted boolean, comment_count integer, is_own boolean,
  tagged_users jsonb, streak integer
)
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := private.require_user();
begin
  if not private.in_group(uid, p_group_id) then raise exception 'GROUP_NOT_FOUND'; end if;
  return query
  select c.id, p.id, p.username, p.display_name, p.avatar_path,
         private.completion_title(c.id, p_lang), q.tier, c.xp_awarded, c.location_verified,
         c.photo_back_path, c.photo_front_path, c.created_at,
         (select count(*)::integer from public.reactions r where r.completion_id = c.id),
         exists (select 1 from public.reactions r where r.completion_id = c.id and r.user_id = uid),
         (select count(*)::integer from public.comments cm
          where cm.completion_id = c.id and cm.moderation_status = 'visible'
            and not private.is_blocked(uid, cm.user_id)),
         -- Names of tagged friends stay out of groups: they did not choose this audience.
         c.user_id = uid, '[]'::jsonb, 0
  from public.completion_groups cg
  join public.quest_completions c on c.id = cg.completion_id
  join public.profiles p on p.id = c.user_id
  join public.quests q on q.id = c.quest_id
  where cg.group_id = p_group_id and private.post_is_open(c.created_at)
    and not c.participant and c.moderation_status <> 'removed'
    and (c.user_id = uid or (c.moderation_status = 'visible' and c.created_at <= now()
         - private.group_delay((select g.kind from public.groups g where g.id = p_group_id))))
    and private.in_group(c.user_id, p_group_id)
    and not private.is_blocked(uid, c.user_id) and not private.is_banned(c.user_id)
    and (p_before is null or c.created_at < p_before)
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
end;
$$;

-- ---------- Photos that never became a post ----------

-- Files of an upload that was cut off. The app deletes them; after four days nothing needs them.
create function public.my_loose_photos()
returns setof text
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := private.require_user();
begin
  return query
  select o.name::text from storage.objects o
  where o.bucket_id = 'proofs' and (storage.foldername(o.name))[1] = uid::text
    and o.created_at < now() - interval '4 days'
    and not exists (select 1 from public.quest_completions c
                    where c.user_id = uid and o.name in (c.photo_back_path, c.photo_front_path))
  limit 100;
end;
$$;

-- ---------- Rights ----------

do $$
declare f regprocedure; t record; cmd text;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('complete_choice', 'complete_event', 'my_loose_photos')
  loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname in ('sun_height', 'is_dark', 'save_visit', 'done_on', 'done_at', 'choices_on', 'group_delay')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
  -- Second lock behind row level security: no writing where no policy allows it anyway.
  for t in select c.oid, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
  loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t.relname);
    foreach cmd in array array['insert', 'update', 'delete'] loop
      if not exists (select 1 from pg_policy p where p.polrelid = t.oid
                     and p.polcmd in ('*', case cmd when 'insert' then 'a' when 'update' then 'w' else 'd' end)) then
        execute format('revoke %s on public.%I from anon, authenticated', cmd, t.relname);
      end if;
    end loop;
  end loop;
end $$;
