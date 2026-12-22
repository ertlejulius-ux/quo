-- Final scope for the first test (decided with the founder on 22 December 2026).
--   1. Friends see a post for 24 hours, afterwards only its owner does.
--   2. Friends' places on the map are only approximate.
--   3. One roll per day; duels, achievements, city challenges and own events are off.

-- 1. Posts are open to friends for a limited time -------------------------------

insert into public.app_config (key, value, description) values
  ('feed.visible_hours', '24',
   'Hours friends can see a post and its photos. Afterwards only the owner sees it.')
on conflict (key) do nothing;

create function private.post_is_open(p_created_at timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_created_at > now() - make_interval(hours => greatest(1, private.cfg_int('feed.visible_hours', 24)))
$$;
revoke all on function private.post_is_open(timestamptz) from public, anon;
grant execute on function private.post_is_open(timestamptz) to authenticated;

-- Decides about the post itself, its comments and its reactions.
create or replace function private.can_view_completion(p_completion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.quest_completions c
    where c.id = p_completion_id and not c.participant
      and (c.user_id = auth.uid()
           or (c.moderation_status = 'visible' and private.post_is_open(c.created_at)
               and private.are_friends(auth.uid(), c.user_id)))
  )
$$;

-- Decides about the photo files.
create or replace function private.can_view_proof(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.quest_completions c
    where (c.photo_back_path = p_object_name or c.photo_front_path = p_object_name)
      and c.moderation_status = 'visible'
      and private.post_is_open(c.created_at)
      and private.are_friends(auth.uid(), c.user_id)
  )
$$;

create or replace function public.get_feed(p_lang text default 'de', p_before timestamptz default null,
                                p_limit integer default 20)
returns table (
  completion_id uuid,
  user_id uuid,
  username text,
  display_name text,
  avatar_path text,
  quest_title text,
  tier text,
  xp_awarded integer,
  location_verified boolean,
  photo_back_path text,
  photo_front_path text,
  created_at timestamptz,
  flame_count integer,
  i_reacted boolean,
  comment_count integer,
  is_own boolean,
  tagged_users jsonb,
  streak integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, p.id, p.username, p.display_name, p.avatar_path,
         private.quest_json(c.quest_id, p_lang) ->> 'title',
         q.tier, c.xp_awarded, c.location_verified,
         c.photo_back_path, c.photo_front_path, c.created_at,
         (select count(*)::integer from public.reactions r where r.completion_id = c.id),
         exists (select 1 from public.reactions r
                 where r.completion_id = c.id and r.user_id = auth.uid()),
         (select count(*)::integer from public.comments cm
          where cm.completion_id = c.id and cm.moderation_status = 'visible'
            and not private.is_blocked(auth.uid(), cm.user_id)),
         c.user_id = auth.uid(),
         coalesce((select jsonb_agg(jsonb_build_object('id', tp.id, 'display_name', tp.display_name))
                   from public.completion_tags t join public.profiles tp on tp.id = t.tagged_user_id
                   where t.completion_id = c.id and not private.is_blocked(auth.uid(), tp.id)),
                  '[]'::jsonb),
         private.effective_streak(p.current_streak, p.last_completed_on, p.streak_freezes)
  from public.quest_completions c
  join public.profiles p on p.id = c.user_id
  join public.quests q on q.id = c.quest_id
  where (c.user_id = auth.uid()
         or (c.moderation_status = 'visible' and private.are_friends(auth.uid(), c.user_id)))
    and not c.participant and c.moderation_status <> 'removed'
    and not private.is_banned(c.user_id)
    and private.post_is_open(c.created_at)
    and (p_before is null or c.created_at < p_before)
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;

create or replace function public.get_profile(p_user_id uuid, p_lang text default 'de')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  p public.profiles;
  rel text;
  f public.friendships;
  base jsonb;
begin
  select * into p from public.profiles where id = p_user_id and onboarding_completed_at is not null;
  if not found or (p_user_id <> uid and private.is_blocked(uid, p_user_id)) then
    raise exception 'USER_NOT_FOUND';
  end if;

  select * into f from public.friendships
  where least(requester_id, addressee_id) = least(uid, p_user_id)
    and greatest(requester_id, addressee_id) = greatest(uid, p_user_id);
  rel := case
    when p_user_id = uid then 'self'
    when f.status = 'accepted' then 'friends'
    when f.requester_id = uid then 'request_sent'
    when f.id is not null then 'request_received'
    else null end;

  base := jsonb_build_object(
    'id', p.id,
    'username', p.username,
    'display_name', p.display_name,
    'avatar_path', case when rel is not null then p.avatar_path end,
    'city_id', p.city_id,
    'relationship', rel,
    'friendship_id', f.id,
    'member_since', p.created_at,
    'mutual_friends', (
      select count(*) from public.friendships a
      join public.friendships b
        on b.status = 'accepted'
       and (case when a.requester_id = uid then a.addressee_id else a.requester_id end)
           in (b.requester_id, b.addressee_id)
       and p_user_id in (b.requester_id, b.addressee_id)
      where a.status = 'accepted' and uid in (a.requester_id, a.addressee_id)
        and p_user_id not in (a.requester_id, a.addressee_id)
    )
  );

  if rel not in ('self', 'friends') or rel is null then
    return base;
  end if;

  return base || jsonb_build_object(
    'level', public.level_for_xp(p.xp_total),
    'xp_total', p.xp_total,
    'current_streak', private.effective_streak(p.current_streak, p.last_completed_on, p.streak_freezes),
    'longest_streak', p.longest_streak,
    'stats', jsonb_build_object('courage', p.stat_courage, 'curiosity', p.stat_curiosity,
                                'social', p.stat_social, 'explorer', p.stat_explorer),
    'quests_count', (select count(*) from public.quest_completions where user_id = p.id),
    'districts_count', (select count(distinct district_id) from public.completion_places
                        where user_id = p.id and district_id is not null),
    'week_xp', private.week_xp(p.id, private.week_start(private.today())),
    'achievements', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'icon', a.icon,
                                          'title', private.tr(a.title, p_lang),
                                          'unlocked_at', ua.unlocked_at)
                       order by ua.unlocked_at desc)
      from public.user_achievements ua join public.achievements a on a.id = ua.achievement_id
      where ua.user_id = p.id
    ), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(x order by x.created_at desc) from (
        select c.id as completion_id, c.created_at, q.tier,
               private.quest_json(c.quest_id, p_lang) ->> 'title' as quest_title,
               c.photo_back_path, c.photo_front_path
        from public.quest_completions c join public.quests q on q.id = c.quest_id
        where c.user_id = p.id
          and (p.id = uid or (c.moderation_status = 'visible' and private.post_is_open(c.created_at)))
          and not c.participant and c.moderation_status <> 'removed'
        order by c.created_at desc
        limit 12
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

-- One post with its photos: your own at any time, a friend's while it is open.
create function public.get_completion(p_id uuid, p_lang text default 'de')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  r jsonb;
begin
  select jsonb_build_object(
    'id', c.id, 'day', c.quest_date, 'created_at', c.created_at, 'is_own', c.user_id = uid,
    'title', private.quest_json(c.quest_id, p_lang) ->> 'title',
    'back', c.photo_back_path, 'front', c.photo_front_path)
  into r
  from public.quest_completions c
  where c.id = p_id and c.moderation_status <> 'removed'
    and (c.user_id = uid
         or (private.can_view_completion(c.id) and not private.is_blocked(uid, c.user_id)
             and not private.is_banned(c.user_id)));
  if r is null then
    raise exception 'NOT_FOUND';
  end if;
  return r;
end;
$$;

-- The diary: all own photos, newest first, in pages.
create function public.get_my_photos(p_before timestamptz default null, p_limit integer default 30)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
    select c.id, c.quest_date as day, c.created_at, c.photo_back_path as back, c.photo_front_path as front
    from public.quest_completions c
    where c.user_id = private.require_user() and c.moderation_status <> 'removed'
      and (p_before is null or c.created_at < p_before)
    order by c.created_at desc
    limit least(greatest(coalesce(p_limit, 30), 1), 60)
  ) x
$$;

revoke all on function public.get_completion(uuid, text), public.get_my_photos(timestamptz, integer) from public, anon;
grant execute on function public.get_completion(uuid, text), public.get_my_photos(timestamptz, integer) to authenticated;

-- 2. Approximate places -----------------------------------------------------------
-- Snaps to a fixed grid of about 500 m. A fixed grid (not random noise) means that many
-- places at the same address still show the same point and cannot be averaged.

create function private.coarse(p_value double precision, p_step double precision)
returns double precision
language sql
immutable
set search_path = ''
as $$
  select round((round(p_value / p_step) * p_step)::numeric, 4)::double precision
$$;
revoke all on function private.coarse(double precision, double precision) from public, anon, authenticated;

create or replace function public.get_friends_map()
returns table (
  completion_id uuid,
  user_id uuid,
  display_name text,
  avatar_path text,
  latitude double precision,
  longitude double precision,
  quest_date date,
  tier text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  delay_hours integer := greatest(0, private.cfg_int('map.share_delay_hours', 24));
begin
  return query
    select c.id, c.user_id, p.display_name, p.avatar_path,
           private.coarse(cp.latitude, 0.005), private.coarse(cp.longitude, 0.0075), c.quest_date, q.tier::text
    from public.completion_places cp
    join public.quest_completions c on c.id = cp.completion_id
    join public.quests q on q.id = c.quest_id
    join public.profiles p on p.id = c.user_id
    join public.place_sharing s on s.user_id = c.user_id and s.enabled
    where c.user_id <> uid
      and c.moderation_status = 'visible'
      and c.created_at <= now() - make_interval(hours => delay_hours)
      and c.created_at > now() - interval '90 days'
      and private.are_friends(uid, c.user_id)
      and not private.is_blocked(uid, c.user_id)
    order by c.created_at desc
    limit 300;
end;
$$;

-- 3. Scope of the first test --------------------------------------------------------

insert into public.app_config (key, value, description) values
  ('quests.rolls_per_day', '1', 'How often a user may roll the alternative quest per day.')
on conflict (key) do update set value = excluded.value;

insert into public.feature_flags (key, enabled, description) values
  ('duels', false, 'Weekly XP duel between two friends.'),
  ('own_events', false, 'Members add private events and suggest events for their city.')
on conflict (key) do update set enabled = excluded.enabled, description = excluded.description;

update public.feature_flags set enabled = false where key in ('achievements', 'community_challenges');

create or replace function public.challenge_duel(p_opponent_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  ws date := private.week_start(private.today());
  new_id uuid;
begin
  perform private.require_feature('duels');
  if not private.are_friends(uid, p_opponent_id) then
    raise exception 'NOT_FRIENDS';
  end if;
  if exists (
    select 1 from public.duels
    where week_start = ws and status in ('pending', 'accepted')
      and (uid in (challenger_id, opponent_id) or p_opponent_id in (challenger_id, opponent_id))
  ) then
    raise exception 'DUEL_ALREADY_EXISTS';
  end if;

  insert into public.duels (challenger_id, opponent_id, week_start)
  values (uid, p_opponent_id, ws)
  returning id into new_id;
  return new_id;
end;
$$;

create or replace function public.submit_event(
  p_city text, p_title text, p_starts_at timestamptz, p_place text, p_url text, p_kind text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  new_id uuid;
begin
  perform private.require_feature('own_events');
  if p_starts_at < now() - interval '1 hour' or p_starts_at > now() + interval '120 days' then
    raise exception 'EVENT_DATE';
  end if;
  -- At most five open suggestions per person, so the review queue stays small.
  if (select count(*) from public.event_submissions where user_id = uid and status = 'pending') >= 5 then
    raise exception 'EVENT_LIMIT';
  end if;
  insert into public.event_submissions (user_id, city_id, title, starts_at, place, url, kind)
  values (uid, p_city, btrim(p_title), p_starts_at, nullif(btrim(coalesce(p_place, '')), ''),
          nullif(btrim(coalesce(p_url, '')), ''), coalesce(p_kind, 'culture'))
  returning id into new_id;
  return new_id;
end $$;
