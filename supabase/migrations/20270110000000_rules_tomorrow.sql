-- Fewer minutes count at once, also for time that was already earned. More minutes count from
-- tomorrow, so nobody gives themselves two hours in a weak moment. And the week in photos.

alter table public.user_rules
  add column minutes_next smallint check (minutes_next between 0 and 120),
  add column minutes_from date;

create or replace function private.rules_of(p_user uuid)
returns public.user_rules
language plpgsql security definer set search_path = ''
as $$
declare r public.user_rules;
begin
  insert into public.user_rules (user_id) values (p_user) on conflict do nothing;
  update public.user_rules set minutes = minutes_next, minutes_next = null, minutes_from = null
  where user_id = p_user and minutes_from <= private.today();
  select * into r from public.user_rules where user_id = p_user;
  return r;
end;
$$;

create or replace function private.rules_json(p_user uuid)
returns jsonb
language sql security definer set search_path = ''
as $$
  select jsonb_build_object('minutes', r.minutes, 'minutes_next', r.minutes_next, 'weekly_goal', r.weekly_goal,
                            'interests', to_jsonb(r.interests), 'lock_wanted', r.lock_wanted, 'nearby', r.nearby,
                            'openness', (select courage_level from public.profiles where id = p_user))
  from private.rules_of(p_user) r
$$;

create or replace function public.set_my_rules(p_minutes integer default null, p_weekly_goal integer default null,
  p_interests text[] default null, p_openness integer default null,
  p_lock_wanted boolean default null, p_nearby boolean default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  r public.user_rules;
begin
  if p_minutes not between 0 and 120 or p_weekly_goal not between 2 and 7 or p_openness not between 1 and 3
     or not (coalesce(p_interests, '{}') <@ array['music', 'food', 'art', 'sport', 'nature', 'party', 'free', 'creative']) then
    raise exception 'INVALID_VALUE';
  end if;
  r := private.rules_of(uid);
  if p_minutes > r.minutes and exists (select 1 from public.time_credits where user_id = uid) then
    update public.user_rules set minutes_next = p_minutes, minutes_from = private.today() + 1 where user_id = uid;
  elsif p_minutes is not null then
    -- Before the first quest any length counts at once: that is still setting up.
    update public.user_rules set minutes = p_minutes, minutes_next = null, minutes_from = null where user_id = uid;
    update public.time_credits set minutes = p_minutes where user_id = uid and ends_at > now() and minutes > p_minutes;
  end if;
  update public.user_rules set
    weekly_goal = coalesce(p_weekly_goal, weekly_goal),
    interests = case when p_interests is null then interests
                     else array(select distinct x from unnest(p_interests) x order by x) end,
    lock_wanted = coalesce(p_lock_wanted, lock_wanted),
    nearby = coalesce(p_nearby, nearby),
    updated_at = now()
  where user_id = uid;
  if p_openness is not null then
    update public.profiles set courage_level = p_openness where id = uid;
  end if;
  if p_nearby is false then
    delete from public.nearby_positions where user_id = uid;
  end if;
  return private.rules_json(uid);
end;
$$;

-- The week in photos: this week, or an earlier one by its Monday.
create function public.get_week_review(p_week date default null, p_lang text default 'de')
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  monday date := private.week_start(coalesce(p_week, private.today()));
begin
  return (
    select jsonb_build_object(
      'week', monday,
      'quests', count(*),
      'days', count(distinct c.quest_date),
      'places', count(distinct (p.latitude, p.longitude)) filter (where p.completion_id is not null),
      'photos', coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'day', c.quest_date, 'back', c.photo_back_path,
                  'title', private.completion_title(c.id, p_lang)) order by c.created_at), '[]'::jsonb))
    from public.quest_completions c
    left join public.completion_places p on p.completion_id = c.id
    where c.user_id = uid and not c.participant and c.week_start = monday and c.moderation_status <> 'removed'
  );
end;
$$;
revoke all on function public.get_week_review(date, text) from public, anon;
grant execute on function public.get_week_review(date, text) to authenticated;
