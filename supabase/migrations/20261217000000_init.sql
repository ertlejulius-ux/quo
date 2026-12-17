-- =====================================================================
-- Quo – initial database schema
--
-- Rules we follow everywhere:
--  * Row Level Security (RLS) is ON for every table.
--  * The app never writes XP, streaks or stats itself. It calls functions
--    (RPCs) like complete_quest(), and the database does the math.
--  * Helper functions live in the schema `private`, which the API does not
--    expose. Only functions in `public` can be called from the app.
--  * Every SECURITY DEFINER function sets `search_path = ''` and uses
--    fully qualified names (public.xyz), so nobody can hijack it.
-- =====================================================================

create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------
-- 1. Reference data: cities, districts, quest tiers
-- ---------------------------------------------------------------------

create table public.cities (
  id text primary key,                         -- 'vienna', 'graz'
  timezone text not null default 'Europe/Vienna',
  center_lat double precision not null,
  center_lng double precision not null,
  active boolean not null default true
);

create table public.districts (
  id text primary key,                         -- 'vienna-01', 'graz-06'
  city_id text not null references public.cities (id),
  number smallint not null,
  name text not null,
  center_lat double precision not null,
  center_lng double precision not null,
  unique (city_id, number)
);

-- XP and stat gains per tier. Change numbers here, not in the app.
create table public.quest_tiers (
  id text primary key,                         -- 'easy', 'explore', ...
  default_xp integer not null check (default_xp > 0),
  stat_courage smallint not null default 0,
  stat_curiosity smallint not null default 0,
  stat_social smallint not null default 0,
  stat_explorer smallint not null default 0,
  sort_order smallint not null
);

insert into public.quest_tiers
  (id, default_xp, stat_courage, stat_curiosity, stat_social, stat_explorer, sort_order)
values
  ('easy',          10, 0, 1, 0, 1, 1),
  ('explore',       25, 0, 2, 0, 2, 2),
  ('social_light',  40, 1, 0, 3, 0, 3),
  ('brave',         75, 3, 1, 1, 0, 4),
  ('boss',         200, 3, 2, 2, 3, 5);

insert into public.cities (id, center_lat, center_lng) values
  ('vienna', 48.2082, 16.3738),
  ('graz',   47.0707, 15.4395);

-- District centers are approximate. They are used to find the nearest
-- district until real boundary polygons are added (see assets/geo/README.md).
insert into public.districts (id, city_id, number, name, center_lat, center_lng) values
  ('vienna-01', 'vienna',  1, 'Innere Stadt',           48.2085, 16.3721),
  ('vienna-02', 'vienna',  2, 'Leopoldstadt',           48.2120, 16.4080),
  ('vienna-03', 'vienna',  3, 'Landstraße',             48.1980, 16.3940),
  ('vienna-04', 'vienna',  4, 'Wieden',                 48.1920, 16.3680),
  ('vienna-05', 'vienna',  5, 'Margareten',             48.1880, 16.3550),
  ('vienna-06', 'vienna',  6, 'Mariahilf',              48.1950, 16.3500),
  ('vienna-07', 'vienna',  7, 'Neubau',                 48.2020, 16.3490),
  ('vienna-08', 'vienna',  8, 'Josefstadt',             48.2110, 16.3470),
  ('vienna-09', 'vienna',  9, 'Alsergrund',             48.2240, 16.3550),
  ('vienna-10', 'vienna', 10, 'Favoriten',              48.1620, 16.3800),
  ('vienna-11', 'vienna', 11, 'Simmering',              48.1700, 16.4400),
  ('vienna-12', 'vienna', 12, 'Meidling',               48.1750, 16.3250),
  ('vienna-13', 'vienna', 13, 'Hietzing',               48.1750, 16.2700),
  ('vienna-14', 'vienna', 14, 'Penzing',                48.2000, 16.2600),
  ('vienna-15', 'vienna', 15, 'Rudolfsheim-Fünfhaus',   48.1940, 16.3250),
  ('vienna-16', 'vienna', 16, 'Ottakring',              48.2130, 16.3050),
  ('vienna-17', 'vienna', 17, 'Hernals',                48.2260, 16.2900),
  ('vienna-18', 'vienna', 18, 'Währing',                48.2330, 16.3250),
  ('vienna-19', 'vienna', 19, 'Döbling',                48.2550, 16.3400),
  ('vienna-20', 'vienna', 20, 'Brigittenau',            48.2380, 16.3750),
  ('vienna-21', 'vienna', 21, 'Floridsdorf',            48.2800, 16.4100),
  ('vienna-22', 'vienna', 22, 'Donaustadt',             48.2300, 16.4900),
  ('vienna-23', 'vienna', 23, 'Liesing',                48.1400, 16.2900),
  ('graz-01',   'graz',    1, 'Innere Stadt',           47.0707, 15.4395),
  ('graz-02',   'graz',    2, 'St. Leonhard',           47.0730, 15.4580),
  ('graz-03',   'graz',    3, 'Geidorf',                47.0850, 15.4450),
  ('graz-04',   'graz',    4, 'Lend',                   47.0780, 15.4250),
  ('graz-05',   'graz',    5, 'Gries',                  47.0620, 15.4250),
  ('graz-06',   'graz',    6, 'Jakomini',               47.0600, 15.4480),
  ('graz-07',   'graz',    7, 'Liebenau',               47.0350, 15.4550),
  ('graz-08',   'graz',    8, 'St. Peter',              47.0550, 15.4800),
  ('graz-09',   'graz',    9, 'Waltendorf',             47.0700, 15.4800),
  ('graz-10',   'graz',   10, 'Ries',                   47.0850, 15.4900),
  ('graz-11',   'graz',   11, 'Mariatrost',             47.1050, 15.4900),
  ('graz-12',   'graz',   12, 'Andritz',                47.1150, 15.4250),
  ('graz-13',   'graz',   13, 'Gösting',                47.1000, 15.3950),
  ('graz-14',   'graz',   14, 'Eggenberg',              47.0700, 15.3900),
  ('graz-15',   'graz',   15, 'Wetzelsdorf',            47.0550, 15.3900),
  ('graz-16',   'graz',   16, 'Straßgang',              47.0300, 15.3950),
  ('graz-17',   'graz',   17, 'Puntigam',               47.0250, 15.4300);

-- ---------------------------------------------------------------------
-- 2. Quests (texts are in a separate table, one row per language)
-- ---------------------------------------------------------------------

create table public.quests (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,                   -- stable name, e.g. 'vie-stephansplatz-sound'
  tier text not null references public.quest_tiers (id),
  xp integer not null check (xp > 0),
  city_id text references public.cities (id),  -- null = all cities
  latitude double precision,
  longitude double precision,
  radius_m integer,
  district_id text references public.districts (id),
  duration_minutes smallint check (duration_minutes between 1 and 600),
  active boolean not null default true,
  -- Prepared for later (not used in the MVP):
  sponsor_id uuid,                             -- sponsor quests
  requires_qr boolean not null default false,  -- QR code check-in
  created_at timestamptz not null default now(),
  constraint quests_location_complete check (
    (latitude is null and longitude is null and radius_m is null)
    or (latitude is not null and longitude is not null and radius_m is not null)
  ),
  constraint quests_radius_range check (radius_m is null or radius_m between 10 and 5000)
);

create table public.quest_translations (
  quest_id uuid not null references public.quests (id) on delete cascade,
  language text not null check (language ~ '^[a-z]{2}$'),
  title text not null check (char_length(title) between 1 and 80),
  description text not null check (char_length(description) between 1 and 400),
  primary key (quest_id, language)
);

-- ---------------------------------------------------------------------
-- 3. Profiles
-- ---------------------------------------------------------------------

-- Visible to the user and their friends.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique check (username ~ '^[a-z0-9_.]{3,20}$'),
  display_name text check (char_length(display_name) between 1 and 40),
  avatar_path text,
  city_id text references public.cities (id),
  courage_level smallint check (courage_level between 1 and 3),
  language text not null default 'de' check (language ~ '^[a-z]{2}$'),
  onboarding_completed_at timestamptz,
  -- Written only by database functions:
  xp_total integer not null default 0,
  current_streak integer not null default 0,
  longest_streak integer not null default 0,
  last_completed_on date,
  stat_courage integer not null default 0,
  stat_curiosity integer not null default 0,
  stat_social integer not null default 0,
  stat_explorer integer not null default 0,
  -- Prepared for later (not used in the MVP):
  streak_freezes integer not null default 0,
  subscription_tier text not null default 'free',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Only visible to the user themself (birthdate, consents).
create table public.private_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  birthdate date,
  age_blocked_at timestamptz,                  -- set when the user was under 18
  terms_accepted_at timestamptz,
  privacy_accepted_at timestamptz,
  created_at timestamptz not null default now()
);

-- Create both profile rows automatically when someone signs up.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.private_profiles (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------
-- 4. Daily assignments, completions, XP ledger
-- ---------------------------------------------------------------------

-- Which quests a user got on which day. Created by get_today().
create table public.daily_assignments (
  user_id uuid not null references public.profiles (id) on delete cascade,
  quest_date date not null,
  main_quest_id uuid not null references public.quests (id),
  easy_quest_id uuid not null references public.quests (id),
  created_at timestamptz not null default now(),
  primary key (user_id, quest_date)
);

create table public.weekly_assignments (
  user_id uuid not null references public.profiles (id) on delete cascade,
  week_start date not null,                    -- Monday
  boss_quest_id uuid not null references public.quests (id),
  created_at timestamptz not null default now(),
  primary key (user_id, week_start)
);

create table public.quest_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  quest_id uuid not null references public.quests (id),
  slot text not null check (slot in ('main', 'easy', 'boss')),
  quest_date date not null,                    -- day in Europe/Vienna
  week_start date not null,
  photo_back_path text not null,
  photo_front_path text not null,
  location_verified boolean not null default false,  -- the only location info others see
  xp_awarded integer not null,
  moderation_status text not null default 'visible'
    check (moderation_status in ('visible', 'under_review', 'removed')),
  created_at timestamptz not null default now()
);

-- At most one daily quest (main OR easy) per day, one boss quest per week.
create unique index quest_completions_one_daily
  on public.quest_completions (user_id, quest_date) where slot in ('main', 'easy');
create unique index quest_completions_one_boss
  on public.quest_completions (user_id, week_start) where slot = 'boss';
create index quest_completions_user_created on public.quest_completions (user_id, created_at desc);

-- Where a quest was done. Only the user can ever read this (own map).
-- Coordinates are rounded to about 100 m.
create table public.completion_places (
  completion_id uuid primary key references public.quest_completions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  latitude double precision not null,
  longitude double precision not null,
  district_id text references public.districts (id)
);
create index completion_places_user on public.completion_places (user_id);

-- Every XP change is a row here. Duels sum this table per week.
-- `source` allows later features (predictions, bonuses) without a rebuild.
create table public.xp_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount integer not null,
  source text not null check (source in ('quest', 'bonus', 'prediction', 'admin')),
  completion_id uuid references public.quest_completions (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index xp_events_user_created on public.xp_events (user_id, created_at);

-- ---------------------------------------------------------------------
-- 5. Social: friendships, blocks, reactions, comments, reports, duels
-- ---------------------------------------------------------------------

create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> addressee_id)
);
create unique index friendships_pair on public.friendships
  (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index friendships_addressee on public.friendships (addressee_id);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.reactions (
  completion_id uuid not null references public.quest_completions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null default 'flame' check (kind in ('flame')),
  created_at timestamptz not null default now(),
  primary key (completion_id, user_id, kind)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  completion_id uuid not null references public.quest_completions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 300),
  moderation_status text not null default 'visible'
    check (moderation_status in ('visible', 'under_review', 'removed')),
  created_at timestamptz not null default now()
);
create index comments_completion on public.comments (completion_id, created_at);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('completion', 'comment', 'user')),
  target_id uuid not null,
  reason text not null check (reason in ('inappropriate', 'spam', 'harassment', 'privacy', 'other')),
  note text check (char_length(note) <= 500),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);

create table public.duels (
  id uuid primary key default gen_random_uuid(),
  challenger_id uuid not null references public.profiles (id) on delete cascade,
  opponent_id uuid not null references public.profiles (id) on delete cascade,
  week_start date not null,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (challenger_id <> opponent_id)
);
create index duels_challenger on public.duels (challenger_id, week_start);
create index duels_opponent on public.duels (opponent_id, week_start);

-- ---------------------------------------------------------------------
-- 6. Small helper functions (schema private)
-- ---------------------------------------------------------------------

-- Today's date in Vienna. The day changes at midnight Vienna time.
create function private.today()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'Europe/Vienna')::date $$;

-- Monday of the week of a date.
create function private.week_start(d date)
returns date
language sql
immutable
set search_path = ''
as $$ select d - (extract(isodow from d)::integer - 1) $$;

-- Level curve: total XP needed to reach a level.
-- Level 1: 0, 2: 100, 3: 300, 4: 600, 5: 1000 ... Change the formula here.
create function public.xp_for_level(p_level integer)
returns integer
language sql
immutable
set search_path = ''
as $$ select 50 * (p_level - 1) * p_level $$;

create function public.level_for_xp(p_xp integer)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
declare
  lvl integer := 1;
begin
  while public.xp_for_level(lvl + 1) <= coalesce(p_xp, 0) loop
    lvl := lvl + 1;
  end loop;
  return lvl;
end;
$$;

-- Distance between two points in meters (haversine formula).
create function private.distance_m(lat1 double precision, lng1 double precision,
                                   lat2 double precision, lng2 double precision)
returns double precision
language sql
immutable
set search_path = ''
as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ))
$$;

create function private.are_friends(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = a and f.addressee_id = b)
        or (f.requester_id = b and f.addressee_id = a))
  )
$$;

create function private.is_blocked(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks bl
    where (bl.blocker_id = a and bl.blocked_id = b)
       or (bl.blocker_id = b and bl.blocked_id = a)
  )
$$;

-- Can the current user see this completion (own, or a friend's visible one)?
create function private.can_view_completion(p_completion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.quest_completions c
    where c.id = p_completion_id
      and (c.user_id = auth.uid()
           or (c.moderation_status = 'visible' and private.are_friends(auth.uid(), c.user_id)))
  )
$$;

-- Storage: may the current user read this proof photo?
create function private.can_view_proof(p_object_name text)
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
      and private.are_friends(auth.uid(), c.user_id)
  )
$$;

-- Storage: may the current user see this user's avatar?
-- (Friends, or someone with an open friend request between the two.)
create function private.can_view_avatar(p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_owner = auth.uid() or exists (
    select 1 from public.friendships f
    where (f.requester_id = auth.uid() and f.addressee_id = p_owner)
       or (f.requester_id = p_owner and f.addressee_id = auth.uid())
  )
$$;

-- Quest title/description in the wanted language, with fallback en -> de.
create function private.quest_json(p_quest_id uuid, p_lang text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', q.id,
    'tier', q.tier,
    'xp', q.xp,
    'title', t.title,
    'description', t.description,
    'duration_minutes', q.duration_minutes,
    'district_id', q.district_id,
    'district_name', d.name,
    'latitude', q.latitude,
    'longitude', q.longitude,
    'radius_m', q.radius_m
  )
  from public.quests q
  left join public.districts d on d.id = q.district_id
  left join lateral (
    select tr.title, tr.description
    from public.quest_translations tr
    where tr.quest_id = q.id
    order by case tr.language when p_lang then 0 when 'en' then 1 when 'de' then 2 else 3 end
    limit 1
  ) t on true
  where q.id = p_quest_id
$$;

-- Picks a random active quest of the given tiers for a city,
-- preferring quests the user has not done in the last 30 days.
create function private.pick_quest(p_user uuid, p_city text, p_tiers text[], p_exclude uuid[])
returns uuid
language sql
volatile
security definer
set search_path = ''
as $$
  select q.id
  from public.quests q
  where q.active
    and q.tier = any (p_tiers)
    and (q.city_id is null or q.city_id = p_city)
    and not (q.id = any (coalesce(p_exclude, '{}')))
  order by
    exists (
      select 1 from public.quest_completions c
      where c.user_id = p_user and c.quest_id = q.id
        and c.quest_date > private.today() - 30
    ),
    random()
  limit 1
$$;

-- Main quest tiers per courage level.
create function private.main_tiers(p_courage smallint)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case p_courage
    when 1 then array['explore']
    when 2 then array['explore', 'social_light']
    else array['social_light', 'brave']
  end
$$;

-- Streak as it is right now: a streak whose last day is older than
-- yesterday is broken and counts as 0.
create function private.effective_streak(p_current integer, p_last date)
returns integer
language sql
stable
set search_path = ''
as $$
  select case when p_last >= private.today() - 1 then p_current else 0 end
$$;

grant execute on function
  private.are_friends(uuid, uuid),
  private.is_blocked(uuid, uuid),
  private.can_view_completion(uuid),
  private.can_view_proof(text),
  private.can_view_avatar(uuid)
to authenticated;

-- ---------------------------------------------------------------------
-- 7. Row Level Security
-- ---------------------------------------------------------------------

alter table public.cities              enable row level security;
alter table public.districts           enable row level security;
alter table public.quest_tiers         enable row level security;
alter table public.quests              enable row level security;
alter table public.quest_translations  enable row level security;
alter table public.profiles            enable row level security;
alter table public.private_profiles    enable row level security;
alter table public.daily_assignments   enable row level security;
alter table public.weekly_assignments  enable row level security;
alter table public.quest_completions   enable row level security;
alter table public.completion_places   enable row level security;
alter table public.xp_events           enable row level security;
alter table public.friendships         enable row level security;
alter table public.blocks              enable row level security;
alter table public.reactions           enable row level security;
alter table public.comments            enable row level security;
alter table public.reports             enable row level security;
alter table public.duels               enable row level security;

-- Reference data: readable for signed-in users. Quests are NOT readable
-- directly (no peeking at all quests); the app gets them through get_today().
create policy "read cities" on public.cities for select to authenticated using (true);
create policy "read districts" on public.districts for select to authenticated using (true);
create policy "read tiers" on public.quest_tiers for select to authenticated using (true);

-- Profiles: own row, friends, and people with an open request between us.
create policy "read own, friends and requests" on public.profiles
  for select to authenticated
  using (id = auth.uid() or private.can_view_avatar(id));

create policy "update own profile" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Only these columns may be changed by the app. XP, streak and stats not.
revoke update on public.profiles from anon, authenticated;
grant update (username, display_name, avatar_path, city_id, courage_level, language)
  on public.profiles to authenticated;

create policy "read own private profile" on public.private_profiles
  for select to authenticated using (user_id = auth.uid());

create policy "read own daily assignments" on public.daily_assignments
  for select to authenticated using (user_id = auth.uid());
create policy "read own weekly assignments" on public.weekly_assignments
  for select to authenticated using (user_id = auth.uid());

create policy "read own and friends completions" on public.quest_completions
  for select to authenticated using (private.can_view_completion(id));

create policy "read own places" on public.completion_places
  for select to authenticated using (user_id = auth.uid());

create policy "read own xp events" on public.xp_events
  for select to authenticated using (user_id = auth.uid());

create policy "read own friendships" on public.friendships
  for select to authenticated
  using (auth.uid() in (requester_id, addressee_id));

create policy "read own blocks" on public.blocks
  for select to authenticated using (blocker_id = auth.uid());

create policy "read reactions" on public.reactions
  for select to authenticated using (private.can_view_completion(completion_id));
create policy "add own reaction" on public.reactions
  for insert to authenticated
  with check (user_id = auth.uid() and private.can_view_completion(completion_id));
create policy "remove own reaction" on public.reactions
  for delete to authenticated using (user_id = auth.uid());

create policy "read comments" on public.comments
  for select to authenticated
  using (
    private.can_view_completion(completion_id)
    and (moderation_status = 'visible' or user_id = auth.uid())
    and not private.is_blocked(auth.uid(), user_id)
  );
create policy "add own comment" on public.comments
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and moderation_status = 'visible'
    and private.can_view_completion(completion_id)
  );
create policy "delete own comment or comment on own post" on public.comments
  for delete to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.quest_completions c
               where c.id = completion_id and c.user_id = auth.uid())
  );
revoke update on public.comments from anon, authenticated;

create policy "read own reports" on public.reports
  for select to authenticated using (reporter_id = auth.uid());

create policy "read own duels" on public.duels
  for select to authenticated
  using (auth.uid() in (challenger_id, opponent_id));

-- Nothing for anonymous (not signed in) users.
revoke all on all tables in schema public from anon;

-- ---------------------------------------------------------------------
-- 8. Storage buckets (private) and their policies
--    File names: <user_id>/<random>.jpg
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('proofs',  'proofs',  false, 5242880, array['image/jpeg']),
  ('avatars', 'avatars', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

create policy "proofs: upload into own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "proofs: read own and friends" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'proofs'
    and ((storage.foldername(name))[1] = auth.uid()::text or private.can_view_proof(name))
  );

create policy "proofs: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatars: upload into own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatars: read own, friends and requests" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'avatars'
    and ((storage.foldername(name))[1] = auth.uid()::text
         or private.can_view_avatar(((storage.foldername(name))[1])::uuid))
  );

create policy "avatars: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------
-- 9. App functions (RPCs). Called with supabase.rpc('name', {...}).
-- ---------------------------------------------------------------------

-- Small helper: raises an error if nobody is signed in.
create function private.require_user()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  return uid;
end;
$$;

-- ---- Onboarding ------------------------------------------------------

-- Step 1: birthdate. Returns 'ok' or 'underage'. The birthdate can only be
-- set once, and an under-18 result is remembered (no retry with another date).
create function public.set_birthdate(p_birthdate date)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  pp public.private_profiles;
begin
  select * into pp from public.private_profiles where user_id = uid for update;

  if pp.age_blocked_at is not null then
    return 'underage';
  end if;
  if pp.birthdate is not null then
    return 'ok';
  end if;
  if p_birthdate is null or p_birthdate < date '1900-01-01' or p_birthdate > private.today() then
    raise exception 'INVALID_BIRTHDATE';
  end if;

  if p_birthdate > (private.today() - interval '18 years')::date then
    update public.private_profiles set age_blocked_at = now() where user_id = uid;
    return 'underage';
  end if;

  update public.private_profiles set birthdate = p_birthdate where user_id = uid;
  return 'ok';
end;
$$;

-- Last step: everything else. Requires a valid birthdate.
create function public.complete_onboarding(
  p_username text,
  p_display_name text,
  p_courage_level smallint,
  p_city_id text,
  p_language text,
  p_accept_terms boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  pp public.private_profiles;
begin
  select * into pp from public.private_profiles where user_id = uid;
  if pp.birthdate is null or pp.age_blocked_at is not null then
    raise exception 'AGE_NOT_CONFIRMED';
  end if;
  if not coalesce(p_accept_terms, false) then
    raise exception 'TERMS_NOT_ACCEPTED';
  end if;
  if exists (select 1 from public.profiles where username = lower(p_username) and id <> uid) then
    raise exception 'USERNAME_TAKEN';
  end if;

  update public.profiles set
    username = lower(btrim(p_username)),
    display_name = btrim(p_display_name),
    courage_level = p_courage_level,
    city_id = p_city_id,
    language = p_language,
    onboarding_completed_at = coalesce(onboarding_completed_at, now())
  where id = uid;

  update public.private_profiles set
    terms_accepted_at = coalesce(terms_accepted_at, now()),
    privacy_accepted_at = coalesce(privacy_accepted_at, now())
  where user_id = uid;
end;
$$;

create function public.is_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select lower(btrim(p_username)) ~ '^[a-z0-9_.]{3,20}$'
     and not exists (
       select 1 from public.profiles
       where username = lower(btrim(p_username)) and id <> auth.uid()
     )
$$;

-- ---- Daily quest -----------------------------------------------------

-- Returns today's main + easy quest and this week's boss quest.
-- Creates the assignment the first time it is called on a day.
create function public.get_today(p_lang text default 'de')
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
  da public.daily_assignments;
  wa public.weekly_assignments;
  main_id uuid;
  easy_id uuid;
  boss_id uuid;
  done_daily public.quest_completions;
  done_boss public.quest_completions;
begin
  select * into prof from public.profiles where id = uid;
  if prof.onboarding_completed_at is null then
    raise exception 'ONBOARDING_INCOMPLETE';
  end if;

  select * into da from public.daily_assignments where user_id = uid and quest_date = d;
  if not found then
    main_id := private.pick_quest(uid, prof.city_id, private.main_tiers(prof.courage_level), null);
    easy_id := private.pick_quest(uid, prof.city_id, array['easy'], array[main_id]);
    if main_id is null or easy_id is null then
      raise exception 'NO_QUESTS_AVAILABLE';
    end if;
    insert into public.daily_assignments (user_id, quest_date, main_quest_id, easy_quest_id)
    values (uid, d, main_id, easy_id)
    on conflict (user_id, quest_date) do nothing;
    select * into da from public.daily_assignments where user_id = uid and quest_date = d;
  end if;

  select * into wa from public.weekly_assignments where user_id = uid and week_start = ws;
  if not found then
    boss_id := private.pick_quest(uid, prof.city_id, array['boss'], null);
    if boss_id is not null then
      insert into public.weekly_assignments (user_id, week_start, boss_quest_id)
      values (uid, ws, boss_id)
      on conflict (user_id, week_start) do nothing;
      select * into wa from public.weekly_assignments where user_id = uid and week_start = ws;
    end if;
  end if;

  select * into done_daily from public.quest_completions
  where user_id = uid and quest_date = d and slot in ('main', 'easy');
  select * into done_boss from public.quest_completions
  where user_id = uid and week_start = ws and slot = 'boss';

  return jsonb_build_object(
    'date', d,
    'main', private.quest_json(da.main_quest_id, p_lang),
    'easy', private.quest_json(da.easy_quest_id, p_lang),
    'boss', case when wa.boss_quest_id is null then null
                 else private.quest_json(wa.boss_quest_id, p_lang) end,
    'completed_slot', done_daily.slot,
    'boss_completed', done_boss.id is not null
  );
end;
$$;

-- ---- Completing a quest ----------------------------------------------

-- The app uploads both photos first, then calls this function.
-- Location is only used for the check and the user's own map; others only
-- ever see "location_verified: true/false".
create function public.complete_quest(
  p_quest_id uuid,
  p_photo_back_path text,
  p_photo_front_path text,
  p_latitude double precision default null,
  p_longitude double precision default null,
  p_accuracy_m double precision default null,
  p_district_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  d date := private.today();
  ws date := private.week_start(private.today());
  prof public.profiles;
  q public.quests;
  tier public.quest_tiers;
  v_slot text;
  verified boolean := false;
  tolerance double precision;
  completion_id uuid;
  place_lat double precision;
  place_lng double precision;
  place_district text;
  old_level integer;
  new_streak integer;
  path_pattern text := '^' || uid::text || '/[A-Za-z0-9_-]+\.jpg$';
begin
  -- Lock the profile row so two quick taps can't count twice.
  select * into prof from public.profiles where id = uid for update;

  select * into q from public.quests where id = p_quest_id;
  if not found then
    raise exception 'QUEST_NOT_FOUND';
  end if;
  select * into tier from public.quest_tiers where id = q.tier;

  -- Is this quest assigned to the user today / this week?
  if exists (select 1 from public.daily_assignments
             where user_id = uid and quest_date = d and main_quest_id = p_quest_id) then
    v_slot := 'main';
  elsif exists (select 1 from public.daily_assignments
                where user_id = uid and quest_date = d and easy_quest_id = p_quest_id) then
    v_slot := 'easy';
  elsif exists (select 1 from public.weekly_assignments
                where user_id = uid and week_start = ws and boss_quest_id = p_quest_id) then
    v_slot := 'boss';
  else
    raise exception 'QUEST_NOT_ASSIGNED';
  end if;

  if v_slot in ('main', 'easy') and exists (
      select 1 from public.quest_completions
      where user_id = uid and quest_date = d and slot in ('main', 'easy')) then
    raise exception 'ALREADY_COMPLETED';
  end if;
  if v_slot = 'boss' and exists (
      select 1 from public.quest_completions
      where user_id = uid and week_start = ws and slot = 'boss') then
    raise exception 'ALREADY_COMPLETED';
  end if;

  -- Photos must be in the user's own folder and really uploaded.
  if p_photo_back_path !~ path_pattern or p_photo_front_path !~ path_pattern
     or p_photo_back_path = p_photo_front_path then
    raise exception 'INVALID_PHOTO_PATH';
  end if;
  if (select count(*) from storage.objects
      where bucket_id = 'proofs' and name in (p_photo_back_path, p_photo_front_path)) <> 2 then
    raise exception 'PHOTO_NOT_UPLOADED';
  end if;

  -- Location check for quests with a place.
  if q.latitude is not null then
    if p_latitude is null or p_longitude is null then
      raise exception 'LOCATION_REQUIRED';
    end if;
    -- GPS is not exact: allow up to 50 m extra for the reported accuracy.
    tolerance := least(greatest(coalesce(p_accuracy_m, 0), 0), 50);
    if private.distance_m(p_latitude, p_longitude, q.latitude, q.longitude) > q.radius_m + tolerance then
      raise exception 'OUT_OF_RANGE';
    end if;
    verified := true;
  end if;

  insert into public.quest_completions
    (user_id, quest_id, slot, quest_date, week_start, photo_back_path, photo_front_path,
     location_verified, xp_awarded)
  values
    (uid, q.id, v_slot, d, ws, p_photo_back_path, p_photo_front_path, verified, q.xp)
  returning id into completion_id;

  -- Private place for the user's own map (quest place, else rounded GPS).
  if q.latitude is not null then
    place_lat := q.latitude;
    place_lng := q.longitude;
  elsif p_latitude is not null and p_longitude is not null then
    place_lat := round(p_latitude::numeric, 3)::double precision;
    place_lng := round(p_longitude::numeric, 3)::double precision;
  end if;
  place_district := coalesce(
    q.district_id,
    (select id from public.districts where id = p_district_id)
  );
  if place_lat is not null then
    insert into public.completion_places (completion_id, user_id, latitude, longitude, district_id)
    values (completion_id, uid, place_lat, place_lng, place_district);
  end if;

  insert into public.xp_events (user_id, amount, source, completion_id)
  values (uid, q.xp, 'quest', completion_id);

  -- Streak: same day = unchanged, yesterday = +1, otherwise start at 1.
  new_streak := case
    when prof.last_completed_on = d then prof.current_streak
    when prof.last_completed_on = d - 1 then prof.current_streak + 1
    else 1
  end;
  old_level := public.level_for_xp(prof.xp_total);

  update public.profiles set
    xp_total = xp_total + q.xp,
    current_streak = new_streak,
    longest_streak = greatest(longest_streak, new_streak),
    last_completed_on = d,
    stat_courage = stat_courage + tier.stat_courage,
    stat_curiosity = stat_curiosity + tier.stat_curiosity,
    stat_social = stat_social + tier.stat_social,
    stat_explorer = stat_explorer + tier.stat_explorer
  where id = uid
  returning * into prof;

  return jsonb_build_object(
    'completion_id', completion_id,
    'slot', v_slot,
    'xp_awarded', q.xp,
    'xp_total', prof.xp_total,
    'level', public.level_for_xp(prof.xp_total),
    'level_up', public.level_for_xp(prof.xp_total) > old_level,
    'streak', prof.current_streak,
    'location_verified', verified,
    'stat_gains', jsonb_build_object(
      'courage', tier.stat_courage,
      'curiosity', tier.stat_curiosity,
      'social', tier.stat_social,
      'explorer', tier.stat_explorer
    )
  );
end;
$$;

-- ---- Progress (Today screen + Profile) -------------------------------

create function public.get_my_progress()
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
begin
  select * into prof from public.profiles where id = uid;
  lvl := public.level_for_xp(prof.xp_total);
  streak := private.effective_streak(prof.current_streak, prof.last_completed_on);
  completed_today := prof.last_completed_on = d;

  return jsonb_build_object(
    'xp_total', prof.xp_total,
    'level', lvl,
    'level_xp_start', public.xp_for_level(lvl),
    'level_xp_next', public.xp_for_level(lvl + 1),
    'current_streak', streak,
    'longest_streak', prof.longest_streak,
    'completed_today', completed_today,
    'streak_at_risk', streak > 0 and not completed_today,
    'week', (
      select jsonb_agg(jsonb_build_object(
        'date', day::date,
        'done', exists (select 1 from public.quest_completions c
                        where c.user_id = uid and c.quest_date = day::date)
      ) order by day)
      from generate_series(ws, ws + 6, interval '1 day') as day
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

-- Own map: all places + discovered districts.
create function public.get_my_map()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'places', coalesce((
      select jsonb_agg(jsonb_build_object(
        'completion_id', p.completion_id,
        'latitude', p.latitude,
        'longitude', p.longitude,
        'district_id', p.district_id,
        'quest_date', c.quest_date,
        'tier', q.tier
      ) order by c.created_at desc)
      from public.completion_places p
      join public.quest_completions c on c.id = p.completion_id
      join public.quests q on q.id = c.quest_id
      where p.user_id = auth.uid()
    ), '[]'::jsonb),
    'discovered_district_ids', coalesce((
      select jsonb_agg(distinct p.district_id)
      from public.completion_places p
      where p.user_id = auth.uid() and p.district_id is not null
    ), '[]'::jsonb)
  )
$$;

-- ---- Friends ---------------------------------------------------------

-- Search by username. Returns only public basics, never for blocked users.
create function public.search_users(p_query text)
returns table (id uuid, username text, display_name text, friendship_status text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name,
    (select case
       when f.status = 'accepted' then 'friends'
       when f.requester_id = auth.uid() then 'request_sent'
       else 'request_received' end
     from public.friendships f
     where (f.requester_id = auth.uid() and f.addressee_id = p.id)
        or (f.requester_id = p.id and f.addressee_id = auth.uid())) as friendship_status
  from public.profiles p
  where char_length(btrim(p_query)) >= 2
    and p.username like lower(btrim(replace(replace(p_query, '%', ''), '_', '\_'))) || '%'
    and p.id <> auth.uid()
    and p.onboarding_completed_at is not null
    and not private.is_blocked(auth.uid(), p.id)
  order by p.username
  limit 20
$$;

create function public.send_friend_request(p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  f public.friendships;
begin
  if p_user_id = uid then
    raise exception 'CANNOT_ADD_SELF';
  end if;
  if private.is_blocked(uid, p_user_id) then
    raise exception 'USER_NOT_FOUND';
  end if;
  if not exists (select 1 from public.profiles
                 where id = p_user_id and onboarding_completed_at is not null) then
    raise exception 'USER_NOT_FOUND';
  end if;

  select * into f from public.friendships
  where least(requester_id, addressee_id) = least(uid, p_user_id)
    and greatest(requester_id, addressee_id) = greatest(uid, p_user_id);

  if found then
    if f.status = 'accepted' then
      return 'friends';
    elsif f.requester_id = p_user_id then
      -- They already asked us: accept.
      update public.friendships set status = 'accepted', responded_at = now() where id = f.id;
      return 'friends';
    else
      return 'request_sent';
    end if;
  end if;

  insert into public.friendships (requester_id, addressee_id) values (uid, p_user_id);
  return 'request_sent';
end;
$$;

create function public.respond_friend_request(p_request_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
begin
  if p_accept then
    update public.friendships set status = 'accepted', responded_at = now()
    where id = p_request_id and addressee_id = uid and status = 'pending';
  else
    delete from public.friendships
    where id = p_request_id and addressee_id = uid and status = 'pending';
  end if;
  if not found then
    raise exception 'REQUEST_NOT_FOUND';
  end if;
end;
$$;

-- Removes a friend, or cancels a request in either direction.
create function public.remove_friend(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
begin
  delete from public.friendships
  where (requester_id = uid and addressee_id = p_user_id)
     or (requester_id = p_user_id and addressee_id = uid);
  -- Open duels between the two end too.
  update public.duels set status = 'cancelled'
  where status in ('pending', 'accepted')
    and week_start >= private.week_start(private.today())
    and ((challenger_id = uid and opponent_id = p_user_id)
      or (challenger_id = p_user_id and opponent_id = uid));
end;
$$;

create function public.block_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
begin
  if p_user_id = uid then
    raise exception 'CANNOT_BLOCK_SELF';
  end if;
  perform public.remove_friend(p_user_id);
  insert into public.blocks (blocker_id, blocked_id) values (uid, p_user_id)
  on conflict do nothing;
end;
$$;

create function public.unblock_user(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.blocks where blocker_id = auth.uid() and blocked_id = p_user_id
$$;

-- Friends + open requests in one list.
create function public.get_friends()
returns table (
  friendship_id uuid,
  user_id uuid,
  username text,
  display_name text,
  avatar_path text,
  status text,               -- 'friends' | 'request_sent' | 'request_received'
  current_streak integer,
  level integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id,
         p.id, p.username, p.display_name, p.avatar_path,
         case when f.status = 'accepted' then 'friends'
              when f.requester_id = auth.uid() then 'request_sent'
              else 'request_received' end,
         case when f.status = 'accepted'
              then private.effective_streak(p.current_streak, p.last_completed_on) else 0 end,
         case when f.status = 'accepted' then public.level_for_xp(p.xp_total) else 0 end
  from public.friendships f
  join public.profiles p
    on p.id = case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
  where auth.uid() in (f.requester_id, f.addressee_id)
  order by (f.status = 'pending' and f.addressee_id = auth.uid()) desc, p.display_name
$$;

create function public.get_blocked_users()
returns table (user_id uuid, username text, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name
  from public.blocks b join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid()
  order by p.username
$$;

-- ---- Feed --------------------------------------------------------------

create function public.get_feed(p_lang text default 'de', p_before timestamptz default null,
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
  is_own boolean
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
         c.user_id = auth.uid()
  from public.quest_completions c
  join public.profiles p on p.id = c.user_id
  join public.quests q on q.id = c.quest_id
  where (c.user_id = auth.uid()
         or (c.moderation_status = 'visible' and private.are_friends(auth.uid(), c.user_id)))
    and c.moderation_status <> 'removed'
    and (p_before is null or c.created_at < p_before)
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;

create function public.get_comments(p_completion_id uuid)
returns table (id uuid, user_id uuid, username text, display_name text, body text,
               created_at timestamptz, is_own boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select cm.id, p.id, p.username, p.display_name, cm.body, cm.created_at, cm.user_id = auth.uid()
  from public.comments cm
  join public.profiles p on p.id = cm.user_id
  where cm.completion_id = p_completion_id
    and private.can_view_completion(p_completion_id)
    and (cm.moderation_status = 'visible' or cm.user_id = auth.uid())
    and not private.is_blocked(auth.uid(), cm.user_id)
  order by cm.created_at
$$;

-- ---- Reports (moderation) ------------------------------------------------

-- A reported photo or comment is hidden for everyone until a moderator
-- checks it (see docs/MODERATION.md).
create function public.report_content(p_target_type text, p_target_id uuid,
                                      p_reason text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
begin
  if p_target_type = 'completion' then
    if not private.can_view_completion(p_target_id) then
      raise exception 'NOT_FOUND';
    end if;
    update public.quest_completions set moderation_status = 'under_review'
    where id = p_target_id and moderation_status = 'visible' and user_id <> uid;
  elsif p_target_type = 'comment' then
    if not exists (select 1 from public.comments cm
                   where cm.id = p_target_id and private.can_view_completion(cm.completion_id)) then
      raise exception 'NOT_FOUND';
    end if;
    update public.comments set moderation_status = 'under_review'
    where id = p_target_id and moderation_status = 'visible' and user_id <> uid;
  elsif p_target_type = 'user' then
    if p_target_id = uid or not exists (select 1 from public.profiles where id = p_target_id) then
      raise exception 'NOT_FOUND';
    end if;
  else
    raise exception 'INVALID_TARGET';
  end if;

  insert into public.reports (reporter_id, target_type, target_id, reason, note)
  values (uid, p_target_type, p_target_id, p_reason, nullif(btrim(p_note), ''))
  on conflict (reporter_id, target_type, target_id) do nothing;
end;
$$;

-- ---- XP duel -------------------------------------------------------------

create function private.week_xp(p_user uuid, p_week_start date)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(amount), 0)::integer
  from public.xp_events
  where user_id = p_user
    and (created_at at time zone 'Europe/Vienna')::date between p_week_start and p_week_start + 6
$$;

-- Challenge a friend for the current week (Monday to Sunday).
-- Each person can be in one open duel per week.
create function public.challenge_duel(p_opponent_id uuid)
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

create function public.respond_duel(p_duel_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
begin
  update public.duels
  set status = case when p_accept then 'accepted' else 'declined' end,
      responded_at = now()
  where id = p_duel_id and opponent_id = uid and status = 'pending'
    and week_start = private.week_start(private.today());
  if not found then
    raise exception 'DUEL_NOT_FOUND';
  end if;
end;
$$;

-- Duels of this week and last week, with live scores.
create function public.get_duels()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x order by x.week_start desc, x.created_at desc), '[]'::jsonb)
  from (
    select
      dl.id, dl.week_start, dl.status, dl.created_at,
      dl.challenger_id = auth.uid() as i_am_challenger,
      dl.week_start + 7 <= private.today() as finished,
      o.id as opponent_id, o.username as opponent_username,
      o.display_name as opponent_display_name, o.avatar_path as opponent_avatar_path,
      private.week_xp(auth.uid(), dl.week_start) as my_xp,
      private.week_xp(o.id, dl.week_start) as opponent_xp
    from public.duels dl
    join public.profiles o
      on o.id = case when dl.challenger_id = auth.uid() then dl.opponent_id else dl.challenger_id end
    where auth.uid() in (dl.challenger_id, dl.opponent_id)
      and dl.status in ('pending', 'accepted')
      and dl.week_start >= private.week_start(private.today()) - 7
  ) x
$$;

-- ---------------------------------------------------------------------
-- 10. Who may call which function
-- ---------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
-- Internal helpers stay closed (only the few used by policies are granted above).
revoke execute on all functions in schema private from public, anon;
grant execute on function
  private.are_friends(uuid, uuid),
  private.is_blocked(uuid, uuid),
  private.can_view_completion(uuid),
  private.can_view_proof(text),
  private.can_view_avatar(uuid),
  private.require_user(),
  private.today()
to authenticated;
