-- =====================================================================
-- Quo – growth features + admin control center
--
-- Part A: remote control for the team (no app release needed)
--   admins/moderators, audit log, bans, remote config, feature flags,
--   announcements, text overrides, quest planning, XP boosts,
--   community challenges, achievements, broadcasts.
-- Part B: growth features
--   invite codes + rewards, co-op quests (tag friends), streak freezes and
--   milestones, achievements, notifications inbox + push, nudges,
--   friends leaderboard, friend suggestions, friend profiles, quest reroll.
--
-- Same rules as in the first migration: RLS on every table, the app never
-- writes XP itself, SECURITY DEFINER functions use search_path = ''.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Small changes to existing tables
-- ---------------------------------------------------------------------

alter table public.xp_events drop constraint xp_events_source_check;
alter table public.xp_events add constraint xp_events_source_check check (source in (
  'quest', 'bonus', 'prediction', 'admin', 'referral', 'coop', 'milestone', 'achievement', 'challenge'
));
alter table public.xp_events add column note text check (char_length(note) <= 200);

alter table public.quests
  add column starts_on date,                    -- seasonal quests: first day
  add column ends_on date,                      -- seasonal quests: last day
  add column weight smallint not null default 10 check (weight between 1 and 100); -- pick chance

alter table public.daily_assignments add column rerolls smallint not null default 0;

alter table public.profiles
  add column invite_code text unique,
  add column notification_prefs jsonb not null default '{}'::jsonb;

-- ---------------------------------------------------------------------
-- 1. Generic helpers
-- ---------------------------------------------------------------------

-- Picks the text for a language from {"de": "...", "en": "..."}.
create function private.tr(p jsonb, p_lang text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p is null or jsonb_typeof(p) <> 'object' then null
    else coalesce(p ->> p_lang, p ->> 'en', p ->> 'de',
                  (select e.value from jsonb_each_text(p) e limit 1)) end
$$;

-- '1.10.0' >= '1.9.2' -> true. Missing parts count as 0.
create function private.version_gte(a text, b text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select (
    select array_agg(coalesce(nullif(regexp_replace(x, '\D', '', 'g'), ''), '0')::integer order by o)
    from unnest((string_to_array(coalesce(a, '0') || '.0.0', '.'))[1:3]) with ordinality as u(x, o)
  ) >= (
    select array_agg(coalesce(nullif(regexp_replace(x, '\D', '', 'g'), ''), '0')::integer order by o)
    from unnest((string_to_array(coalesce(b, '0') || '.0.0', '.'))[1:3]) with ordinality as u(x, o)
  )
$$;

-- ---------------------------------------------------------------------
-- 2. Team: admins, moderators, audit log, bans
-- ---------------------------------------------------------------------

-- 'admin': everything. 'moderator': reports, bans, user lookup.
-- The first admin is added by hand in the SQL editor (see docs/ADMIN.md).
create table public.admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  role text not null check (role in ('admin', 'moderator')),
  created_at timestamptz not null default now()
);

create function private.staff_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$ select a.role from public.admins a where a.user_id = auth.uid() $$;

create function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select private.staff_role() is not null $$;

create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select coalesce(private.staff_role() = 'admin', false) $$;

-- Every change made by the team is written here.
create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  admin_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index admin_audit_log_created on public.admin_audit_log (created_at desc);

create function private.audit(p_action text, p_target text, p_details jsonb default '{}'::jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.admin_audit_log (admin_id, action, target, details)
  values (auth.uid(), p_action, p_target, coalesce(p_details, '{}'::jsonb))
$$;

create table public.user_bans (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  reason text check (char_length(reason) <= 500),
  banned_until timestamptz,                    -- null = for good
  banned_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create function private.is_banned(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_bans b
    where b.user_id = p_user and (b.banned_until is null or b.banned_until > now())
  )
$$;

-- Same as before, but banned users can't use the app any more.
create or replace function private.require_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if private.is_banned(uid) then
    raise exception 'BANNED' using errcode = '42501';
  end if;
  return uid;
end;
$$;

create function private.require_staff()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
begin
  if not private.is_staff() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return uid;
end;
$$;

create function private.require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return uid;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Remote config (numbers, texts, links the team can change live)
-- ---------------------------------------------------------------------

create table public.app_config (
  key text primary key check (key ~ '^[a-z0-9_]+(\.[a-z0-9_]+)*$'),
  value jsonb not null,
  description text,
  is_public boolean not null default true,     -- sent to the app at start
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

create function private.cfg(p_key text, p_default jsonb default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$ select coalesce((select c.value from public.app_config c where c.key = p_key), p_default) $$;

create function private.cfg_int(p_key text, p_default integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    case when jsonb_typeof(private.cfg(p_key)) = 'number' then (private.cfg(p_key) #>> '{}')::numeric::integer end,
    p_default)
$$;

create function private.cfg_bool(p_key text, p_default boolean)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    case when jsonb_typeof(private.cfg(p_key)) = 'boolean' then (private.cfg(p_key) #>> '{}')::boolean end,
    p_default)
$$;

insert into public.app_config (key, value, description) values
  ('app.min_version', '{"ios": "1.0.0", "android": "1.0.0"}',
   'Older app versions must update from the store (blocking screen).'),
  ('app.latest_version', '{"ios": "1.0.0", "android": "1.0.0"}',
   'Newest store version. Older versions see a soft "update available" hint.'),
  ('app.store_urls', '{"ios": "https://apps.apple.com/", "android": "https://play.google.com/store/apps/details?id=at.quoapp.quo"}',
   'Store links for the update screen.'),
  ('app.maintenance', '{"enabled": false, "message": {"de": "Wir machen Quo gerade besser. Bitte versuch es gleich nochmal.", "en": "We are improving Quo right now. Please try again in a moment."}}',
   'Maintenance mode: blocks the app with this message.'),
  ('app.ota_strategy', '"next_launch"',
   'Over-the-air updates: "next_launch" (quietly on next start) or "immediate" (reload right away).'),
  ('links', '{"terms": "https://example.com/quo/agb", "privacy": "https://example.com/quo/datenschutz", "support": "mailto:support@example.com", "website": "https://example.com/quo"}',
   'Legal and support links shown in the app.'),
  ('quests.courage_tiers', '{"1": ["explore"], "2": ["explore", "social_light"], "3": ["social_light", "brave"]}',
   'Which tiers the main quest can have per courage level.'),
  ('quests.rerolls_per_day', '1', 'How often a user may swap the main quest per day.'),
  ('quests.repeat_cooldown_days', '30', 'Days before the same quest is preferred again.'),
  ('location.max_accuracy_bonus_m', '50', 'Max. extra meters added for bad GPS accuracy.'),
  ('streak.max_freezes', '3', 'Max. streak freezes a user can hold.'),
  ('streak.milestones',
   '{"3": {"xp": 10, "freezes": 0}, "7": {"xp": 25, "freezes": 1}, "14": {"xp": 50, "freezes": 1}, "30": {"xp": 100, "freezes": 2}, "50": {"xp": 150, "freezes": 1}, "100": {"xp": 300, "freezes": 2}, "365": {"xp": 1000, "freezes": 3}}',
   'Streak milestones: bonus XP and freezes (paid once, when a new personal record reaches the day).'),
  ('referral.inviter_xp', '50', 'XP for the inviter when the invited friend finishes the first quest.'),
  ('referral.invitee_xp', '50', 'XP for the new user on the first quest.'),
  ('referral.inviter_freezes', '1', 'Streak freezes for the inviter.'),
  ('referral.max_rewarded_per_month', '20', 'Anti-abuse: max. rewarded invites per inviter and month.'),
  ('referral.redeem_window_days', '14', 'How many days after sign-up a code can still be entered.'),
  ('coop.bonus_xp', '15', 'XP for both when two friends tag each other on the same day.'),
  ('coop.max_tags', '3', 'Max. friends to tag on one quest.'),
  ('nudge.per_day', '5', 'How many friends one user may nudge per day.'),
  ('share.invite_base_url', '"https://example.com/quo/i/"', 'Invite links: base URL + code.'),
  ('share.hashtag', '"#quoapp"', 'Hashtag on share cards.'),
  ('reminders', '{"morning": "10:00", "evening": "19:00", "evening_enabled": true}',
   'Local reminder times on the phone.'),
  ('feed.page_size', '20', 'Posts per page in the feed.');

-- ---------------------------------------------------------------------
-- 4. Feature flags (switch features on/off, % rollout, per city/platform)
-- ---------------------------------------------------------------------

create table public.feature_flags (
  key text primary key check (key ~ '^[a-z0-9_]+$'),
  enabled boolean not null default false,
  rollout_percent smallint not null default 100 check (rollout_percent between 0 and 100),
  cities text[],                               -- null/empty = all cities
  platforms text[],                            -- 'ios' / 'android', null/empty = all
  min_app_version text,
  description text,
  updated_at timestamptz not null default now()
);

-- The same user always lands in the same % bucket for a flag.
create function private.flag_on(p_key text, p_uid uuid, p_city text, p_platform text, p_version text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select f.enabled
      and (f.cities is null or cardinality(f.cities) = 0 or coalesce(p_city = any (f.cities), false))
      and (f.platforms is null or cardinality(f.platforms) = 0 or p_platform is null
           or p_platform = any (f.platforms))
      and (f.min_app_version is null or p_version is null or private.version_gte(p_version, f.min_app_version))
      and (f.rollout_percent >= 100
           or (p_uid is not null and ((hashtext(f.key || ':' || p_uid::text)::bigint % 100) + 100) % 100 < f.rollout_percent))
    from public.feature_flags f where f.key = p_key
  ), false)
$$;

-- Server-side check for the current user.
create function private.feature(p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.flag_on(p_key, auth.uid(),
                         (select p.city_id from public.profiles p where p.id = auth.uid()), null, null)
$$;

create function private.require_feature(p_key text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.feature(p_key) then
    raise exception 'FEATURE_DISABLED';
  end if;
end;
$$;

insert into public.feature_flags (key, enabled, description) values
  ('phone_login', false, 'Login with SMS code (costs money per SMS).'),
  ('invites', true, 'Invite codes, invite card, rewards.'),
  ('share_cards', true, 'Share card after a quest and for milestones.'),
  ('coop_tags', true, 'Tag friends on a quest; co-op bonus.'),
  ('nudges', true, 'Nudge friends whose streak is in danger.'),
  ('leaderboard', true, 'Weekly XP ranking among friends.'),
  ('achievements', true, 'Badges on profile and success screen.'),
  ('quest_reroll', true, 'Swap the main quest once a day.'),
  ('community_challenges', true, 'City-wide goals on the Today screen.'),
  ('friend_suggestions', true, 'Friends of friends on the add screen.'),
  ('push_notifications', true, 'Register for push and send push messages.'),
  ('notifications_inbox', true, 'Bell with in-app notifications.');

-- ---------------------------------------------------------------------
-- 5. Announcements (banners) and text overrides
-- ---------------------------------------------------------------------

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title jsonb not null,                        -- {"de": "...", "en": "..."}
  body jsonb not null default '{}'::jsonb,
  cta_label jsonb not null default '{}'::jsonb,
  cta_url text,                                -- https://... or quo://...
  style text not null default 'info' check (style in ('info', 'event', 'warning', 'celebration')),
  city_id text references public.cities (id),
  platforms text[],
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  priority smallint not null default 0,
  dismissible boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Any app text can be changed live: key = the i18n key, e.g. 'today.allDone'.
create table public.translation_overrides (
  language text not null check (language ~ '^[a-z]{2}$'),
  key text not null check (key ~ '^[A-Za-z0-9_.]+$'),
  value text not null check (char_length(value) <= 2000),
  updated_at timestamptz not null default now(),
  primary key (language, key)
);

-- ---------------------------------------------------------------------
-- 6. Quest planning, XP boosts, community challenges
-- ---------------------------------------------------------------------

-- "Quest of the day": everybody (in a city) gets the same quest on a date.
create table public.quest_schedule (
  id uuid primary key default gen_random_uuid(),
  quest_date date not null,                    -- for 'boss': the Monday of the week
  slot text not null check (slot in ('main', 'easy', 'boss')),
  city_id text references public.cities (id),  -- null = all cities
  quest_id uuid not null references public.quests (id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);
create unique index quest_schedule_unique
  on public.quest_schedule (quest_date, slot, coalesce(city_id, '*'));

-- Double XP weekends etc.
create table public.xp_boosts (
  id uuid primary key default gen_random_uuid(),
  name jsonb not null default '{}'::jsonb,
  multiplier numeric(4, 2) not null check (multiplier between 1 and 5),
  tier text references public.quest_tiers (id),  -- null = all tiers
  city_id text references public.cities (id),    -- null = all cities
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

-- "Vienna, 1000 quests this week": everybody plays together.
create table public.community_challenges (
  id uuid primary key default gen_random_uuid(),
  title jsonb not null,
  description jsonb not null default '{}'::jsonb,
  city_id text references public.cities (id),
  target integer not null check (target > 0),
  reward_xp integer not null default 0 check (reward_xp >= 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table public.challenge_claims (
  challenge_id uuid not null references public.community_challenges (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  claimed_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);

-- ---------------------------------------------------------------------
-- 7. Growth: invites, co-op, nudges, achievements, notifications, push
-- ---------------------------------------------------------------------

create table public.referrals (
  invitee_id uuid primary key references public.profiles (id) on delete cascade,
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  rewarded_at timestamptz,                     -- set on the invitee's first quest
  check (invitee_id <> inviter_id)
);
create index referrals_inviter on public.referrals (inviter_id);

-- "I did this quest with ..." (friends only).
create table public.completion_tags (
  completion_id uuid not null references public.quest_completions (id) on delete cascade,
  tagged_user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (completion_id, tagged_user_id)
);
create index completion_tags_user on public.completion_tags (tagged_user_id);

-- One co-op bonus per pair and day.
create table public.coop_bonuses (
  quest_date date not null,
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (quest_date, user_a, user_b),
  check (user_a < user_b)
);

create table public.nudges (
  sender_id uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  quest_date date not null,
  created_at timestamptz not null default now(),
  primary key (sender_id, receiver_id, quest_date)
);

-- Badges. kind + threshold decide when they unlock. Editable by admins.
create table public.achievements (
  id text primary key check (id ~ '^[a-z0-9_]+$'),
  icon text not null default 'award',          -- lucide icon name used by the app
  title jsonb not null,
  description jsonb not null default '{}'::jsonb,
  kind text not null check (kind in ('quests', 'streak', 'districts', 'level', 'invites', 'tier',
                                     'friends', 'coop', 'xp')),
  threshold integer not null check (threshold > 0),
  tier text references public.quest_tiers (id), -- only for kind = 'tier'
  reward_xp integer not null default 0 check (reward_xp >= 0),
  active boolean not null default true,
  sort_order smallint not null default 0
);

create table public.user_achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  achievement_id text not null references public.achievements (id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

insert into public.achievements (id, icon, kind, threshold, tier, reward_xp, sort_order, title, description) values
  ('first_quest', 'footprints', 'quests', 1, null, 10, 1,
   '{"de": "Erster Schritt", "en": "First step"}', '{"de": "Deine erste Quest geschafft.", "en": "Finished your first quest."}'),
  ('quests_10', 'compass', 'quests', 10, null, 25, 2,
   '{"de": "Unterwegs", "en": "On the move"}', '{"de": "10 Quests geschafft.", "en": "Finished 10 quests."}'),
  ('quests_50', 'route', 'quests', 50, null, 100, 3,
   '{"de": "Stadtkenner:in", "en": "City insider"}', '{"de": "50 Quests geschafft.", "en": "Finished 50 quests."}'),
  ('quests_100', 'crown', 'quests', 100, null, 250, 4,
   '{"de": "Legende", "en": "Legend"}', '{"de": "100 Quests geschafft.", "en": "Finished 100 quests."}'),
  ('streak_3', 'flame', 'streak', 3, null, 0, 10,
   '{"de": "Funke", "en": "Spark"}', '{"de": "3 Tage in Folge.", "en": "3 days in a row."}'),
  ('streak_7', 'flame', 'streak', 7, null, 0, 11,
   '{"de": "Eine Woche Feuer", "en": "A week on fire"}', '{"de": "7 Tage in Folge.", "en": "7 days in a row."}'),
  ('streak_30', 'flame', 'streak', 30, null, 0, 12,
   '{"de": "Unaufhaltbar", "en": "Unstoppable"}', '{"de": "30 Tage in Folge.", "en": "30 days in a row."}'),
  ('streak_100', 'flame', 'streak', 100, null, 0, 13,
   '{"de": "Hundert", "en": "One hundred"}', '{"de": "100 Tage in Folge.", "en": "100 days in a row."}'),
  ('districts_5', 'map', 'districts', 5, null, 25, 20,
   '{"de": "Grätzl-Hopper", "en": "District hopper"}', '{"de": "5 Bezirke entdeckt.", "en": "Discovered 5 districts."}'),
  ('districts_15', 'map', 'districts', 15, null, 75, 21,
   '{"de": "Kartograf:in", "en": "Cartographer"}', '{"de": "15 Bezirke entdeckt.", "en": "Discovered 15 districts."}'),
  ('level_5', 'star', 'level', 5, null, 0, 30,
   '{"de": "Level 5", "en": "Level 5"}', '{"de": "Level 5 erreicht.", "en": "Reached level 5."}'),
  ('level_10', 'star', 'level', 10, null, 0, 31,
   '{"de": "Level 10", "en": "Level 10"}', '{"de": "Level 10 erreicht.", "en": "Reached level 10."}'),
  ('brave_5', 'mountain', 'tier', 5, 'brave', 50, 40,
   '{"de": "Mutig", "en": "Brave"}', '{"de": "5 Brave-Quests geschafft.", "en": "Finished 5 brave quests."}'),
  ('social_10', 'message-circle', 'tier', 10, 'social_light', 50, 41,
   '{"de": "Kontaktfreudig", "en": "Outgoing"}', '{"de": "10 Social-Quests geschafft.", "en": "Finished 10 social quests."}'),
  ('boss_1', 'trophy', 'tier', 1, 'boss', 25, 42,
   '{"de": "Boss besiegt", "en": "Boss beaten"}', '{"de": "Deine erste Boss-Quest.", "en": "Your first boss quest."}'),
  ('friends_5', 'users', 'friends', 5, null, 25, 50,
   '{"de": "Crew", "en": "Crew"}', '{"de": "5 Freund:innen auf Quo.", "en": "5 friends on Quo."}'),
  ('invites_1', 'gift', 'invites', 1, null, 0, 51,
   '{"de": "Gastgeber:in", "en": "Host"}', '{"de": "Eine Person eingeladen.", "en": "Invited one person."}'),
  ('invites_5', 'gift', 'invites', 5, null, 100, 52,
   '{"de": "Botschafter:in", "en": "Ambassador"}', '{"de": "5 Personen eingeladen.", "en": "Invited 5 people."}'),
  ('coop_1', 'handshake', 'coop', 1, null, 10, 60,
   '{"de": "Zu zweit", "en": "Better together"}', '{"de": "Eine Quest gemeinsam gemacht.", "en": "Did a quest together."}'),
  ('coop_10', 'handshake', 'coop', 10, null, 50, 61,
   '{"de": "Dream-Team", "en": "Dream team"}', '{"de": "10 Quests gemeinsam gemacht.", "en": "Did 10 quests together."}');

-- In-app inbox. Push messages are sent from here by the push-dispatch function.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in (
    'friend_request', 'friend_accepted', 'flame', 'comment', 'duel_challenge', 'duel_accepted',
    'nudge', 'tagged', 'coop_bonus', 'referral_joined', 'referral_reward', 'achievement',
    'challenge_reached', 'broadcast')),
  actor_id uuid references public.profiles (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  push_sent_at timestamptz
);
create index notifications_user_created on public.notifications (user_id, created_at desc);
create index notifications_push_queue on public.notifications (created_at) where push_sent_at is null;

create table public.push_tokens (
  token text primary key check (char_length(token) <= 300),
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text check (platform in ('ios', 'android')),
  language text not null default 'de',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index push_tokens_user on public.push_tokens (user_id);

create table public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  title jsonb not null,
  body jsonb not null default '{}'::jsonb,
  url text,
  city_id text references public.cities (id),
  recipients integer not null default 0,
  sent_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 8. Invite codes for every user
-- ---------------------------------------------------------------------

create function private.new_invite_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c text;
begin
  loop
    -- 7 characters without 0/O and 1/I, which people mix up.
    c := upper(translate(substr(md5(random()::text || clock_timestamp()::text), 1, 7), '01', 'xz'));
    exit when not exists (select 1 from public.profiles where invite_code = c);
  end loop;
  return c;
end;
$$;

create function private.set_invite_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.invite_code is null then
    new.invite_code := private.new_invite_code();
  end if;
  return new;
end;
$$;

create trigger profiles_invite_code
  before insert on public.profiles
  for each row execute function private.set_invite_code();

update public.profiles set invite_code = private.new_invite_code() where invite_code is null;

-- ---------------------------------------------------------------------
-- 9. Notifications helper + triggers
-- ---------------------------------------------------------------------

create function private.notify(p_user uuid, p_type text, p_actor uuid, p_data jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user is null or p_user = p_actor then
    return;
  end if;
  if p_actor is not null and private.is_blocked(p_user, p_actor) then
    return;
  end if;
  insert into public.notifications (user_id, type, actor_id, data)
  values (p_user, p_type, p_actor, coalesce(p_data, '{}'::jsonb));
end;
$$;

create function private.on_friendship_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    perform private.notify(new.addressee_id, 'friend_request', new.requester_id,
                           jsonb_build_object('friendship_id', new.id));
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'accepted' then
    perform private.notify(new.requester_id, 'friend_accepted', new.addressee_id, '{}'::jsonb);
  end if;
  return new;
end;
$$;

create trigger friendships_notify
  after insert or update on public.friendships
  for each row execute function private.on_friendship_change();

create function private.on_reaction_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  select user_id into owner from public.quest_completions where id = new.completion_id;
  -- No second notification when someone removes and adds the flame again.
  if not exists (select 1 from public.notifications n
                 where n.user_id = owner and n.type = 'flame' and n.actor_id = new.user_id
                   and n.data ->> 'completion_id' = new.completion_id::text) then
    perform private.notify(owner, 'flame', new.user_id,
                           jsonb_build_object('completion_id', new.completion_id));
  end if;
  return new;
end;
$$;

create trigger reactions_notify
  after insert on public.reactions
  for each row execute function private.on_reaction_insert();

create function private.on_comment_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify(
    (select user_id from public.quest_completions where id = new.completion_id),
    'comment', new.user_id,
    jsonb_build_object('completion_id', new.completion_id, 'comment_id', new.id,
                       'preview', left(new.body, 80)));
  return new;
end;
$$;

create trigger comments_notify
  after insert on public.comments
  for each row execute function private.on_comment_insert();

create function private.on_duel_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.notify(new.opponent_id, 'duel_challenge', new.challenger_id,
                           jsonb_build_object('duel_id', new.id));
  elsif old.status = 'pending' and new.status = 'accepted' then
    perform private.notify(new.challenger_id, 'duel_accepted', new.opponent_id,
                           jsonb_build_object('duel_id', new.id));
  end if;
  return new;
end;
$$;

create trigger duels_notify
  after insert or update on public.duels
  for each row execute function private.on_duel_change();

-- ---------------------------------------------------------------------
-- 10. Quest picking with planning, seasons, weights and boosts
-- ---------------------------------------------------------------------

create or replace function private.main_tiers(p_courage smallint)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select array_agg(x) from jsonb_array_elements_text(
       private.cfg('quests.courage_tiers') -> coalesce(p_courage, 1)::text) as x),
    case p_courage
      when 1 then array['explore']
      when 2 then array['explore', 'social_light']
      else array['social_light', 'brave']
    end)
$$;

-- Weighted random pick (weight 20 is twice as likely as weight 10).
create or replace function private.pick_quest(p_user uuid, p_city text, p_tiers text[], p_exclude uuid[])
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
    and (q.starts_on is null or q.starts_on <= private.today())
    and (q.ends_on is null or q.ends_on >= private.today())
    and not (q.id = any (coalesce(p_exclude, '{}')))
  order by
    exists (
      select 1 from public.quest_completions c
      where c.user_id = p_user and c.quest_id = q.id
        and c.quest_date > private.today() - private.cfg_int('quests.repeat_cooldown_days', 30)
    ),
    -ln(greatest(random(), 1e-9)) / q.weight
  limit 1
$$;

-- A planned quest for this date/slot/city (city-specific beats "all cities").
create function private.scheduled_quest(p_date date, p_slot text, p_city text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.quest_id
  from public.quest_schedule s
  join public.quests q on q.id = s.quest_id
  where s.quest_date = p_date and s.slot = p_slot
    and (s.city_id is null or s.city_id = p_city)
    and q.active and (q.city_id is null or q.city_id = p_city)
  order by s.city_id is null
  limit 1
$$;

create function private.boost_multiplier(p_tier text, p_city text)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(max(b.multiplier), 1)
  from public.xp_boosts b
  where b.active and now() >= b.starts_at and now() < b.ends_at
    and (b.tier is null or b.tier = p_tier)
    and (b.city_id is null or b.city_id = p_city)
$$;

create function private.active_boost_json(p_city text, p_lang text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('id', b.id, 'name', private.tr(b.name, p_lang),
                            'multiplier', b.multiplier, 'tier', b.tier, 'ends_at', b.ends_at)
  from public.xp_boosts b
  where b.active and now() >= b.starts_at and now() < b.ends_at
    and (b.city_id is null or b.city_id = p_city)
  order by b.multiplier desc, b.ends_at
  limit 1
$$;

-- Extra info for a quest card: planned for everybody? How many did it today?
create function private.quest_extras(p_quest_id uuid, p_date date, p_slot text, p_city text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'featured', private.scheduled_quest(p_date, p_slot, p_city) is not distinct from p_quest_id,
    'done_count', (
      select count(*) from public.quest_completions c
      where c.quest_id = p_quest_id
        and case when p_slot = 'boss' then c.week_start = p_date else c.quest_date = p_date end
    ),
    'boost_multiplier', private.boost_multiplier(q.tier, p_city),
    'boosted_xp', round(q.xp * private.boost_multiplier(q.tier, p_city))::integer
  )
  from public.quests q where q.id = p_quest_id
$$;

create or replace function public.get_today(p_lang text default 'de')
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
  rerolls_left integer := 0;
begin
  select * into prof from public.profiles where id = uid;
  if prof.onboarding_completed_at is null then
    raise exception 'ONBOARDING_INCOMPLETE';
  end if;

  select * into da from public.daily_assignments where user_id = uid and quest_date = d;
  if not found then
    main_id := coalesce(
      private.scheduled_quest(d, 'main', prof.city_id),
      private.pick_quest(uid, prof.city_id, private.main_tiers(prof.courage_level), null));
    easy_id := private.scheduled_quest(d, 'easy', prof.city_id);
    if easy_id is null or easy_id = main_id then
      easy_id := private.pick_quest(uid, prof.city_id, array['easy'], array[main_id]);
    end if;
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
    boss_id := coalesce(private.scheduled_quest(ws, 'boss', prof.city_id),
                        private.pick_quest(uid, prof.city_id, array['boss'], null));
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

  if private.feature('quest_reroll') and done_daily.id is null then
    rerolls_left := greatest(0, private.cfg_int('quests.rerolls_per_day', 1) - da.rerolls);
  end if;

  return jsonb_build_object(
    'date', d,
    'main', private.quest_json(da.main_quest_id, p_lang)
            || private.quest_extras(da.main_quest_id, d, 'main', prof.city_id),
    'easy', private.quest_json(da.easy_quest_id, p_lang)
            || private.quest_extras(da.easy_quest_id, d, 'easy', prof.city_id),
    'boss', case when wa.boss_quest_id is null then null
                 else private.quest_json(wa.boss_quest_id, p_lang)
                      || private.quest_extras(wa.boss_quest_id, ws, 'boss', prof.city_id) end,
    'completed_slot', done_daily.slot,
    'boss_completed', done_boss.id is not null,
    'rerolls_left', rerolls_left,
    'boost', private.active_boost_json(prof.city_id, p_lang)
  );
end;
$$;

-- Swap today's main quest (limited per day, see app_config).
create function public.reroll_quest(p_lang text default 'de')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  d date := private.today();
  prof public.profiles;
  da public.daily_assignments;
  new_id uuid;
begin
  perform private.require_feature('quest_reroll');
  perform public.get_today(p_lang); -- makes sure today's assignment exists
  select * into prof from public.profiles where id = uid;
  select * into da from public.daily_assignments where user_id = uid and quest_date = d for update;

  if exists (select 1 from public.quest_completions
             where user_id = uid and quest_date = d and slot in ('main', 'easy')) then
    raise exception 'ALREADY_COMPLETED';
  end if;
  if da.rerolls >= private.cfg_int('quests.rerolls_per_day', 1) then
    raise exception 'NO_REROLLS_LEFT';
  end if;

  new_id := private.pick_quest(uid, prof.city_id, private.main_tiers(prof.courage_level),
                               array[da.main_quest_id, da.easy_quest_id]);
  if new_id is null then
    raise exception 'NO_QUESTS_AVAILABLE';
  end if;

  update public.daily_assignments set main_quest_id = new_id, rerolls = rerolls + 1
  where user_id = uid and quest_date = d;
  return public.get_today(p_lang);
end;
$$;

-- ---------------------------------------------------------------------
-- 11. Streaks with freezes
-- ---------------------------------------------------------------------

-- A streak survives as many missed days as the user has freezes.
create function private.effective_streak(p_current integer, p_last date, p_freezes integer)
returns integer
language sql
stable
set search_path = ''
as $$
  select case when p_last >= private.today() - 1 - greatest(coalesce(p_freezes, 0), 0)
              then p_current else 0 end
$$;

create function private.add_freezes(p_user uuid, p_count integer)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles
  set streak_freezes = least(private.cfg_int('streak.max_freezes', 3),
                             greatest(0, streak_freezes + coalesce(p_count, 0)))
  where id = p_user
$$;

create function private.add_xp(p_user uuid, p_amount integer, p_source text,
                               p_completion uuid default null, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(p_amount, 0) = 0 then
    return;
  end if;
  insert into public.xp_events (user_id, amount, source, completion_id, note)
  values (p_user, p_amount, p_source, p_completion, p_note);
  update public.profiles set xp_total = greatest(0, xp_total + p_amount) where id = p_user;
end;
$$;

-- ---------------------------------------------------------------------
-- 12. Achievements
-- ---------------------------------------------------------------------

create function private.achievement_metric(p_user uuid, p_kind text, p_tier text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case p_kind
    when 'quests' then (select count(*) from public.quest_completions where user_id = p_user)
    when 'streak' then (select longest_streak from public.profiles where id = p_user)
    when 'districts' then (select count(distinct district_id) from public.completion_places
                           where user_id = p_user and district_id is not null)
    when 'level' then (select public.level_for_xp(xp_total) from public.profiles where id = p_user)
    when 'xp' then (select xp_total from public.profiles where id = p_user)
    when 'invites' then (select count(*) from public.referrals
                         where inviter_id = p_user and rewarded_at is not null)
    when 'tier' then (select count(*) from public.quest_completions c
                      join public.quests q on q.id = c.quest_id
                      where c.user_id = p_user and q.tier = p_tier)
    when 'friends' then (select count(*) from public.friendships
                         where status = 'accepted' and p_user in (requester_id, addressee_id))
    when 'coop' then (select count(*) from public.coop_bonuses where p_user in (user_a, user_b))
    else 0
  end::integer
$$;

-- Unlocks everything the user has reached. Returns the new badges.
create function private.check_achievements(p_user uuid, p_lang text default 'de')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.achievements;
  result jsonb := '[]'::jsonb;
  inserted integer;
begin
  if not private.flag_on('achievements', p_user, null, null, null) then
    return result;
  end if;
  for a in
    select * from public.achievements ach
    where ach.active
      and not exists (select 1 from public.user_achievements ua
                      where ua.user_id = p_user and ua.achievement_id = ach.id)
    order by ach.sort_order
  loop
    if private.achievement_metric(p_user, a.kind, a.tier) >= a.threshold then
      insert into public.user_achievements (user_id, achievement_id) values (p_user, a.id)
      on conflict do nothing;
      get diagnostics inserted = row_count;
      continue when inserted = 0;
      perform private.add_xp(p_user, a.reward_xp, 'achievement', null, a.id);
      result := result || jsonb_build_array(jsonb_build_object(
        'id', a.id, 'icon', a.icon, 'title', private.tr(a.title, p_lang),
        'description', private.tr(a.description, p_lang), 'reward_xp', a.reward_xp));
      -- The user sees their own new badges on the success screen; others get a notification.
      if p_user is distinct from auth.uid() then
        perform private.notify(p_user, 'achievement', null,
                               jsonb_build_object('achievement_id', a.id, 'title', a.title));
      end if;
    end if;
  end loop;
  return result;
end;
$$;

-- All badges with progress (profile screen).
create function public.get_achievements(p_lang text default 'de', p_user_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  target uuid := coalesce(p_user_id, uid);
begin
  if target <> uid and not private.are_friends(uid, target) then
    raise exception 'USER_NOT_FOUND';
  end if;
  if target = uid then
    perform private.check_achievements(uid, p_lang);
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', a.id, 'icon', a.icon, 'kind', a.kind,
      'title', private.tr(a.title, p_lang), 'description', private.tr(a.description, p_lang),
      'threshold', a.threshold, 'reward_xp', a.reward_xp,
      'progress', least(private.achievement_metric(target, a.kind, a.tier), a.threshold),
      'unlocked_at', ua.unlocked_at
    ) order by ua.unlocked_at is null, a.sort_order)
    from public.achievements a
    left join public.user_achievements ua on ua.achievement_id = a.id and ua.user_id = target
    where a.active or ua.unlocked_at is not null
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------
-- 13. Completing a quest (new version: boosts, freezes, milestones,
--     invites, co-op tags, achievements)
-- ---------------------------------------------------------------------

drop function public.complete_quest(uuid, text, text, double precision, double precision,
                                     double precision, text);

create function public.complete_quest(
  p_quest_id uuid,
  p_photo_back_path text,
  p_photo_front_path text,
  p_latitude double precision default null,
  p_longitude double precision default null,
  p_accuracy_m double precision default null,
  p_district_id text default null,
  p_tagged_user_ids uuid[] default null,
  p_lang text default 'de'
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
  new_completion_id uuid;
  place_lat double precision;
  place_lng double precision;
  place_district text;
  old_level integer;
  prev_streak integer;
  prev_longest integer;
  new_streak integer;
  path_pattern text := '^' || uid::text || '/[A-Za-z0-9_-]+\.jpg$';
  mult numeric;
  quest_xp integer;
  freeze_used integer := 0;
  ms jsonb;
  milestone jsonb := null;
  milestone_xp integer := 0;
  ref public.referrals;
  referral_xp integer := 0;
  inviter_xp integer;
  tags uuid[];
  tagged uuid;
  coop_each integer;
  coop_xp integer := 0;
  coop_partners jsonb := '[]'::jsonb;
  new_badges jsonb := '[]'::jsonb;
  xp_before integer;
begin
  -- Lock the profile row so two quick taps can't count twice.
  select * into prof from public.profiles where id = uid for update;
  xp_before := prof.xp_total;

  select * into q from public.quests where id = p_quest_id;
  if not found then
    raise exception 'QUEST_NOT_FOUND';
  end if;
  select * into tier from public.quest_tiers where id = q.tier;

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

  if p_photo_back_path !~ path_pattern or p_photo_front_path !~ path_pattern
     or p_photo_back_path = p_photo_front_path then
    raise exception 'INVALID_PHOTO_PATH';
  end if;
  if (select count(*) from storage.objects
      where bucket_id = 'proofs' and name in (p_photo_back_path, p_photo_front_path)) <> 2 then
    raise exception 'PHOTO_NOT_UPLOADED';
  end if;

  -- Tagged friends (co-op): only friends, limited number.
  tags := array(select distinct t from unnest(coalesce(p_tagged_user_ids, '{}'::uuid[])) as t);
  if cardinality(tags) > 0 then
    perform private.require_feature('coop_tags');
    if cardinality(tags) > private.cfg_int('coop.max_tags', 3) then
      raise exception 'TOO_MANY_TAGS';
    end if;
    if exists (select 1 from unnest(tags) as t(id)
               where t.id = uid or not private.are_friends(uid, t.id)) then
      raise exception 'NOT_FRIENDS';
    end if;
  end if;

  if q.latitude is not null then
    if p_latitude is null or p_longitude is null then
      raise exception 'LOCATION_REQUIRED';
    end if;
    tolerance := least(greatest(coalesce(p_accuracy_m, 0), 0),
                       private.cfg_int('location.max_accuracy_bonus_m', 50));
    if private.distance_m(p_latitude, p_longitude, q.latitude, q.longitude) > q.radius_m + tolerance then
      raise exception 'OUT_OF_RANGE';
    end if;
    verified := true;
  end if;

  mult := private.boost_multiplier(q.tier, prof.city_id);
  quest_xp := round(q.xp * mult)::integer;

  insert into public.quest_completions
    (user_id, quest_id, slot, quest_date, week_start, photo_back_path, photo_front_path,
     location_verified, xp_awarded)
  values
    (uid, q.id, v_slot, d, ws, p_photo_back_path, p_photo_front_path, verified, quest_xp)
  returning id into new_completion_id;

  if q.latitude is not null then
    place_lat := q.latitude;
    place_lng := q.longitude;
  elsif p_latitude is not null and p_longitude is not null then
    place_lat := round(p_latitude::numeric, 3)::double precision;
    place_lng := round(p_longitude::numeric, 3)::double precision;
  end if;
  place_district := coalesce(q.district_id, (select id from public.districts where id = p_district_id));
  if place_lat is not null then
    insert into public.completion_places (completion_id, user_id, latitude, longitude, district_id)
    values (new_completion_id, uid, place_lat, place_lng, place_district);
  end if;

  insert into public.xp_events (user_id, amount, source, completion_id)
  values (uid, quest_xp, 'quest', new_completion_id);

  -- Streak: same day = unchanged, yesterday = +1, missed days covered by
  -- freezes = +1 (freezes are used up), otherwise start at 1.
  prev_streak := prof.current_streak;
  prev_longest := prof.longest_streak;
  if prof.last_completed_on = d then
    new_streak := prof.current_streak;
  elsif prof.last_completed_on = d - 1 then
    new_streak := prof.current_streak + 1;
  elsif prof.last_completed_on is not null and prof.current_streak > 0
        and (d - prof.last_completed_on - 1) <= prof.streak_freezes then
    freeze_used := d - prof.last_completed_on - 1;
    new_streak := prof.current_streak + 1;
  else
    new_streak := 1;
  end if;
  old_level := public.level_for_xp(prof.xp_total);

  update public.profiles set
    xp_total = xp_total + quest_xp,
    current_streak = new_streak,
    longest_streak = greatest(longest_streak, new_streak),
    last_completed_on = d,
    streak_freezes = streak_freezes - freeze_used,
    stat_courage = stat_courage + tier.stat_courage,
    stat_curiosity = stat_curiosity + tier.stat_curiosity,
    stat_social = stat_social + tier.stat_social,
    stat_explorer = stat_explorer + tier.stat_explorer
  where id = uid;

  -- Streak milestone (only for a new personal record, so it can't be farmed).
  if new_streak > prev_streak and new_streak > prev_longest then
    ms := private.cfg('streak.milestones', '{}'::jsonb) -> new_streak::text;
    if ms is not null then
      milestone_xp := coalesce((ms ->> 'xp')::integer, 0);
      perform private.add_xp(uid, milestone_xp, 'milestone', new_completion_id, 'streak ' || new_streak);
      perform private.add_freezes(uid, coalesce((ms ->> 'freezes')::integer, 0));
      milestone := jsonb_build_object('days', new_streak, 'xp', milestone_xp,
                                      'freezes', coalesce((ms ->> 'freezes')::integer, 0));
    end if;
  end if;

  -- Invite reward: on the invited person's first quest, both get XP.
  select * into ref from public.referrals where invitee_id = uid and rewarded_at is null for update;
  if found then
    update public.referrals set rewarded_at = now() where invitee_id = uid;
    referral_xp := private.cfg_int('referral.invitee_xp', 50);
    perform private.add_xp(uid, referral_xp, 'referral', new_completion_id, 'invited');
    if (select count(*) from public.referrals r
        where r.inviter_id = ref.inviter_id and r.rewarded_at >= date_trunc('month', now()))
       <= private.cfg_int('referral.max_rewarded_per_month', 20) then
      inviter_xp := private.cfg_int('referral.inviter_xp', 50);
      perform private.add_xp(ref.inviter_id, inviter_xp, 'referral', null, 'invite');
      perform private.add_freezes(ref.inviter_id, private.cfg_int('referral.inviter_freezes', 1));
      perform private.notify(ref.inviter_id, 'referral_reward', uid,
                             jsonb_build_object('xp', inviter_xp));
      perform private.check_achievements(ref.inviter_id, 'de');
    end if;
  end if;

  -- Co-op: tag friends. If a friend tagged you today too, both get a bonus.
  if cardinality(tags) > 0 then
    coop_each := private.cfg_int('coop.bonus_xp', 15);
    foreach tagged in array tags loop
      insert into public.completion_tags (completion_id, tagged_user_id)
      values (new_completion_id, tagged) on conflict do nothing;

      if exists (
        select 1 from public.completion_tags t
        join public.quest_completions c on c.id = t.completion_id
        where c.user_id = tagged and c.quest_date = d and t.tagged_user_id = uid
      ) then
        insert into public.coop_bonuses (quest_date, user_a, user_b)
        values (d, least(uid, tagged), greatest(uid, tagged))
        on conflict do nothing;
        if found then
          perform private.add_xp(uid, coop_each, 'coop', new_completion_id);
          perform private.add_xp(tagged, coop_each, 'coop', null);
          coop_xp := coop_xp + coop_each;
          coop_partners := coop_partners || jsonb_build_array(
            (select jsonb_build_object('id', p.id, 'display_name', p.display_name)
             from public.profiles p where p.id = tagged));
          perform private.notify(tagged, 'coop_bonus', uid, jsonb_build_object('xp', coop_each));
          perform private.check_achievements(tagged, 'de');
        end if;
      else
        perform private.notify(tagged, 'tagged', uid,
                               jsonb_build_object('completion_id', new_completion_id,
                                                  'quest_title', private.quest_json(q.id, 'de') ->> 'title'));
      end if;
    end loop;
  end if;

  new_badges := private.check_achievements(uid, p_lang);

  select * into prof from public.profiles where id = uid;

  return jsonb_build_object(
    'completion_id', new_completion_id,
    'slot', v_slot,
    'quest_title', private.quest_json(q.id, p_lang) ->> 'title',
    'tier', q.tier,
    'xp_awarded', quest_xp,
    'base_xp', q.xp,
    'boost_multiplier', mult,
    'bonus_xp', prof.xp_total - xp_before - quest_xp,
    'coop_xp', coop_xp,
    'coop_partners', coop_partners,
    'referral_xp', referral_xp,
    'milestone', milestone,
    'freeze_used', freeze_used,
    'streak_freezes', prof.streak_freezes,
    'achievements', new_badges,
    'xp_total', prof.xp_total,
    'level', public.level_for_xp(prof.xp_total),
    'level_up', public.level_for_xp(prof.xp_total) > old_level,
    'streak', prof.current_streak,
    'location_verified', verified,
    'invite_code', prof.invite_code,
    'stat_gains', jsonb_build_object(
      'courage', tier.stat_courage,
      'curiosity', tier.stat_curiosity,
      'social', tier.stat_social,
      'explorer', tier.stat_explorer
    )
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 14. Progress (now with freezes, next milestone, invite code, inbox)
-- ---------------------------------------------------------------------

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

-- ---------------------------------------------------------------------
-- 15. Invites
-- ---------------------------------------------------------------------

-- Enter a friend's code (or username). You become friends right away; both
-- get XP when the new user finishes the first quest.
create function public.redeem_invite(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  me public.profiles;
  inviter public.profiles;
  code text := btrim(coalesce(p_code, ''));
begin
  perform private.require_feature('invites');
  select * into me from public.profiles where id = uid;

  select * into inviter from public.profiles
  where (invite_code = upper(code) or username = lower(code))
    and onboarding_completed_at is not null
  limit 1;
  if not found or inviter.id = uid or private.is_blocked(uid, inviter.id) then
    raise exception 'INVALID_INVITE_CODE';
  end if;
  if exists (select 1 from public.referrals where invitee_id = uid) then
    raise exception 'INVITE_ALREADY_USED';
  end if;
  if me.created_at < now() - make_interval(days => private.cfg_int('referral.redeem_window_days', 14))
     or exists (select 1 from public.quest_completions where user_id = uid) then
    raise exception 'INVITE_TOO_LATE';
  end if;

  insert into public.referrals (invitee_id, inviter_id) values (uid, inviter.id);

  -- Become friends (or accept an open request).
  delete from public.friendships
  where least(requester_id, addressee_id) = least(uid, inviter.id)
    and greatest(requester_id, addressee_id) = greatest(uid, inviter.id)
    and status = 'pending';
  insert into public.friendships (requester_id, addressee_id, status, responded_at)
  values (inviter.id, uid, 'accepted', now())
  on conflict do nothing;

  perform private.notify(inviter.id, 'referral_joined', uid, '{}'::jsonb);

  return jsonb_build_object(
    'inviter_id', inviter.id,
    'display_name', inviter.display_name,
    'username', inviter.username,
    'reward_xp', private.cfg_int('referral.invitee_xp', 50)
  );
end;
$$;

create function public.get_invite_info()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'code', p.invite_code,
    'username', p.username,
    'link', (private.cfg('share.invite_base_url', '""'::jsonb) #>> '{}') || p.invite_code,
    'invited', (select count(*) from public.referrals r where r.inviter_id = p.id),
    'rewarded', (select count(*) from public.referrals r
                 where r.inviter_id = p.id and r.rewarded_at is not null),
    'inviter_xp', private.cfg_int('referral.inviter_xp', 50),
    'invitee_xp', private.cfg_int('referral.invitee_xp', 50),
    'inviter_freezes', private.cfg_int('referral.inviter_freezes', 1),
    'can_redeem', not exists (select 1 from public.referrals r where r.invitee_id = p.id)
                  and not exists (select 1 from public.quest_completions c where c.user_id = p.id)
                  and p.created_at >= now() - make_interval(
                        days => private.cfg_int('referral.redeem_window_days', 14))
  )
  from public.profiles p
  where p.id = auth.uid()
$$;

-- ---------------------------------------------------------------------
-- 16. Friends: list (with nudge info), nudges, suggestions, profiles,
--     leaderboard, feed with tags
-- ---------------------------------------------------------------------

drop function public.get_friends();

create function public.get_friends()
returns table (
  friendship_id uuid,
  user_id uuid,
  username text,
  display_name text,
  avatar_path text,
  status text,
  current_streak integer,
  level integer,
  completed_today boolean,
  nudged_today boolean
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
              then private.effective_streak(p.current_streak, p.last_completed_on, p.streak_freezes)
              else 0 end,
         case when f.status = 'accepted' then public.level_for_xp(p.xp_total) else 0 end,
         f.status = 'accepted' and p.last_completed_on = private.today(),
         exists (select 1 from public.nudges n
                 where n.sender_id = auth.uid() and n.receiver_id = p.id
                   and n.quest_date = private.today())
  from public.friendships f
  join public.profiles p
    on p.id = case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
  where auth.uid() in (f.requester_id, f.addressee_id)
  order by (f.status = 'pending' and f.addressee_id = auth.uid()) desc, p.display_name
$$;

create function public.nudge_friend(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  d date := private.today();
begin
  perform private.require_feature('nudges');
  if not private.are_friends(uid, p_user_id) then
    raise exception 'NOT_FRIENDS';
  end if;
  if exists (select 1 from public.profiles where id = p_user_id and last_completed_on = d) then
    raise exception 'ALREADY_COMPLETED';
  end if;
  if exists (select 1 from public.nudges
             where sender_id = uid and receiver_id = p_user_id and quest_date = d) then
    raise exception 'ALREADY_NUDGED';
  end if;
  if (select count(*) from public.nudges where sender_id = uid and quest_date = d)
     >= private.cfg_int('nudge.per_day', 5) then
    raise exception 'NUDGE_LIMIT';
  end if;
  insert into public.nudges (sender_id, receiver_id, quest_date) values (uid, p_user_id, d);
  perform private.notify(p_user_id, 'nudge', uid, '{}'::jsonb);
end;
$$;

-- Friends of friends, most mutual friends first.
create function public.get_friend_suggestions()
returns table (id uuid, username text, display_name text, mutual_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  with mine as (
    select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end as fid
    from public.friendships f
    where f.status = 'accepted' and auth.uid() in (f.requester_id, f.addressee_id)
  ),
  fof as (
    select case when f.requester_id = m.fid then f.addressee_id else f.requester_id end as cid
    from public.friendships f
    join mine m on m.fid in (f.requester_id, f.addressee_id)
    where f.status = 'accepted'
  )
  select p.id, p.username, p.display_name, count(*)::integer
  from fof
  join public.profiles p on p.id = fof.cid
  where fof.cid <> auth.uid()
    and p.onboarding_completed_at is not null
    and not exists (
      select 1 from public.friendships f2
      where least(f2.requester_id, f2.addressee_id) = least(auth.uid(), fof.cid)
        and greatest(f2.requester_id, f2.addressee_id) = greatest(auth.uid(), fof.cid))
    and not private.is_blocked(auth.uid(), fof.cid)
    and not private.is_banned(fof.cid)
  group by p.id, p.username, p.display_name
  order by count(*) desc, p.username
  limit 15
$$;

-- A friend's profile. Strangers only see the name.
create function public.get_profile(p_user_id uuid, p_lang text default 'de')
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
          and (c.moderation_status = 'visible' or p.id = uid)
          and c.moderation_status <> 'removed'
        order by c.created_at desc
        limit 12
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

-- Ranking among me and my friends. scope: 'week', 'month' or 'all'.
create function public.get_leaderboard(p_scope text default 'week')
returns table (rank integer, user_id uuid, username text, display_name text, avatar_path text,
               xp integer, current_streak integer, is_me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with people as (
    select auth.uid() as id
    union
    select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
    from public.friendships f
    where f.status = 'accepted' and auth.uid() in (f.requester_id, f.addressee_id)
  ),
  scored as (
    select p.id, p.username, p.display_name, p.avatar_path,
      case p_scope
        when 'all' then p.xp_total
        when 'month' then (
          select coalesce(sum(e.amount), 0)::integer from public.xp_events e
          where e.user_id = p.id
            and (e.created_at at time zone 'Europe/Vienna')::date
                >= date_trunc('month', private.today())::date)
        else private.week_xp(p.id, private.week_start(private.today()))
      end as xp,
      private.effective_streak(p.current_streak, p.last_completed_on, p.streak_freezes) as streak
    from people x join public.profiles p on p.id = x.id
    where x.id is not null and not private.is_banned(p.id)
  )
  select (rank() over (order by s.xp desc))::integer, s.id, s.username, s.display_name,
         s.avatar_path, s.xp, s.streak, s.id = auth.uid()
  from scored s
  order by s.xp desc, s.display_name
  limit 50
$$;

drop function public.get_feed(text, timestamptz, integer);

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
    and c.moderation_status <> 'removed'
    and not private.is_banned(c.user_id)
    and (p_before is null or c.created_at < p_before)
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;

-- ---------------------------------------------------------------------
-- 17. Community challenges
-- ---------------------------------------------------------------------

create function private.challenge_progress(p_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.community_challenges ch
  join public.quest_completions c
    on c.created_at >= ch.starts_at and c.created_at < ch.ends_at
   and c.moderation_status <> 'removed'
  join public.profiles p on p.id = c.user_id
  where ch.id = p_id and (ch.city_id is null or p.city_id = ch.city_id)
$$;

create function public.get_challenges(p_lang text default 'de')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  my_city text;
begin
  if not private.feature('community_challenges') then
    return '[]'::jsonb;
  end if;
  select city_id into my_city from public.profiles where id = uid;
  return coalesce((
    select jsonb_agg(x order by x.ended, x.ends_at) from (
      select ch.id, private.tr(ch.title, p_lang) as title,
             private.tr(ch.description, p_lang) as description,
             ch.city_id, ch.target, ch.reward_xp, ch.starts_at, ch.ends_at,
             now() >= ch.ends_at as ended,
             private.challenge_progress(ch.id) as progress,
             (select count(*) from public.quest_completions c
              where c.user_id = uid and c.created_at >= ch.starts_at and c.created_at < ch.ends_at
                and c.moderation_status <> 'removed') as my_count,
             exists (select 1 from public.challenge_claims cl
                     where cl.challenge_id = ch.id and cl.user_id = uid) as claimed
      from public.community_challenges ch
      where ch.active and ch.starts_at <= now() and now() < ch.ends_at + interval '3 days'
        and (ch.city_id is null or ch.city_id = my_city)
    ) x
  ), '[]'::jsonb);
end;
$$;

create function public.claim_challenge_reward(p_challenge_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  ch public.community_challenges;
  my_city text;
begin
  perform private.require_feature('community_challenges');
  select city_id into my_city from public.profiles where id = uid;
  select * into ch from public.community_challenges
  where id = p_challenge_id and active and (city_id is null or city_id = my_city);
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if private.challenge_progress(ch.id) < ch.target then
    raise exception 'CHALLENGE_NOT_REACHED';
  end if;
  if not exists (select 1 from public.quest_completions c
                 where c.user_id = uid and c.created_at >= ch.starts_at and c.created_at < ch.ends_at) then
    raise exception 'CHALLENGE_NOT_JOINED';
  end if;
  insert into public.challenge_claims (challenge_id, user_id) values (ch.id, uid)
  on conflict do nothing;
  if not found then
    raise exception 'ALREADY_CLAIMED';
  end if;
  perform private.add_xp(uid, ch.reward_xp, 'challenge', null, ch.id::text);
  return ch.reward_xp;
end;
$$;

-- ---------------------------------------------------------------------
-- 18. Notifications inbox + push registration
-- ---------------------------------------------------------------------

create function public.get_notifications(p_lang text default 'de', p_before timestamptz default null,
                                         p_limit integer default 30)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
    select n.id, n.type, n.created_at, n.read_at is not null as read,
           n.data
             || case when n.data ? 'title' and jsonb_typeof(n.data -> 'title') = 'object'
                     then jsonb_build_object('title', private.tr(n.data -> 'title', p_lang)) else '{}'::jsonb end
             || case when n.data ? 'body' and jsonb_typeof(n.data -> 'body') = 'object'
                     then jsonb_build_object('body', private.tr(n.data -> 'body', p_lang)) else '{}'::jsonb end
             as data,
           case when a.id is null then null else jsonb_build_object(
             'id', a.id, 'display_name', a.display_name, 'username', a.username,
             'avatar_path', a.avatar_path) end as actor
    from public.notifications n
    left join public.profiles a on a.id = n.actor_id
    where n.user_id = auth.uid()
      and (n.actor_id is null or not private.is_blocked(auth.uid(), n.actor_id))
      and (p_before is null or n.created_at < p_before)
    order by n.created_at desc
    limit least(greatest(coalesce(p_limit, 30), 1), 100)
  ) x
$$;

create function public.mark_notifications_read(p_ids uuid[] default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and (p_ids is null or id = any (p_ids))
$$;

create function public.register_push_token(p_token text, p_platform text, p_language text default 'de')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
begin
  if p_token is null or p_token !~ '^(Expo|Exponent)PushToken\[.+\]$' then
    raise exception 'INVALID_TOKEN';
  end if;
  insert into public.push_tokens (token, user_id, platform, language, updated_at)
  values (p_token, uid, p_platform, coalesce(p_language, 'de'), now())
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform,
        language = excluded.language, updated_at = now();
end;
$$;

create function public.unregister_push_token(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$ delete from public.push_tokens where token = p_token and user_id = auth.uid() $$;

-- Categories the user can switch off: social, friends, duels, nudges, news.
create function public.set_notification_prefs(p_prefs jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  clean jsonb;
begin
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into clean
  from jsonb_each(coalesce(p_prefs, '{}'::jsonb)) as e(k, v)
  where k in ('social', 'friends', 'duels', 'nudges', 'news') and jsonb_typeof(v) = 'boolean';
  update public.profiles set notification_prefs = notification_prefs || clean where id = uid;
  return (select notification_prefs from public.profiles where id = uid);
end;
$$;

create function public.get_notification_prefs()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('social', true, 'friends', true, 'duels', true, 'nudges', true, 'news', true)
         || p.notification_prefs
  from public.profiles p where p.id = auth.uid()
$$;

-- Used only by the push-dispatch Edge Function (service role).
-- Takes up to p_limit unsent notifications and marks them as sent.
create function public.claim_push_batch(p_limit integer default 500)
returns table (
  notification_id uuid, user_id uuid, type text, data jsonb,
  actor_name text, tokens text[], language text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with picked as (
    select n.id from public.notifications n
    where n.push_sent_at is null and n.created_at > now() - interval '6 hours'
    order by n.created_at
    limit least(greatest(coalesce(p_limit, 500), 1), 1000)
    for update skip locked
  ),
  marked as (
    update public.notifications n set push_sent_at = now()
    from picked where n.id = picked.id
    returning n.id, n.user_id, n.type, n.data, n.actor_id
  )
  select m.id, m.user_id, m.type, m.data, a.display_name,
         array(select t.token from public.push_tokens t where t.user_id = m.user_id),
         coalesce((select t.language from public.push_tokens t where t.user_id = m.user_id
                   order by t.updated_at desc limit 1), p.language)
  from marked m
  join public.profiles p on p.id = m.user_id
  left join public.profiles a on a.id = m.actor_id
  where exists (select 1 from public.push_tokens t where t.user_id = m.user_id)
    and private.flag_on('push_notifications', m.user_id, p.city_id, null, null)
    and coalesce((p.notification_prefs ->> (case
          when m.type in ('flame', 'comment', 'tagged', 'coop_bonus') then 'social'
          when m.type in ('friend_request', 'friend_accepted', 'referral_joined', 'referral_reward') then 'friends'
          when m.type in ('duel_challenge', 'duel_accepted') then 'duels'
          when m.type = 'nudge' then 'nudges'
          else 'news' end))::boolean, true);
end;
$$;

create function public.remove_push_tokens(p_tokens text[])
returns void
language sql
security definer
set search_path = ''
as $$ delete from public.push_tokens where token = any (p_tokens) $$;

-- ---------------------------------------------------------------------
-- 19. App start: one call that returns config, flags, banners, texts
--     and update/maintenance status. Works before login too.
-- ---------------------------------------------------------------------

create function public.get_app_bootstrap(p_platform text default null, p_app_version text default null,
                                         p_lang text default 'de')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  my_city text;
  v_role text;
  min_v text := private.cfg('app.min_version', '{}'::jsonb) ->> coalesce(p_platform, '');
  latest_v text := private.cfg('app.latest_version', '{}'::jsonb) ->> coalesce(p_platform, '');
  maint jsonb := private.cfg('app.maintenance', '{"enabled": false}'::jsonb);
begin
  if uid is not null then
    select city_id into my_city from public.profiles where id = uid;
    select a.role into v_role from public.admins a where a.user_id = uid;
  end if;

  return jsonb_build_object(
    'server_time', now(),
    'today', private.today(),
    'config', coalesce((select jsonb_object_agg(c.key, c.value) from public.app_config c
                        where c.is_public), '{}'::jsonb),
    'flags', coalesce((select jsonb_object_agg(f.key,
                                private.flag_on(f.key, uid, my_city, p_platform, p_app_version))
                       from public.feature_flags f), '{}'::jsonb),
    'announcements', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', a.id, 'title', private.tr(a.title, p_lang), 'body', private.tr(a.body, p_lang),
               'cta_label', private.tr(a.cta_label, p_lang), 'cta_url', a.cta_url,
               'style', a.style, 'dismissible', a.dismissible, 'ends_at', a.ends_at)
             order by a.priority desc, a.starts_at desc)
      from public.announcements a
      where a.active and a.starts_at <= now() and (a.ends_at is null or a.ends_at > now())
        and (a.city_id is null or a.city_id = my_city)
        and (a.platforms is null or cardinality(a.platforms) = 0 or p_platform = any (a.platforms))
    ), '[]'::jsonb),
    'translations', coalesce((select jsonb_object_agg(t.key, t.value)
                              from public.translation_overrides t where t.language = p_lang),
                             '{}'::jsonb),
    'force_update', coalesce(p_app_version is not null and min_v is not null
                             and not private.version_gte(p_app_version, min_v), false),
    'update_available', coalesce(p_app_version is not null and latest_v is not null
                                 and not private.version_gte(p_app_version, latest_v), false),
    'store_url', private.cfg('app.store_urls', '{}'::jsonb) ->> coalesce(p_platform, ''),
    'maintenance', jsonb_build_object(
      'enabled', coalesce((maint ->> 'enabled')::boolean, false) and coalesce(v_role, '') <> 'admin',
      'message', private.tr(maint -> 'message', p_lang)),
    'staff_role', v_role,
    'banned', uid is not null and private.is_banned(uid)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 20. Admin functions (all check the role and write the audit log)
-- ---------------------------------------------------------------------

create function public.admin_get_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  d date := private.today();
begin
  perform private.require_staff();
  return jsonb_build_object(
    'users_total', (select count(*) from public.profiles where onboarding_completed_at is not null),
    'users_new_today', (select count(*) from public.profiles
                        where (created_at at time zone 'Europe/Vienna')::date = d),
    'users_new_7d', (select count(*) from public.profiles
                     where (created_at at time zone 'Europe/Vienna')::date > d - 7),
    'active_today', (select count(distinct user_id) from public.quest_completions where quest_date = d),
    'active_7d', (select count(distinct user_id) from public.quest_completions where quest_date > d - 7),
    'active_30d', (select count(distinct user_id) from public.quest_completions where quest_date > d - 30),
    'completions_today', (select count(*) from public.quest_completions where quest_date = d),
    'completions_7d', (select count(*) from public.quest_completions where quest_date > d - 7),
    'open_reports', (select count(distinct (target_type, target_id)) from public.reports where status = 'open'),
    'referrals_7d', (select count(*) from public.referrals where created_at > now() - interval '7 days'),
    'referrals_rewarded_7d', (select count(*) from public.referrals
                              where rewarded_at > now() - interval '7 days'),
    'streaks_active', (select count(*) from public.profiles
                       where private.effective_streak(current_streak, last_completed_on, streak_freezes) > 0),
    'streaks_7plus', (select count(*) from public.profiles
                      where private.effective_streak(current_streak, last_completed_on, streak_freezes) >= 7),
    'push_devices', (select count(*) from public.push_tokens),
    'banned', (select count(*) from public.user_bans where banned_until is null or banned_until > now()),
    -- Of users who signed up 2-30 days ago: share who came back the next day.
    'retention_d1', (
      select round(100.0 * count(*) filter (where exists (
               select 1 from public.quest_completions c
               where c.user_id = p.id
                 and c.quest_date = (p.created_at at time zone 'Europe/Vienna')::date + 1))
             / nullif(count(*), 0), 1)
      from public.profiles p
      where (p.created_at at time zone 'Europe/Vienna')::date between d - 30 and d - 2
        and p.onboarding_completed_at is not null),
    -- Of users who signed up 14-60 days ago: share active in days 7-13.
    'retention_d7', (
      select round(100.0 * count(*) filter (where exists (
               select 1 from public.quest_completions c
               where c.user_id = p.id
                 and c.quest_date between (p.created_at at time zone 'Europe/Vienna')::date + 7
                                      and (p.created_at at time zone 'Europe/Vienna')::date + 13))
             / nullif(count(*), 0), 1)
      from public.profiles p
      where (p.created_at at time zone 'Europe/Vienna')::date between d - 60 and d - 14
        and p.onboarding_completed_at is not null),
    'daily', (
      select jsonb_agg(jsonb_build_object(
        'date', day::date,
        'completions', (select count(*) from public.quest_completions where quest_date = day::date),
        'active_users', (select count(distinct user_id) from public.quest_completions
                         where quest_date = day::date),
        'new_users', (select count(*) from public.profiles
                      where (created_at at time zone 'Europe/Vienna')::date = day::date)
      ) order by day)
      from generate_series(d - 13, d, interval '1 day') as day
    ),
    'top_quests_7d', coalesce((
      select jsonb_agg(x order by x.count desc) from (
        select q.id, q.slug, q.tier, private.quest_json(q.id, 'de') ->> 'title' as title,
               count(*) as count
        from public.quest_completions c join public.quests q on q.id = c.quest_id
        where c.quest_date > d - 7
        group by q.id, q.slug, q.tier
        order by count(*) desc
        limit 10
      ) x
    ), '[]'::jsonb),
    'by_city', coalesce((
      select jsonb_agg(jsonb_build_object('city_id', city_id, 'users', n))
      from (select city_id, count(*) as n from public.profiles
            where onboarding_completed_at is not null group by city_id) x
    ), '[]'::jsonb)
  );
end;
$$;

-- Open reports grouped by what was reported, with a preview.
create function public.admin_list_reports(p_status text default 'open', p_limit integer default 50)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  return coalesce((
    select jsonb_agg(x order by x.first_reported) from (
      select r.target_type, r.target_id,
             count(*) as report_count,
             jsonb_agg(distinct r.reason) as reasons,
             min(r.created_at) as first_reported,
             (array_agg(r.note order by r.created_at desc) filter (where r.note is not null))[1] as latest_note,
             case r.target_type
               when 'completion' then (
                 select jsonb_build_object('user_id', p.id, 'username', p.username,
                   'display_name', p.display_name, 'quest_title', private.quest_json(c.quest_id, 'de') ->> 'title',
                   'photo_back_path', c.photo_back_path, 'photo_front_path', c.photo_front_path,
                   'moderation_status', c.moderation_status, 'created_at', c.created_at)
                 from public.quest_completions c join public.profiles p on p.id = c.user_id
                 where c.id = r.target_id)
               when 'comment' then (
                 select jsonb_build_object('user_id', p.id, 'username', p.username,
                   'display_name', p.display_name, 'body', cm.body,
                   'moderation_status', cm.moderation_status, 'completion_id', cm.completion_id)
                 from public.comments cm join public.profiles p on p.id = cm.user_id
                 where cm.id = r.target_id)
               else (
                 select jsonb_build_object('user_id', p.id, 'username', p.username,
                   'display_name', p.display_name, 'banned', private.is_banned(p.id))
                 from public.profiles p where p.id = r.target_id)
             end as preview
      from public.reports r
      where r.status = coalesce(p_status, 'open')
      group by r.target_type, r.target_id
      order by min(r.created_at)
      limit least(greatest(coalesce(p_limit, 50), 1), 200)
    ) x
  ), '[]'::jsonb);
end;
$$;

create function public.admin_ban_user(p_user_id uuid, p_days integer default null,
                                      p_reason text default null, p_remove_content boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_staff();
begin
  if p_user_id = uid then
    raise exception 'CANNOT_BAN_SELF';
  end if;
  if exists (select 1 from public.admins where user_id = p_user_id) and not private.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  insert into public.user_bans (user_id, reason, banned_until, banned_by)
  values (p_user_id, p_reason,
          case when p_days is null then null else now() + make_interval(days => p_days) end, uid)
  on conflict (user_id) do update
    set reason = excluded.reason, banned_until = excluded.banned_until,
        banned_by = excluded.banned_by, created_at = now();
  if coalesce(p_remove_content, false) then
    update public.quest_completions set moderation_status = 'removed' where user_id = p_user_id;
    update public.comments set moderation_status = 'removed' where user_id = p_user_id;
  end if;
  delete from public.push_tokens where user_id = p_user_id;
  perform private.audit('ban_user', p_user_id::text,
                        jsonb_build_object('days', p_days, 'reason', p_reason,
                                           'remove_content', p_remove_content));
end;
$$;

create function public.admin_unban_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  delete from public.user_bans where user_id = p_user_id;
  perform private.audit('unban_user', p_user_id::text, '{}'::jsonb);
end;
$$;

-- action: 'dismiss' (content is fine, show it again) or 'remove' (hide for good).
-- p_ban_days: also ban the author (0 = for good).
create function public.admin_resolve_reports(p_target_type text, p_target_id uuid, p_action text,
                                             p_ban_days integer default null, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  author uuid;
begin
  perform private.require_staff();
  if p_action not in ('dismiss', 'remove') then
    raise exception 'INVALID_ACTION';
  end if;

  if p_target_type = 'completion' then
    select user_id into author from public.quest_completions where id = p_target_id;
    update public.quest_completions
    set moderation_status = case when p_action = 'remove' then 'removed' else 'visible' end
    where id = p_target_id;
  elsif p_target_type = 'comment' then
    select user_id into author from public.comments where id = p_target_id;
    update public.comments
    set moderation_status = case when p_action = 'remove' then 'removed' else 'visible' end
    where id = p_target_id;
  elsif p_target_type = 'user' then
    author := p_target_id;
  else
    raise exception 'INVALID_TARGET';
  end if;

  update public.reports
  set status = case when p_action = 'remove' then 'resolved' else 'dismissed' end
  where target_type = p_target_type and target_id = p_target_id and status = 'open';

  if p_ban_days is not null and author is not null then
    perform public.admin_ban_user(author, nullif(p_ban_days, 0), coalesce(p_note, 'report'), false);
  end if;

  perform private.audit('resolve_reports', p_target_type || ':' || p_target_id,
                        jsonb_build_object('action', p_action, 'ban_days', p_ban_days, 'note', p_note));
end;
$$;

create function public.admin_search_users(p_query text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  qtext text := lower(btrim(coalesce(p_query, '')));
begin
  perform private.require_staff();
  return coalesce((
    select jsonb_agg(x order by x.username) from (
      select p.id, p.username, p.display_name, p.city_id, p.created_at, p.xp_total,
             private.effective_streak(p.current_streak, p.last_completed_on, p.streak_freezes) as streak,
             p.invite_code, private.is_banned(p.id) as banned,
             (select a.role from public.admins a where a.user_id = p.id) as role
      from public.profiles p
      where qtext <> ''
        and (p.username like replace(replace(qtext, '%', ''), '_', '\_') || '%'
             or lower(p.display_name) like '%' || replace(replace(qtext, '%', ''), '_', '\_') || '%'
             or lower(p.invite_code) = qtext
             or p.id::text = qtext)
      order by p.username
      limit 30
    ) x
  ), '[]'::jsonb);
end;
$$;

create function public.admin_get_user(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.profiles;
begin
  perform private.require_staff();
  select * into p from public.profiles where id = p_user_id;
  if not found then
    raise exception 'USER_NOT_FOUND';
  end if;
  return jsonb_build_object(
    'id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_path', p.avatar_path,
    'city_id', p.city_id, 'courage_level', p.courage_level, 'language', p.language,
    'created_at', p.created_at, 'onboarding_completed_at', p.onboarding_completed_at,
    'xp_total', p.xp_total, 'level', public.level_for_xp(p.xp_total),
    'current_streak', private.effective_streak(p.current_streak, p.last_completed_on, p.streak_freezes),
    'longest_streak', p.longest_streak, 'streak_freezes', p.streak_freezes,
    'invite_code', p.invite_code,
    'role', (select a.role from public.admins a where a.user_id = p.id),
    'ban', (select jsonb_build_object('reason', b.reason, 'banned_until', b.banned_until,
                                      'created_at', b.created_at)
            from public.user_bans b where b.user_id = p.id
              and (b.banned_until is null or b.banned_until > now())),
    'quests_count', (select count(*) from public.quest_completions where user_id = p.id),
    'friends_count', (select count(*) from public.friendships
                      where status = 'accepted' and p.id in (requester_id, addressee_id)),
    'invited_count', (select count(*) from public.referrals where inviter_id = p.id),
    'invited_by', (select jsonb_build_object('id', i.id, 'username', i.username)
                   from public.referrals r join public.profiles i on i.id = r.inviter_id
                   where r.invitee_id = p.id),
    'reports_against', (select count(*) from public.reports r
                        where (r.target_type = 'user' and r.target_id = p.id)
                           or (r.target_type = 'completion' and r.target_id in
                               (select id from public.quest_completions where user_id = p.id))
                           or (r.target_type = 'comment' and r.target_id in
                               (select id from public.comments where user_id = p.id))),
    'recent', coalesce((
      select jsonb_agg(x order by x.created_at desc) from (
        select c.id, c.created_at, c.quest_date, c.slot, c.xp_awarded, c.moderation_status,
               c.photo_back_path, c.photo_front_path,
               private.quest_json(c.quest_id, 'de') ->> 'title' as quest_title
        from public.quest_completions c where c.user_id = p.id
        order by c.created_at desc limit 10
      ) x
    ), '[]'::jsonb),
    'xp_log', coalesce((
      select jsonb_agg(x order by x.created_at desc) from (
        select e.amount, e.source, e.note, e.created_at from public.xp_events e
        where e.user_id = p.id order by e.created_at desc limit 20
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

create function public.admin_adjust_xp(p_user_id uuid, p_amount integer, p_reason text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if coalesce(p_amount, 0) = 0 or abs(p_amount) > 100000 then
    raise exception 'INVALID_AMOUNT';
  end if;
  perform private.add_xp(p_user_id, p_amount, 'admin', null, left(p_reason, 200));
  perform private.audit('adjust_xp', p_user_id::text,
                        jsonb_build_object('amount', p_amount, 'reason', p_reason));
  return (select xp_total from public.profiles where id = p_user_id);
end;
$$;

create function public.admin_grant_freezes(p_user_id uuid, p_count integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  perform private.add_freezes(p_user_id, p_count);
  perform private.audit('grant_freezes', p_user_id::text, jsonb_build_object('count', p_count));
  return (select streak_freezes from public.profiles where id = p_user_id);
end;
$$;

create function public.admin_set_role(p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_admin();
begin
  if p_user_id = uid then
    raise exception 'CANNOT_CHANGE_OWN_ROLE';
  end if;
  if p_role is null or p_role = '' then
    delete from public.admins where user_id = p_user_id;
  elsif p_role in ('admin', 'moderator') then
    insert into public.admins (user_id, role) values (p_user_id, p_role)
    on conflict (user_id) do update set role = excluded.role;
  else
    raise exception 'INVALID_ROLE';
  end if;
  perform private.audit('set_role', p_user_id::text, jsonb_build_object('role', p_role));
end;
$$;

create function public.admin_set_config(p_key text, p_value jsonb, p_description text default null,
                                        p_is_public boolean default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_admin();
  old jsonb := (select value from public.app_config where key = p_key);
begin
  if p_value is null then
    raise exception 'INVALID_VALUE';
  end if;
  insert into public.app_config (key, value, description, is_public, updated_at, updated_by)
  values (p_key, p_value, p_description, coalesce(p_is_public, true), now(), uid)
  on conflict (key) do update set
    value = excluded.value,
    description = coalesce(p_description, public.app_config.description),
    is_public = coalesce(p_is_public, public.app_config.is_public),
    updated_at = now(), updated_by = uid;
  perform private.audit('set_config', p_key, jsonb_build_object('old', old, 'new', p_value));
end;
$$;

create function public.admin_delete_config(p_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  delete from public.app_config where key = p_key;
  perform private.audit('delete_config', p_key, '{}'::jsonb);
end;
$$;

create function public.admin_upsert_flag(p_key text, p_enabled boolean, p_rollout_percent integer default 100,
                                         p_cities text[] default null, p_platforms text[] default null,
                                         p_min_app_version text default null, p_description text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  insert into public.feature_flags
    (key, enabled, rollout_percent, cities, platforms, min_app_version, description, updated_at)
  values (p_key, coalesce(p_enabled, false), coalesce(p_rollout_percent, 100),
          nullif(p_cities, '{}'), nullif(p_platforms, '{}'), nullif(btrim(p_min_app_version), ''),
          p_description, now())
  on conflict (key) do update set
    enabled = excluded.enabled, rollout_percent = excluded.rollout_percent,
    cities = excluded.cities, platforms = excluded.platforms,
    min_app_version = excluded.min_app_version,
    description = coalesce(excluded.description, public.feature_flags.description),
    updated_at = now();
  perform private.audit('set_flag', p_key,
                        jsonb_build_object('enabled', p_enabled, 'rollout', p_rollout_percent,
                                           'cities', p_cities, 'platforms', p_platforms));
end;
$$;

create function public.admin_delete_flag(p_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  delete from public.feature_flags where key = p_key;
  perform private.audit('delete_flag', p_key, '{}'::jsonb);
end;
$$;

-- p: {id?, title:{de,en}, body, cta_label, cta_url, style, city_id, platforms,
--     starts_at, ends_at, priority, dismissible, active}
create function public.admin_upsert_announcement(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid := coalesce((nullif(p ->> 'id', ''))::uuid, gen_random_uuid());
begin
  perform private.require_admin();
  insert into public.announcements
    (id, title, body, cta_label, cta_url, style, city_id, platforms, starts_at, ends_at,
     priority, dismissible, active)
  values (
    new_id,
    coalesce(p -> 'title', '{}'::jsonb),
    coalesce(p -> 'body', '{}'::jsonb),
    coalesce(p -> 'cta_label', '{}'::jsonb),
    nullif(p ->> 'cta_url', ''),
    coalesce(nullif(p ->> 'style', ''), 'info'),
    nullif(p ->> 'city_id', ''),
    case when jsonb_typeof(p -> 'platforms') = 'array'
         then array(select jsonb_array_elements_text(p -> 'platforms')) end,
    coalesce((nullif(p ->> 'starts_at', ''))::timestamptz, now()),
    (nullif(p ->> 'ends_at', ''))::timestamptz,
    coalesce((p ->> 'priority')::smallint, 0),
    coalesce((p ->> 'dismissible')::boolean, true),
    coalesce((p ->> 'active')::boolean, true)
  )
  on conflict (id) do update set
    title = excluded.title, body = excluded.body, cta_label = excluded.cta_label,
    cta_url = excluded.cta_url, style = excluded.style, city_id = excluded.city_id,
    platforms = excluded.platforms, starts_at = excluded.starts_at, ends_at = excluded.ends_at,
    priority = excluded.priority, dismissible = excluded.dismissible, active = excluded.active;
  if private.tr((select title from public.announcements where id = new_id), 'de') is null then
    raise exception 'TITLE_REQUIRED';
  end if;
  perform private.audit('upsert_announcement', new_id::text, p);
  return new_id;
end;
$$;

create function public.admin_delete_announcement(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  delete from public.announcements where id = p_id;
  perform private.audit('delete_announcement', p_id::text, '{}'::jsonb);
end;
$$;

-- Empty value deletes the override (the built-in text is used again).
create function public.admin_set_translation(p_language text, p_key text, p_value text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_value is null or btrim(p_value) = '' then
    delete from public.translation_overrides where language = p_language and key = p_key;
  else
    insert into public.translation_overrides (language, key, value, updated_at)
    values (p_language, p_key, p_value, now())
    on conflict (language, key) do update set value = excluded.value, updated_at = now();
  end if;
  perform private.audit('set_translation', p_language || ':' || p_key,
                        jsonb_build_object('value', p_value));
end;
$$;

create function public.admin_list_quests(p_lang text default 'de')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', q.id, 'slug', q.slug, 'tier', q.tier, 'xp', q.xp, 'city_id', q.city_id,
      'latitude', q.latitude, 'longitude', q.longitude, 'radius_m', q.radius_m,
      'district_id', q.district_id, 'duration_minutes', q.duration_minutes,
      'active', q.active, 'starts_on', q.starts_on, 'ends_on', q.ends_on, 'weight', q.weight,
      'title', private.quest_json(q.id, p_lang) ->> 'title',
      'translations', coalesce((select jsonb_object_agg(t.language,
                                  jsonb_build_object('title', t.title, 'description', t.description))
                                from public.quest_translations t where t.quest_id = q.id), '{}'::jsonb),
      'completions_7d', (select count(*) from public.quest_completions c
                         where c.quest_id = q.id and c.quest_date > private.today() - 7),
      'completions_total', (select count(*) from public.quest_completions c where c.quest_id = q.id)
    ) order by q.active desc, q.tier, q.slug)
    from public.quests q
  ), '[]'::jsonb);
end;
$$;

-- p: {id?, slug, tier, xp?, city_id?, latitude?, longitude?, radius_m?, district_id?,
--     duration_minutes?, active?, starts_on?, ends_on?, weight?,
--     translations: {"de": {"title": "...", "description": "..."}, "en": {...}}}
create function public.admin_upsert_quest(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  qid uuid;
  lang text;
  tr jsonb;
  v_tier text := p ->> 'tier';
begin
  perform private.require_admin();
  if not exists (select 1 from public.quest_tiers where id = v_tier) then
    raise exception 'INVALID_TIER';
  end if;
  if coalesce(p ->> 'slug', '') !~ '^[a-z0-9-]{3,60}$' then
    raise exception 'INVALID_SLUG';
  end if;
  if jsonb_typeof(p -> 'translations') <> 'object'
     or coalesce(p #>> '{translations,de,title}', p #>> '{translations,en,title}', '') = '' then
    raise exception 'TITLE_REQUIRED';
  end if;

  qid := coalesce((nullif(p ->> 'id', ''))::uuid,
                  (select id from public.quests where slug = p ->> 'slug'),
                  gen_random_uuid());

  insert into public.quests (id, slug, tier, xp, city_id, latitude, longitude, radius_m, district_id,
                             duration_minutes, active, starts_on, ends_on, weight)
  values (
    qid, p ->> 'slug', v_tier,
    coalesce((p ->> 'xp')::integer, (select default_xp from public.quest_tiers where id = v_tier)),
    nullif(p ->> 'city_id', ''),
    (p ->> 'latitude')::double precision, (p ->> 'longitude')::double precision,
    (p ->> 'radius_m')::integer, nullif(p ->> 'district_id', ''),
    (p ->> 'duration_minutes')::smallint,
    coalesce((p ->> 'active')::boolean, true),
    (nullif(p ->> 'starts_on', ''))::date, (nullif(p ->> 'ends_on', ''))::date,
    coalesce((p ->> 'weight')::smallint, 10)
  )
  on conflict (id) do update set
    slug = excluded.slug, tier = excluded.tier, xp = excluded.xp, city_id = excluded.city_id,
    latitude = excluded.latitude, longitude = excluded.longitude, radius_m = excluded.radius_m,
    district_id = excluded.district_id, duration_minutes = excluded.duration_minutes,
    active = excluded.active, starts_on = excluded.starts_on, ends_on = excluded.ends_on,
    weight = excluded.weight;

  for lang, tr in select * from jsonb_each(p -> 'translations') loop
    if coalesce(tr ->> 'title', '') = '' then
      delete from public.quest_translations where quest_id = qid and language = lang;
    else
      insert into public.quest_translations (quest_id, language, title, description)
      values (qid, lang, tr ->> 'title', coalesce(nullif(tr ->> 'description', ''), tr ->> 'title'))
      on conflict (quest_id, language) do update
        set title = excluded.title, description = excluded.description;
    end if;
  end loop;

  perform private.audit('upsert_quest', qid::text, p);
  return qid;
end;
$$;

create function public.admin_set_quest_active(p_quest_id uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.quests set active = p_active where id = p_quest_id;
  perform private.audit('set_quest_active', p_quest_id::text, jsonb_build_object('active', p_active));
end;
$$;

-- Plan a quest for everybody. p_apply_now also swaps today's quest for users
-- who already got one but haven't finished it yet.
create function public.admin_schedule_quest(p_quest_date date, p_slot text, p_quest_id uuid,
                                            p_city_id text default null, p_note text default null,
                                            p_apply_now boolean default false)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_date date := case when p_slot = 'boss' then private.week_start(p_quest_date) else p_quest_date end;
  new_id uuid;
begin
  perform private.require_admin();
  if p_slot not in ('main', 'easy', 'boss') then
    raise exception 'INVALID_SLOT';
  end if;
  delete from public.quest_schedule
  where quest_date = v_date and slot = p_slot and coalesce(city_id, '*') = coalesce(p_city_id, '*');
  insert into public.quest_schedule (quest_date, slot, city_id, quest_id, note)
  values (v_date, p_slot, nullif(p_city_id, ''), p_quest_id, p_note)
  returning id into new_id;

  if coalesce(p_apply_now, false) then
    if p_slot = 'boss' then
      update public.weekly_assignments wa set boss_quest_id = p_quest_id
      from public.profiles p
      where wa.user_id = p.id and wa.week_start = v_date
        and (p_city_id is null or p.city_id = p_city_id)
        and not exists (select 1 from public.quest_completions c
                        where c.user_id = wa.user_id and c.week_start = v_date and c.slot = 'boss');
    elsif p_slot = 'main' then
      update public.daily_assignments da set main_quest_id = p_quest_id
      from public.profiles p
      where da.user_id = p.id and da.quest_date = v_date and da.easy_quest_id <> p_quest_id
        and (p_city_id is null or p.city_id = p_city_id)
        and not exists (select 1 from public.quest_completions c
                        where c.user_id = da.user_id and c.quest_date = v_date
                          and c.slot in ('main', 'easy'));
    else
      update public.daily_assignments da set easy_quest_id = p_quest_id
      from public.profiles p
      where da.user_id = p.id and da.quest_date = v_date and da.main_quest_id <> p_quest_id
        and (p_city_id is null or p.city_id = p_city_id)
        and not exists (select 1 from public.quest_completions c
                        where c.user_id = da.user_id and c.quest_date = v_date
                          and c.slot in ('main', 'easy'));
    end if;
  end if;

  perform private.audit('schedule_quest', new_id::text,
                        jsonb_build_object('date', v_date, 'slot', p_slot, 'quest_id', p_quest_id,
                                           'city_id', p_city_id, 'apply_now', p_apply_now));
  return new_id;
end;
$$;

create function public.admin_delete_schedule(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  delete from public.quest_schedule where id = p_id;
  perform private.audit('delete_schedule', p_id::text, '{}'::jsonb);
end;
$$;

-- p: {id?, name:{de,en}, multiplier, tier?, city_id?, starts_at, ends_at, active?}
create function public.admin_upsert_boost(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid := coalesce((nullif(p ->> 'id', ''))::uuid, gen_random_uuid());
begin
  perform private.require_admin();
  insert into public.xp_boosts (id, name, multiplier, tier, city_id, starts_at, ends_at, active)
  values (new_id, coalesce(p -> 'name', '{}'::jsonb), (p ->> 'multiplier')::numeric,
          nullif(p ->> 'tier', ''), nullif(p ->> 'city_id', ''),
          coalesce((nullif(p ->> 'starts_at', ''))::timestamptz, now()),
          (p ->> 'ends_at')::timestamptz, coalesce((p ->> 'active')::boolean, true))
  on conflict (id) do update set
    name = excluded.name, multiplier = excluded.multiplier, tier = excluded.tier,
    city_id = excluded.city_id, starts_at = excluded.starts_at, ends_at = excluded.ends_at,
    active = excluded.active;
  perform private.audit('upsert_boost', new_id::text, p);
  return new_id;
end;
$$;

create function public.admin_delete_boost(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  delete from public.xp_boosts where id = p_id;
  perform private.audit('delete_boost', p_id::text, '{}'::jsonb);
end;
$$;

-- p: {id?, title:{de,en}, description, city_id?, target, reward_xp, starts_at, ends_at, active?}
create function public.admin_upsert_challenge(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid := coalesce((nullif(p ->> 'id', ''))::uuid, gen_random_uuid());
begin
  perform private.require_admin();
  insert into public.community_challenges
    (id, title, description, city_id, target, reward_xp, starts_at, ends_at, active)
  values (new_id, coalesce(p -> 'title', '{}'::jsonb), coalesce(p -> 'description', '{}'::jsonb),
          nullif(p ->> 'city_id', ''), (p ->> 'target')::integer,
          coalesce((p ->> 'reward_xp')::integer, 0),
          coalesce((nullif(p ->> 'starts_at', ''))::timestamptz, now()),
          (p ->> 'ends_at')::timestamptz, coalesce((p ->> 'active')::boolean, true))
  on conflict (id) do update set
    title = excluded.title, description = excluded.description, city_id = excluded.city_id,
    target = excluded.target, reward_xp = excluded.reward_xp, starts_at = excluded.starts_at,
    ends_at = excluded.ends_at, active = excluded.active;
  perform private.audit('upsert_challenge', new_id::text, p);
  return new_id;
end;
$$;

create function public.admin_delete_challenge(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  delete from public.community_challenges where id = p_id;
  perform private.audit('delete_challenge', p_id::text, '{}'::jsonb);
end;
$$;

-- p: {id, icon, title, description, kind, threshold, tier?, reward_xp, active, sort_order}
create function public.admin_upsert_achievement(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  insert into public.achievements (id, icon, title, description, kind, threshold, tier, reward_xp,
                                   active, sort_order)
  values (p ->> 'id', coalesce(nullif(p ->> 'icon', ''), 'award'), coalesce(p -> 'title', '{}'::jsonb),
          coalesce(p -> 'description', '{}'::jsonb), p ->> 'kind', (p ->> 'threshold')::integer,
          nullif(p ->> 'tier', ''), coalesce((p ->> 'reward_xp')::integer, 0),
          coalesce((p ->> 'active')::boolean, true), coalesce((p ->> 'sort_order')::smallint, 100))
  on conflict (id) do update set
    icon = excluded.icon, title = excluded.title, description = excluded.description,
    kind = excluded.kind, threshold = excluded.threshold, tier = excluded.tier,
    reward_xp = excluded.reward_xp, active = excluded.active, sort_order = excluded.sort_order;
  perform private.audit('upsert_achievement', p ->> 'id', p);
  return p ->> 'id';
end;
$$;

-- XP and stat gains per tier. p_apply_to_quests: also set all quests of the
-- tier that still had the old default XP.
create function public.admin_update_tier(p_tier text, p_default_xp integer, p_stats jsonb default null,
                                         p_apply_to_quests boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_xp integer;
begin
  perform private.require_admin();
  select default_xp into old_xp from public.quest_tiers where id = p_tier;
  if not found then
    raise exception 'INVALID_TIER';
  end if;
  update public.quest_tiers set
    default_xp = p_default_xp,
    stat_courage = coalesce((p_stats ->> 'courage')::smallint, stat_courage),
    stat_curiosity = coalesce((p_stats ->> 'curiosity')::smallint, stat_curiosity),
    stat_social = coalesce((p_stats ->> 'social')::smallint, stat_social),
    stat_explorer = coalesce((p_stats ->> 'explorer')::smallint, stat_explorer)
  where id = p_tier;
  if coalesce(p_apply_to_quests, false) then
    update public.quests set xp = p_default_xp where tier = p_tier and xp = old_xp;
  end if;
  perform private.audit('update_tier', p_tier,
                        jsonb_build_object('old_xp', old_xp, 'new_xp', p_default_xp, 'stats', p_stats,
                                           'apply_to_quests', p_apply_to_quests));
end;
$$;

-- Message to all users (or a city): lands in the inbox and as push.
create function public.admin_send_broadcast(p_title jsonb, p_body jsonb, p_city_id text default null,
                                            p_url text default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_admin();
  n integer;
begin
  if private.tr(p_title, 'de') is null then
    raise exception 'TITLE_REQUIRED';
  end if;
  insert into public.notifications (user_id, type, actor_id, data)
  select p.id, 'broadcast', null,
         jsonb_build_object('title', p_title, 'body', coalesce(p_body, '{}'::jsonb), 'url', p_url)
  from public.profiles p
  where p.onboarding_completed_at is not null
    and (p_city_id is null or p.city_id = p_city_id)
    and not private.is_banned(p.id);
  get diagnostics n = row_count;
  insert into public.broadcasts (title, body, url, city_id, recipients, sent_by)
  values (p_title, coalesce(p_body, '{}'::jsonb), p_url, p_city_id, n, uid);
  perform private.audit('broadcast', p_city_id,
                        jsonb_build_object('title', p_title, 'recipients', n));
  return n;
end;
$$;

-- ---------------------------------------------------------------------
-- 21. Row Level Security for the new tables
-- ---------------------------------------------------------------------

alter table public.admins                enable row level security;
alter table public.admin_audit_log       enable row level security;
alter table public.user_bans             enable row level security;
alter table public.app_config            enable row level security;
alter table public.feature_flags         enable row level security;
alter table public.announcements         enable row level security;
alter table public.translation_overrides enable row level security;
alter table public.quest_schedule        enable row level security;
alter table public.xp_boosts             enable row level security;
alter table public.community_challenges  enable row level security;
alter table public.challenge_claims      enable row level security;
alter table public.referrals             enable row level security;
alter table public.completion_tags       enable row level security;
alter table public.coop_bonuses          enable row level security;
alter table public.nudges                enable row level security;
alter table public.achievements          enable row level security;
alter table public.user_achievements     enable row level security;
alter table public.notifications         enable row level security;
alter table public.push_tokens           enable row level security;
alter table public.broadcasts            enable row level security;

-- The team reads lists directly; all changes go through the admin_* functions.
create policy "staff: read admins" on public.admins
  for select to authenticated using (user_id = auth.uid() or private.is_admin());
create policy "admin: read audit log" on public.admin_audit_log
  for select to authenticated using (private.is_admin());
create policy "staff: read bans" on public.user_bans
  for select to authenticated using (private.is_staff());
create policy "admin: read config" on public.app_config
  for select to authenticated using (private.is_admin());
create policy "admin: read flags" on public.feature_flags
  for select to authenticated using (private.is_admin());
create policy "admin: read announcements" on public.announcements
  for select to authenticated using (private.is_admin());
create policy "admin: read translations" on public.translation_overrides
  for select to authenticated using (private.is_admin());
create policy "admin: read schedule" on public.quest_schedule
  for select to authenticated using (private.is_admin());
create policy "admin: read boosts" on public.xp_boosts
  for select to authenticated using (private.is_admin());
create policy "admin: read challenges" on public.community_challenges
  for select to authenticated using (private.is_admin());
create policy "admin: read broadcasts" on public.broadcasts
  for select to authenticated using (private.is_admin());
create policy "staff: read all reports" on public.reports
  for select to authenticated using (private.is_staff());

create policy "read own claims" on public.challenge_claims
  for select to authenticated using (user_id = auth.uid());
create policy "read own referrals" on public.referrals
  for select to authenticated using (auth.uid() in (inviter_id, invitee_id));
create policy "read tags of visible completions" on public.completion_tags
  for select to authenticated using (private.can_view_completion(completion_id));
create policy "read own coop bonuses" on public.coop_bonuses
  for select to authenticated using (auth.uid() in (user_a, user_b));
create policy "read own nudges" on public.nudges
  for select to authenticated using (sender_id = auth.uid());
create policy "read achievements" on public.achievements
  for select to authenticated using (active or private.is_admin());
create policy "read own achievements" on public.user_achievements
  for select to authenticated using (user_id = auth.uid());
create policy "read own notifications" on public.notifications
  for select to authenticated using (user_id = auth.uid());
-- push_tokens: no policy on purpose (only through functions).

-- Banned users can't react or comment any more.
drop policy "add own reaction" on public.reactions;
create policy "add own reaction" on public.reactions
  for insert to authenticated
  with check (user_id = auth.uid() and private.can_view_completion(completion_id)
              and not private.is_banned(auth.uid()));

drop policy "add own comment" on public.comments;
create policy "add own comment" on public.comments
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and moderation_status = 'visible'
    and private.can_view_completion(completion_id)
    and not private.is_banned(auth.uid())
  );

-- Moderators may look at reported photos and avatars.
create policy "proofs: staff read" on storage.objects
  for select to authenticated using (bucket_id = 'proofs' and private.is_staff());
create policy "avatars: staff read" on storage.objects
  for select to authenticated using (bucket_id = 'avatars' and private.is_staff());

-- Friends of a tagged completion get to see each other's avatars in the feed
-- through the existing friendship rule; nothing else is opened up.

-- ---------------------------------------------------------------------
-- 22. Who may call which function
-- ---------------------------------------------------------------------

revoke all on all tables in schema public from anon;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
-- Before login the app may only ask for its start configuration.
grant execute on function public.get_app_bootstrap(text, text, text) to anon;
-- Only the push Edge Function (service role) may take push batches.
revoke execute on function public.claim_push_batch(integer) from authenticated;
revoke execute on function public.remove_push_tokens(text[]) from authenticated;
grant execute on function public.claim_push_batch(integer) to service_role;
grant execute on function public.remove_push_tokens(text[]) to service_role;

revoke execute on all functions in schema private from public, anon;
grant execute on function
  private.are_friends(uuid, uuid),
  private.is_blocked(uuid, uuid),
  private.can_view_completion(uuid),
  private.can_view_proof(text),
  private.can_view_avatar(uuid),
  private.require_user(),
  private.today(),
  private.is_staff(),
  private.is_admin(),
  private.staff_role(),
  private.is_banned(uuid)
to authenticated;
