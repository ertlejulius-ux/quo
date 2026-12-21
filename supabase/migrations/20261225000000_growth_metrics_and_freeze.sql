-- Growth numbers for the admin area and the feature freeze for the first
-- real test (friends and universities).
--
-- 1. admin_get_growth(): the five numbers that decide whether Quo works.
--    Everything is counted over groups of people. Nobody is tracked
--    individually and any ratio with fewer than five people behind it
--    comes back empty instead of as a misleading percentage.
-- 2. Feature freeze: everything that is not part of the core loop is
--    switched off with flags. The code stays in the app and the admins
--    can switch every item back on in the flags screen.
--    Core: quest, photo pair, streak, friends, feed, duel, map, campus
--    quests.

-- ---------------------------------------------------------------------
-- 1. Growth numbers
-- ---------------------------------------------------------------------

-- Share in percent, or null when fewer than p_min people are behind it.
create function private.share_pct(p_part bigint, p_total bigint, p_min integer default 5)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case when p_total < p_min then null
              else round(100.0 * p_part / p_total, 1) end;
$$;

create function public.admin_get_growth()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  d date := private.today();
  r jsonb;
begin
  perform private.require_staff();

  with joined as (
    select p.id, p.city_id, (p.created_at at time zone 'Europe/Vienna')::date as day
    from public.profiles p
    where p.onboarding_completed_at is not null
  ),
  -- Activation: three friends and one finished quest within three days.
  activation as (
    select j.id,
           (select count(*) from public.friendships f
             where f.status = 'accepted'
               and j.id in (f.requester_id, f.addressee_id)
               and (coalesce(f.responded_at, f.created_at) at time zone 'Europe/Vienna')::date <= j.day + 3) >= 3
           and exists (select 1 from public.quest_completions c
                        where c.user_id = j.id and c.quest_date between j.day and j.day + 3) as ok
    from joined j
    where j.day between d - 30 and d - 4
  ),
  -- Retention: came back at least once in the window that starts n days after signing up.
  d1 as (
    select exists (select 1 from public.quest_completions c
                    where c.user_id = j.id and c.quest_date = j.day + 1) as back
    from joined j where j.day between d - 30 and d - 2
  ),
  d7 as (
    select exists (select 1 from public.quest_completions c
                    where c.user_id = j.id and c.quest_date between j.day + 7 and j.day + 13) as back
    from joined j where j.day between d - 60 and d - 14
  ),
  d30 as (
    select exists (select 1 from public.quest_completions c
                    where c.user_id = j.id and c.quest_date between j.day + 30 and j.day + 36) as back
    from joined j where j.day between d - 90 and d - 37
  ),
  active as (
    select
      (select count(distinct user_id) from public.quest_completions where quest_date > d - 7)  as wau,
      (select count(distinct user_id) from public.quest_completions where quest_date > d - 30) as mau,
      (select count(*) from public.quest_completions where quest_date > d - 7)                 as quests_7d
  ),
  posts as (
    select
      (select count(*) from public.quest_completions where quest_date > d - 30) as total,
      (select count(distinct target_id) from public.reports
        where target_type = 'completion' and created_at > now() - interval '30 days') as reported
  )
  select jsonb_build_object(
    'generated_at', now(),
    'active_7d', a.wau,
    'active_30d', a.mau,
    'activation', jsonb_build_object(
      'pct', private.share_pct((select count(*) from activation where ok), (select count(*) from activation)),
      'cohort', (select count(*) from activation)),
    'retention', jsonb_build_object(
      'd1',  jsonb_build_object('pct', private.share_pct((select count(*) from d1 where back),  (select count(*) from d1)),
                                'cohort', (select count(*) from d1)),
      'd7',  jsonb_build_object('pct', private.share_pct((select count(*) from d7 where back),  (select count(*) from d7)),
                                'cohort', (select count(*) from d7)),
      'd30', jsonb_build_object('pct', private.share_pct((select count(*) from d30 where back), (select count(*) from d30)),
                                'cohort', (select count(*) from d30))),
    'quests_per_active', case when a.wau >= 5 then round(a.quests_7d::numeric / a.wau, 2) end,
    'invites_per_active', case when a.mau >= 5
        then round((select count(*) from public.referrals where created_at > now() - interval '30 days')::numeric / a.mau, 2) end,
    'reports_per_100_posts', case when p.total >= 20
        then round(100.0 * p.reported / p.total, 2) end,
    'posts_30d', p.total,
    'by_city', coalesce((
      select jsonb_agg(jsonb_build_object('city_id', x.city_id, 'active_7d', x.n) order by x.n desc)
      from (select j.city_id, count(distinct c.user_id) as n
            from public.quest_completions c join joined j on j.id = c.user_id
            where c.quest_date > d - 7
            group by j.city_id
            order by count(distinct c.user_id) desc
            limit 10) x
    ), '[]'::jsonb)
  ) into r
  from active a, posts p;

  return r;
end;
$$;

revoke all on function public.admin_get_growth() from public, anon;
grant execute on function public.admin_get_growth() to authenticated;

-- ---------------------------------------------------------------------
-- 2. Feature freeze
-- ---------------------------------------------------------------------

-- New switches for features that had none. They start off.
insert into public.feature_flags (key, enabled, description) values
  ('stories',        false, 'Friend stories: photo pair that disappears after 24 hours.'),
  ('selfie_replies', false, 'Reply to a post with a selfie.'),
  ('emoji_reactions',false, 'Emoji picker for reactions. Off = flame only.'),
  ('quest_ideas',    false, 'Members suggest quests.'),
  ('daily_puzzle',   false, 'Mini sudoku as an alternative to the quest.'),
  ('xp_shop',        false, 'Unlock colours and stamps with XP.'),
  ('dach_cities',    false, 'City search for all of Germany, Austria and Switzerland. Off = campus cities only.')
on conflict (key) do update
  set enabled = excluded.enabled, description = excluded.description;

-- Existing features outside the core loop.
update public.feature_flags set enabled = false
where key in ('together', 'city_events', 'weekend', 'memories');

-- Kept on for the university test: campus quests.
update public.feature_flags set enabled = true where key = 'campus';
