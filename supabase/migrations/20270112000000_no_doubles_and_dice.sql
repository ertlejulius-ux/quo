-- The same task exists at several places of a city as separate quests. Someone only sees the
-- task, so it is the task that must not come twice: never on one day, for two months after it
-- was done, for three weeks after it was only shown. And the dice are back: roll another quest.

-- What someone reads as "the same quest", wherever it is.
create function private.task_of(p_quest uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select case lower(btrim(t.title))
      -- The same thing to do under another name.
      when 'kopf in den nacken' then 'steil nach oben'
      when 'vom rand aus' then 'aus der ferne'
      else lower(btrim(t.title)) end
    from public.quest_translations t where t.quest_id = p_quest and t.language = 'de'), p_quest::text)
$$;

alter table public.daily_choices add column rolls smallint default 0;

create or replace function private.pick_choice(p_user uuid, p_city text, p_date date, p_tiers text[], p_exclude uuid[],
  p_indoor boolean, p_company boolean, p_interests text[])
returns uuid
language sql security definer set search_path = ''
as $$
  with today as materialized (
    -- Everything of this day counts, also what was rolled away.
    select private.task_of(s.id) as task
    from unnest(coalesce(p_exclude, '{}') || coalesce((
      select d.offered || d.home_quest_ids || array[d.city_quest_id, d.own_quest_id, d.brave_quest_id, d.friends_quest_id]
      from public.daily_choices d where d.user_id = p_user and d.quest_date = p_date), '{}')) s(id)
    where s.id is not null
  ), shown as materialized (
    select private.task_of(s.id) as task, max(s.quest_date) as last_day
    from (
      select distinct x.id, d.quest_date
      from public.daily_choices d
      cross join lateral unnest(d.offered || d.home_quest_ids
        || array[d.city_quest_id, d.own_quest_id, d.brave_quest_id, d.friends_quest_id]) x(id)
      where d.user_id = p_user and x.id is not null and d.quest_date between p_date - 21 and p_date - 1
    ) s
    group by 1
  ), done as materialized (
    select distinct private.task_of(c.quest_id) as task from public.quest_completions c
    where c.user_id = p_user and c.quest_id is not null and c.quest_date > p_date - 60
  )
  select q.id
  from public.quests q
  cross join lateral (select private.task_of(q.id) as task) k
  left join shown on shown.task = k.task
  where q.active and q.tier = any (p_tiers)
    and q.indoor = p_indoor and q.needs_company = p_company
    and (q.city_id is null or q.city_id = p_city)
    and (q.starts_on is null or q.starts_on <= p_date) and (q.ends_on is null or q.ends_on >= p_date)
    and k.task not in (select task from today)
  order by
    k.task in (select task from done),
    shown.task is not null,
    -- Small ones on weekdays, bigger ones on Saturday and Sunday.
    (coalesce(q.duration_minutes, 10) >= 30) is distinct from (extract(isodow from p_date) >= 6 and not p_indoor),
    coalesce(shown.last_day, '-infinity'::date),
    -ln(greatest(random(), 1e-9)) / (q.weight * case when q.interests && p_interests then 4 else 1 end)
  limit 1
$$;

-- The quest for the whole city: the same task again after 60 days at the earliest.
create or replace function private.city_quest(p_city text, p_date date)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare picked uuid;
begin
  select quest_id into picked from public.city_days where city_id = p_city and quest_date = p_date;
  if found then return picked; end if;
  picked := private.scheduled_quest(p_date, 'main', p_city);
  if picked is null then
    with recent as materialized (
      select distinct private.task_of(c.quest_id) as task from public.city_days c
      where c.city_id = p_city and c.quest_date > p_date - 60 and c.quest_id is not null
    )
    select q.id into picked
    from public.quests q
    where q.active and not q.indoor and not q.needs_company and q.tier in ('easy', 'explore')
      and (q.city_id is null or q.city_id = p_city)
      and (q.starts_on is null or q.starts_on <= p_date) and (q.ends_on is null or q.ends_on >= p_date)
    order by
      private.task_of(q.id) in (select task from recent),
      (coalesce(q.duration_minutes, 10) >= 30) is distinct from (extract(isodow from p_date) >= 6),
      -- A real place in the city is nicer for a quest everybody shares.
      -ln(greatest(random(), 1e-9)) / (q.weight * case when q.city_id is not null then 3 else 1 end)
    limit 1;
  end if;
  if picked is not null then
    insert into public.city_days (city_id, quest_date, quest_id) values (p_city, p_date, picked)
    on conflict do nothing;
    select quest_id into picked from public.city_days where city_id = p_city and quest_date = p_date;
  end if;
  return picked;
end;
$$;

-- ---------- Dice ----------

create function private.rolls_left(p_user uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select case when private.done_today(p_user) >= private.max_quests() then 0
              when private.is_admin() then 99
              else greatest(0, private.cfg_int('quests.rolls_per_day', 3) - coalesce((
                select d.rolls from public.daily_choices d
                where d.user_id = p_user and d.quest_date = private.today()), 0)) end::integer
$$;

-- The day as before, plus how often the dice can still be rolled.
alter function private.choices_json(uuid, text) rename to choices_json_base;
create function private.choices_json(p_user uuid, p_lang text)
returns jsonb
language sql security definer set search_path = ''
as $$ select private.choices_json_base(p_user, p_lang) || jsonb_build_object('rolls_left', private.rolls_left(p_user)) $$;

-- The new quest takes the place of the personal one (at home on a day in bed). The one for
-- the whole city stays. What was there before stays valid for photos that are still on their way.
create function public.roll_choice(p_lang text default 'de')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  c public.daily_choices := private.choices_of(uid);
  liked text[] := (private.rules_of(uid)).interests;
  finished uuid[];
  old uuid;
  picked uuid;
  slot text;
begin
  select * into c from public.daily_choices where user_id = uid and quest_date = c.quest_date for update;
  if private.done_today(uid) >= private.max_quests() then raise exception 'DAY_FULL'; end if;
  if private.rolls_left(uid) < 1 then raise exception 'NO_REROLLS_LEFT'; end if;
  finished := array(select x.quest_id from public.quest_completions x
                    where x.user_id = uid and x.quest_date = c.quest_date and x.quest_id is not null);
  if c.sick then
    slot := 'home';
    select h.id into old from unnest(c.home_quest_ids) with ordinality h(id, pos)
    where not (h.id = any (finished)) order by h.pos limit 1;
  elsif c.own_quest_id is null or not (c.own_quest_id = any (finished)) then
    slot := 'own'; old := c.own_quest_id;
  else
    slot := 'brave'; old := c.brave_quest_id;
  end if;
  picked := private.pick_choice(uid, c.city_id, c.quest_date,
    case slot when 'brave' then array['social_light', 'brave'] else array['easy', 'explore', 'social_light'] end,
    null, c.sick, false, liked);
  if picked is null then raise exception 'NO_QUESTS_AVAILABLE'; end if;
  update public.daily_choices set
    rolls = coalesce(rolls, 0) + 1,
    offered = array(select distinct x from unnest(offered || array[old, picked]) x where x is not null),
    own_quest_id = case when slot = 'own' then picked else own_quest_id end,
    brave_quest_id = case when slot = 'brave' then picked else brave_quest_id end,
    home_quest_ids = case when slot = 'home' then
      case when old is null then home_quest_ids || picked else array_replace(home_quest_ids, old, picked) end else home_quest_ids end
  where user_id = uid and quest_date = c.quest_date;
  return private.choices_json(uid, p_lang) || jsonb_build_object('rolled', picked);
end;
$$;

-- Today was already handed out: replace what is there twice, unless it is done.
do $$
declare
  d public.daily_choices;
  courage smallint;
begin
  for d in select * from public.daily_choices where quest_date = private.today() loop
    if d.own_quest_id is not null and private.task_of(d.own_quest_id) = private.task_of(d.city_quest_id)
       and not exists (select 1 from public.quest_completions x where x.user_id = d.user_id and x.quest_id = d.own_quest_id and x.quest_date = d.quest_date) then
      update public.daily_choices set offered = offered || d.own_quest_id,
        own_quest_id = private.pick_choice(d.user_id, d.city_id, d.quest_date, array['easy', 'explore'], null, false, false, (private.rules_of(d.user_id)).interests)
      where user_id = d.user_id and quest_date = d.quest_date;
    end if;
    if d.brave_quest_id is not null and private.task_of(d.brave_quest_id) in (private.task_of(d.city_quest_id), private.task_of(d.own_quest_id))
       and not exists (select 1 from public.quest_completions x where x.user_id = d.user_id and x.quest_id = d.brave_quest_id and x.quest_date = d.quest_date) then
      select coalesce(courage_level, 1) into courage from public.profiles where id = d.user_id;
      update public.daily_choices set offered = offered || d.brave_quest_id,
        brave_quest_id = private.pick_choice(d.user_id, d.city_id, d.quest_date,
          case courage when 1 then array['social_light'] when 2 then array['social_light', 'brave'] else array['brave'] end,
          null, false, false, (private.rules_of(d.user_id)).interests)
      where user_id = d.user_id and quest_date = d.quest_date;
    end if;
  end loop;
end;
$$;

revoke execute on function private.task_of(uuid), private.rolls_left(uuid), private.choices_json(uuid, text),
  private.choices_json_base(uuid, text) from public, anon, authenticated;
revoke execute on function public.roll_choice(text) from public, anon;
grant execute on function public.roll_choice(text) to authenticated;
