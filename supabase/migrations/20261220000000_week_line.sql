-- Week line: which days of the week were covered by a streak freeze.
-- Until now a frozen day looked the same as a missed one. We record the days a
-- freeze covered (when the quest of a later day bridged the gap) and tell the app,
-- together with whether the account already existed on that day.

create table public.streak_frozen_days (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  primary key (user_id, day)
);

alter table public.streak_frozen_days enable row level security;
create policy "read own frozen days" on public.streak_frozen_days
  for select to authenticated using (user_id = auth.uid());
grant select on public.streak_frozen_days to authenticated;

-- complete_quest bridges a gap of n missed days with n freezes and moves
-- last_completed_on forward in the same UPDATE. That is the fingerprint of a frozen gap.
create function private.record_frozen_days()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.last_completed_on is not null
     and new.last_completed_on > old.last_completed_on + 1
     and new.streak_freezes < old.streak_freezes
     and old.streak_freezes - new.streak_freezes = new.last_completed_on - old.last_completed_on - 1 then
    insert into public.streak_frozen_days (user_id, day)
    select new.id, g::date
    from generate_series(old.last_completed_on + 1, new.last_completed_on - 1, interval '1 day') as g
    on conflict do nothing;
  end if;
  return new;
end;
$$;

create trigger profiles_record_frozen_days
  after update of last_completed_on, streak_freezes on public.profiles
  for each row execute function private.record_frozen_days();

create or replace function public.get_my_progress()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  prof public.profiles;
  d date := private.today();
  ws date := private.week_start(private.today());
  month_start date := date_trunc('month', private.today())::date;
  lvl integer;
  streak integer;
  completed_today boolean;
  next_ms jsonb;
begin
  select * into prof from public.profiles where id = uid;
  lvl := public.level_for_xp(prof.xp_total);
  streak := private.effective_streak(prof.current_streak, prof.last_completed_on, prof.streak_freezes);
  completed_today := prof.last_completed_on = d;

  select jsonb_build_object('days', k::integer, 'xp', coalesce((v ->> 'xp')::integer, 0),
                            'freezes', coalesce((v ->> 'freezes')::integer, 0))
  into next_ms
  from jsonb_each(private.cfg('streak.milestones', '{}'::jsonb)) as m(k, v)
  where k ~ '^\d+$' and k::integer > streak
  order by k::integer
  limit 1;

  return jsonb_build_object(
    'xp_total', prof.xp_total,
    'level', lvl,
    'level_xp_start', public.xp_for_level(lvl),
    'level_xp_next', public.xp_for_level(lvl + 1),
    'current_streak', streak,
    'longest_streak', prof.longest_streak,
    'streak_freezes', prof.streak_freezes,
    'max_freezes', private.cfg_int('streak.max_freezes', 3),
    'next_milestone', next_ms,
    'completed_today', completed_today,
    'streak_at_risk', streak > 0 and not completed_today,
    'invite_code', prof.invite_code,
    'unread_notifications', (select count(*) from public.notifications n
                             where n.user_id = uid and n.read_at is null),
    'today', private.today(),
    'week', (
      select jsonb_agg(jsonb_build_object(
        'date', wd.d,
        'done', exists (select 1 from public.quest_completions c
                        where c.user_id = uid and c.quest_date = wd.d),
        -- A day a streak freeze covered (the quest was not done, the streak survived).
        'frozen', exists (select 1 from public.streak_frozen_days z
                          where z.user_id = uid and z.day = wd.d),
        -- False for days before the account existed, so they never count as "missed".
        'joined', wd.d >= (prof.created_at at time zone 'Europe/Vienna')::date
      ) order by wd.d)
      from (select g::date as d from generate_series(ws, ws + 6, interval '1 day') as g) wd
    ),
    'stats', jsonb_build_object(
      'courage', prof.stat_courage,
      'curiosity', prof.stat_curiosity,
      'social', prof.stat_social,
      'explorer', prof.stat_explorer
    ),
    'places_count', (select count(*) from public.completion_places where user_id = uid),
    'districts_discovered', (
      select count(distinct district_id) from public.completion_places
      where user_id = uid and district_id is not null
    ),
    'districts_total', (select count(*) from public.districts where city_id = prof.city_id),
    'quests_total', (select count(*) from public.quest_completions where user_id = uid),
    'achievements_unlocked', (select count(*) from public.user_achievements where user_id = uid),
    'month', jsonb_build_object(
      'start', month_start,
      'quests', (select count(*) from public.quest_completions
                 where user_id = uid and quest_date >= month_start),
      'xp', (select coalesce(sum(amount), 0) from public.xp_events
             where user_id = uid
               and (created_at at time zone 'Europe/Vienna')::date >= month_start),
      'new_districts', (
        select count(*) from (
          select p.district_id, min(c.quest_date) as first_day
          from public.completion_places p
          join public.quest_completions c on c.id = p.completion_id
          where p.user_id = uid and p.district_id is not null
          group by p.district_id
        ) x where x.first_day >= month_start
      ),
      'active_days', (select count(distinct quest_date) from public.quest_completions
                      where user_id = uid and quest_date >= month_start)
    )
  );
end;
$$;
