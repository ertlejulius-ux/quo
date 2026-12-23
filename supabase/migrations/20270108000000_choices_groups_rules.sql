-- New app: choose one of several quests a day, personal rules, time credits, groups,
-- friends nearby. Everything is added next to the old functions, so older app versions
-- (get_today, complete_quest, get_feed ...) keep working on the same database.

-- ---------- Quests: what they are about and what they need ----------

alter table public.quests
  add column interests text[] not null default '{}'
    check (interests <@ array['music', 'food', 'art', 'sport', 'nature', 'party', 'free', 'creative']),
  add column indoor boolean not null default false,        -- can be done at home
  add column needs_company boolean not null default false; -- somebody has to be there in person

-- ---------- Completions: no XP, own audience, events ----------

alter table public.quest_completions drop constraint quest_completions_slot_check;
alter table public.quest_completions
  add constraint quest_completions_slot_check check (slot in ('main', 'easy', 'boss', 'pick', 'event')),
  add column for_friends boolean not null default true,
  add column city_id text references public.cities (id),
  add column event_title text check (char_length(event_title) between 1 and 120);
create unique index quest_completions_pick_once
  on public.quest_completions (user_id, quest_date, quest_id) where slot = 'pick';

create function private.completion_title(p_id uuid, p_lang text)
returns text
language sql stable security definer set search_path = ''
as $$
  select coalesce(c.event_title, private.quest_json(c.quest_id, p_lang) ->> 'title')
  from public.quest_completions c where c.id = p_id
$$;

-- Stands for every visited event. Never picked, because it is not active.
insert into public.quests (slug, tier, xp, duration_minutes, active)
values ('event-visit', 'explore', 1, 60, false);
insert into public.quest_translations (quest_id, language, title, description)
select q.id, l.language, l.title, l.description
from public.quests q
cross join (values ('de', 'Bei einem Event', 'Geh hin und mach dort dein Foto.'),
                   ('en', 'At an event', 'Go there and take your photo.')) l(language, title, description)
where q.slug = 'event-visit';

-- ---------- Personal rules ----------

-- How brave the quests are stays in profiles.courage_level (shown as "Offenheit").
create table public.user_rules (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  minutes smallint not null default 30 check (minutes between 0 and 120),
  weekly_goal smallint not null default 5 check (weekly_goal between 2 and 7),
  interests text[] not null default '{}'
    check (interests <@ array['music', 'food', 'art', 'sport', 'nature', 'party', 'free', 'creative']),
  lock_wanted boolean not null default false,
  nearby boolean not null default false,
  updated_at timestamptz not null default now()
);

-- One quest a day that is the same for everybody in a city.
create table public.city_days (
  city_id text not null references public.cities (id) on delete cascade,
  quest_date date not null,
  quest_id uuid not null references public.quests (id) on delete cascade,
  primary key (city_id, quest_date)
);

create table public.daily_choices (
  user_id uuid not null references public.profiles (id) on delete cascade,
  quest_date date not null,
  city_id text not null references public.cities (id),
  city_quest_id uuid references public.quests (id) on delete set null,
  own_quest_id uuid references public.quests (id) on delete set null,
  brave_quest_id uuid references public.quests (id) on delete set null,
  friends_quest_id uuid references public.quests (id) on delete set null,
  friends_declined boolean not null default false,
  home_quest_ids uuid[] not null default '{}',
  bad_weather boolean not null default false,
  sick boolean not null default false,
  free_day boolean not null default false,
  primary key (user_id, quest_date)
);

-- When and how long the locked apps are open. The phone counts the minutes that are used.
create table public.time_credits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  quest_date date not null,
  source text not null check (source in ('quest', 'event', 'free')),
  minutes smallint not null check (minutes between 0 and 120),
  completion_id uuid references public.quest_completions (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null
);
create index time_credits_user on public.time_credits (user_id, ends_at);

-- Last rough position of people who want quests with friends nearby. One row per person,
-- about one kilometre exact, gone after three hours. Nobody can read it.
create table public.nearby_positions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  latitude double precision not null,
  longitude double precision not null,
  seen_at timestamptz not null default now()
);

-- ---------- Groups ----------

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 40),
  kind text not null check (kind in ('private', 'city')),
  city_id text references public.cities (id),
  code text unique,
  owner_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((kind = 'city' and city_id is not null and code is null) or (kind = 'private' and code is not null))
);
create unique index groups_city_name on public.groups (city_id, name) where kind = 'city';

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user on public.group_members (user_id);

create table public.completion_groups (
  completion_id uuid not null references public.quest_completions (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  primary key (completion_id, group_id)
);
create index completion_groups_group on public.completion_groups (group_id);

alter table public.user_rules enable row level security;
alter table public.city_days enable row level security;
alter table public.daily_choices enable row level security;
alter table public.time_credits enable row level security;
alter table public.nearby_positions enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.completion_groups enable row level security;
-- No direct access at all. The app only uses the functions below.
revoke all on public.user_rules, public.city_days, public.daily_choices, public.time_credits,
  public.nearby_positions, public.groups, public.group_members, public.completion_groups
  from anon, authenticated;

insert into public.groups (name, kind, city_id)
select g.name, 'city', g.city_id
from (values ('Neu in Wien', 'vienna'), ('Draußen in Wien', 'vienna'),
             ('Neu in Graz', 'graz'), ('Draußen in Graz', 'graz')) g(name, city_id)
where exists (select 1 from public.cities c where c.id = g.city_id);

-- When the last member of a private group is gone the group goes too; when the owner
-- leaves, whoever has been there longest takes over.
create function private.after_member_left()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.completion_groups cg using public.quest_completions c
  where cg.group_id = old.group_id and c.id = cg.completion_id and c.user_id = old.user_id;
  delete from public.groups g
  where g.id = old.group_id and g.kind = 'private'
    and not exists (select 1 from public.group_members m where m.group_id = g.id);
  update public.groups g
  set owner_id = (select m.user_id from public.group_members m where m.group_id = g.id
                  order by m.joined_at, m.user_id limit 1)
  where g.id = old.group_id and g.kind = 'private'
    and (g.owner_id is null or g.owner_id = old.user_id);
  return null;
end;
$$;
create trigger after_member_left after delete on public.group_members
  for each row execute function private.after_member_left();

create function private.in_group(p_user uuid, p_group uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.group_members where user_id = p_user and group_id = p_group) $$;

-- Was this post shared with a group both people are in?
create function private.shares_group_post(p_viewer uuid, p_completion uuid, p_author uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.completion_groups cg
    join public.group_members v on v.group_id = cg.group_id and v.user_id = p_viewer
    join public.group_members a on a.group_id = cg.group_id and a.user_id = p_author
    where cg.completion_id = p_completion
  ) and not private.is_blocked(p_viewer, p_author) and not private.is_banned(p_author)
$$;

create or replace function private.can_view_completion(p_completion_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.quest_completions c
    where c.id = p_completion_id and not c.participant
      and (c.user_id = auth.uid()
           or (c.moderation_status = 'visible' and private.post_is_open(c.created_at)
               and ((c.for_friends and private.are_friends(auth.uid(), c.user_id))
                    or private.shares_group_post(auth.uid(), c.id, c.user_id))))
  )
$$;

create or replace function private.can_view_proof(p_object_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.quest_completions c
    where (c.photo_back_path = p_object_name or c.photo_front_path = p_object_name)
      and c.moderation_status = 'visible'
      and private.post_is_open(c.created_at)
      and ((c.for_friends and private.are_friends(auth.uid(), c.user_id))
           or private.shares_group_post(auth.uid(), c.id, c.user_id))
  )
$$;

create or replace function private.can_view_avatar(p_owner uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_owner = auth.uid() or exists (
    select 1 from public.friendships f
    where (f.requester_id = auth.uid() and f.addressee_id = p_owner)
       or (f.requester_id = p_owner and f.addressee_id = auth.uid())
  ) or (not private.is_blocked(auth.uid(), p_owner) and exists (
    select 1 from public.group_members a join public.group_members b on b.group_id = a.group_id
    where a.user_id = auth.uid() and b.user_id = p_owner
  ))
$$;

-- Same functions as before, with posts for groups only and event titles taken into account.
CREATE OR REPLACE FUNCTION public.get_feed(p_lang text DEFAULT 'de'::text, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 20)
 RETURNS TABLE(completion_id uuid, user_id uuid, username text, display_name text, avatar_path text, quest_title text, tier text, xp_awarded integer, location_verified boolean, photo_back_path text, photo_front_path text, created_at timestamp with time zone, flame_count integer, i_reacted boolean, comment_count integer, is_own boolean, tagged_users jsonb, streak integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select c.id, p.id, p.username, p.display_name, p.avatar_path,
         private.completion_title(c.id, p_lang),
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
         or (c.moderation_status = 'visible' and c.for_friends and private.are_friends(auth.uid(), c.user_id)))
    and not c.participant and c.moderation_status <> 'removed'
    and not private.is_banned(c.user_id)
    and private.post_is_open(c.created_at)
    and (p_before is null or c.created_at < p_before)
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$function$;

CREATE OR REPLACE FUNCTION public.get_completion(p_id uuid, p_lang text DEFAULT 'de'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := private.require_user();
  r jsonb;
begin
  select jsonb_build_object(
    'id', c.id, 'day', c.quest_date, 'created_at', c.created_at, 'is_own', c.user_id = uid,
    'title', private.completion_title(c.id, p_lang),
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
$function$;

CREATE OR REPLACE FUNCTION public.get_profile(p_user_id uuid, p_lang text DEFAULT 'de'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    -- Others see the home city, never where someone is travelling right now.
    'city_id', case when p.id = uid then p.city_id else coalesce(
      (select t.home_city_id from public.travel_mode t where t.user_id = p.id and t.enabled), p.city_id) end,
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
               private.completion_title(c.id, p_lang) as quest_title,
               c.photo_back_path, c.photo_front_path
        from public.quest_completions c join public.quests q on q.id = c.quest_id
        where c.user_id = p.id
          and (p.id = uid or (c.moderation_status = 'visible' and c.for_friends and private.post_is_open(c.created_at)))
          and not c.participant and c.moderation_status <> 'removed'
        order by c.created_at desc
        limit 12
      ) x
    ), '[]'::jsonb)
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_friends_map()
 RETURNS TABLE(completion_id uuid, user_id uuid, display_name text, avatar_path text, latitude double precision, longitude double precision, quest_date date, tier text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
      and c.moderation_status = 'visible' and c.for_friends
      and c.created_at <= now() - make_interval(hours => delay_hours)
      and c.created_at > now() - interval '90 days'
      and private.are_friends(uid, c.user_id)
      and not private.is_blocked(uid, c.user_id)
    order by c.created_at desc
    limit 300;
end;
$function$;

CREATE OR REPLACE FUNCTION private.pick_quest(p_user uuid, p_city text, p_tiers text[], p_exclude uuid[])
 RETURNS uuid
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  -- Compare completed and assigned tasks in the last six weeks. A neutral prior
  -- protects new users. Keep at least 60% weight for exploration.
  with history as materialized (
    select old.tier, old.duration_minutes <= 20 as short_task, old.latitude is null as anywhere,
           case when c.quest_id = old.id then 1.0 when c.quest_id is not null then -0.5 else -0.15 end score
    from public.daily_assignments a join public.quests old on old.id=a.main_quest_id
    left join public.quest_completions c on c.user_id=a.user_id and c.quest_date=a.quest_date and c.slot in ('main','easy')
    where a.user_id=p_user and a.quest_date between private.today()-42 and private.today()-1
  ), shown as materialized (
    -- The alternative only counts when it was rolled; before that nobody sees it.
    select s.quest_id, max(s.quest_date) as last_day
    from public.daily_assignments a
    cross join lateral (values (a.main_quest_id, a.quest_date),
                               (case when a.alt_rolls > 0 then a.easy_quest_id end, a.quest_date)) s(quest_id, quest_date)
    where a.user_id = p_user and s.quest_id is not null and a.quest_date < private.today()
      and a.quest_date > private.today() - private.cfg_int('quests.skip_pause_days', 7)
    group by s.quest_id
  )
  select q.id
  from public.quests q
  left join shown on shown.quest_id = q.id
  cross join lateral (
    select coalesce(sum(score),0)/(4+count(*)) as affinity from history h
    where h.tier=q.tier and (h.short_task=(q.duration_minutes<=20) or h.anywhere=(q.latitude is null))
  ) pref
  where q.active and not q.indoor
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
    -- Not shown lately comes first. If everything was shown, take the one from longest ago.
    coalesce(shown.last_day, '-infinity'::date),
    -ln(greatest(random(), 1e-9)) / (q.weight * greatest(0.6,1+pref.affinity*1.6))
  limit 1
$function$;

create function private.new_group_code()
returns text
language plpgsql volatile security definer set search_path = ''
as $$
declare
  letters text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    -- gen_random_uuid is a secure random source; 8 letters out of 32.
    select string_agg(substr(letters, 1 + (get_byte(decode(replace(gen_random_uuid()::text, '-', ''), 'hex'), 0) % 32), 1), '')
    into c from generate_series(1, 8);
    exit when not exists (select 1 from public.groups where code = c);
  end loop;
  return c;
end;
$$;

create function private.group_json(g public.groups, p_user uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'id', g.id, 'name', g.name, 'kind', g.kind, 'city_id', g.city_id,
    'joined', private.in_group(p_user, g.id),
    'is_owner', g.kind = 'private' and g.owner_id = p_user,
    'code', case when private.in_group(p_user, g.id) then g.code end,
    'members', (select count(*) from public.group_members m where m.group_id = g.id),
    'posts', case when private.in_group(p_user, g.id) then (
      select count(*) from public.completion_groups cg
      join public.quest_completions c on c.id = cg.completion_id
      where cg.group_id = g.id and private.can_view_completion(c.id)) else 0 end)
$$;

-- My groups first, then the city groups I could join.
create function public.get_groups()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := private.require_user();
begin
  return coalesce((
    select jsonb_agg(private.group_json(g, uid)
                     order by private.in_group(uid, g.id) desc, g.kind desc, g.created_at, g.name)
    from public.groups g
    where private.in_group(uid, g.id)
       or (g.kind = 'city' and g.city_id = (select city_id from public.profiles where id = uid))
  ), '[]'::jsonb);
end;
$$;

-- Members are listed for private groups only. In a city group people do not know each other.
create function public.get_group(p_group_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  g public.groups;
begin
  select * into g from public.groups where id = p_group_id;
  if g.id is null or not (private.in_group(uid, g.id) or g.kind = 'city') then
    raise exception 'GROUP_NOT_FOUND';
  end if;
  return private.group_json(g, uid) || jsonb_build_object('people', case when g.kind = 'private' then (
    select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'display_name', p.display_name,
      'username', p.username, 'avatar_path', p.avatar_path, 'is_owner', p.id = g.owner_id) order by m.joined_at), '[]'::jsonb)
    from public.group_members m join public.profiles p on p.id = m.user_id
    where m.group_id = g.id and not private.is_blocked(uid, p.id)) else '[]'::jsonb end);
end;
$$;

create function public.create_group(p_name text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  g public.groups;
begin
  perform 1 from public.profiles where id = uid and onboarding_completed_at is not null for update;
  if not found then raise exception 'FORBIDDEN'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 40 then raise exception 'GROUP_NAME'; end if;
  if (select count(*) from public.group_members where user_id = uid) >= private.cfg_int('groups.max_per_user', 20) then
    raise exception 'GROUP_LIMIT';
  end if;
  insert into public.groups (name, kind, code, owner_id)
  values (btrim(p_name), 'private', private.new_group_code(), uid) returning * into g;
  insert into public.group_members (group_id, user_id) values (g.id, uid);
  return private.group_json(g, uid);
end;
$$;

-- City groups are joined by id, private ones only with their code.
create function public.join_group(p_group_id uuid default null, p_code text default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  g public.groups;
begin
  perform 1 from public.profiles where id = uid and onboarding_completed_at is not null for update;
  if not found then raise exception 'FORBIDDEN'; end if;
  if p_code is not null then
    select * into g from public.groups
    where kind = 'private' and code = upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g')) for update;
  else
    select * into g from public.groups where kind = 'city' and id = p_group_id;
  end if;
  if g.id is null or (g.owner_id is not null and private.is_blocked(uid, g.owner_id)) then
    raise exception 'GROUP_NOT_FOUND';
  end if;
  if not private.in_group(uid, g.id) then
    if (select count(*) from public.group_members where user_id = uid) >= private.cfg_int('groups.max_per_user', 20) then
      raise exception 'GROUP_LIMIT';
    end if;
    if g.kind = 'private' and (select count(*) from public.group_members where group_id = g.id)
       >= private.cfg_int('groups.max_members', 50) then
      raise exception 'GROUP_FULL';
    end if;
    insert into public.group_members (group_id, user_id) values (g.id, uid);
  end if;
  return private.group_json(g, uid);
end;
$$;

create function public.leave_group(p_group_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_user();
begin
  delete from public.group_members where group_id = p_group_id and user_id = uid;
end;
$$;

create function public.rename_group(p_group_id uuid, p_name text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_user();
begin
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 40 then raise exception 'GROUP_NAME'; end if;
  update public.groups set name = btrim(p_name)
  where id = p_group_id and kind = 'private' and owner_id = uid;
  if not found then raise exception 'FORBIDDEN'; end if;
end;
$$;

-- Removing somebody also changes the code, so the old one does not let them back in.
create function public.remove_group_member(p_group_id uuid, p_user_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_user();
begin
  if p_user_id = uid or not exists (select 1 from public.groups
      where id = p_group_id and kind = 'private' and owner_id = uid) then
    raise exception 'FORBIDDEN';
  end if;
  delete from public.group_members where group_id = p_group_id and user_id = p_user_id;
  update public.groups set code = private.new_group_code() where id = p_group_id;
end;
$$;

-- Same columns as get_feed, so the app shows both with the same card.
create function public.get_group_feed(p_group_id uuid, p_lang text default 'de',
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
    and (c.user_id = uid or c.moderation_status = 'visible')
    and private.in_group(c.user_id, p_group_id)
    and not private.is_blocked(uid, c.user_id) and not private.is_banned(c.user_id)
    and (p_before is null or c.created_at < p_before)
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
end;
$$;

-- ---------- Rules ----------

create function private.rules_of(p_user uuid)
returns public.user_rules
language plpgsql security definer set search_path = ''
as $$
declare r public.user_rules;
begin
  insert into public.user_rules (user_id) values (p_user) on conflict do nothing;
  select * into r from public.user_rules where user_id = p_user;
  return r;
end;
$$;

create function private.rules_json(p_user uuid)
returns jsonb
language sql security definer set search_path = ''
as $$
  select jsonb_build_object('minutes', r.minutes, 'weekly_goal', r.weekly_goal, 'interests', to_jsonb(r.interests),
                            'lock_wanted', r.lock_wanted, 'nearby', r.nearby,
                            'openness', (select courage_level from public.profiles where id = p_user))
  from private.rules_of(p_user) r
$$;

create function public.get_my_rules()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  return private.rules_json(private.require_user());
end;
$$;

-- Only what is passed changes. New interests or openness count from tomorrow's quests on.
create function public.set_my_rules(p_minutes integer default null, p_weekly_goal integer default null,
  p_interests text[] default null, p_openness integer default null,
  p_lock_wanted boolean default null, p_nearby boolean default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_user();
begin
  if p_minutes not between 0 and 120 or p_weekly_goal not between 2 and 7 or p_openness not between 1 and 3
     or not (coalesce(p_interests, '{}') <@ array['music', 'food', 'art', 'sport', 'nature', 'party', 'free', 'creative']) then
    raise exception 'INVALID_VALUE';
  end if;
  perform private.rules_of(uid);
  update public.user_rules set
    minutes = coalesce(p_minutes, minutes),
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

-- ---------- Friends nearby ----------

create function public.set_nearby_position(p_latitude double precision, p_longitude double precision)
returns void
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_user();
begin
  if p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then raise exception 'INVALID_VALUE'; end if;
  delete from public.nearby_positions where seen_at < now() - interval '3 hours';
  if (private.rules_of(uid)).nearby then
    insert into public.nearby_positions (user_id, latitude, longitude, seen_at)
    values (uid, round(p_latitude::numeric, 2), round(p_longitude::numeric, 2), now())
    on conflict (user_id) do update set latitude = excluded.latitude, longitude = excluded.longitude, seen_at = now();
  end if;
end;
$$;

-- Yes or no, never who or where.
create function private.friend_nearby(p_user uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.nearby_positions me
    join public.nearby_positions other on other.user_id <> me.user_id
      and other.seen_at > now() - interval '3 hours'
    join public.user_rules r on r.user_id = other.user_id and r.nearby
    where me.user_id = p_user and me.seen_at > now() - interval '3 hours'
      and private.distance_m(me.latitude, me.longitude, other.latitude, other.longitude)
          <= private.cfg_int('nearby.radius_m', 3000)
      and private.are_friends(p_user, other.user_id)
      and not private.is_blocked(p_user, other.user_id)
      and not private.is_banned(other.user_id)
  )
$$;

-- ---------- Choosing quests ----------

create function private.pick_choice(p_user uuid, p_city text, p_date date, p_tiers text[], p_exclude uuid[],
                                    p_indoor boolean, p_company boolean, p_interests text[])
returns uuid
language sql volatile security definer set search_path = ''
as $$
  with shown as materialized (
    select s.id, max(d.quest_date) as last_day
    from public.daily_choices d
    cross join lateral unnest(array[d.city_quest_id, d.own_quest_id, d.brave_quest_id, d.friends_quest_id] || d.home_quest_ids) s(id)
    where d.user_id = p_user and s.id is not null and d.quest_date between p_date - 21 and p_date - 1
    group by s.id
  )
  select q.id
  from public.quests q left join shown on shown.id = q.id
  where q.active and q.tier = any (p_tiers)
    and q.indoor = p_indoor and q.needs_company = p_company
    and (q.city_id is null or q.city_id = p_city)
    and (q.starts_on is null or q.starts_on <= p_date) and (q.ends_on is null or q.ends_on >= p_date)
    and not (q.id = any (coalesce(p_exclude, '{}')))
  order by
    exists (select 1 from public.quest_completions c
            where c.user_id = p_user and c.quest_id = q.id and c.quest_date > p_date - 60),
    -- Small ones on weekdays, bigger ones on Saturday and Sunday.
    (coalesce(q.duration_minutes, 10) >= 30) is distinct from (extract(isodow from p_date) >= 6 and not p_indoor),
    coalesce(shown.last_day, '-infinity'::date),
    -ln(greatest(random(), 1e-9)) / (q.weight * case when q.interests && p_interests then 4 else 1 end)
  limit 1
$$;

-- The same quest for everybody in the city. The first person of the day draws it.
create function private.city_quest(p_city text, p_date date)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare picked uuid;
begin
  select quest_id into picked from public.city_days where city_id = p_city and quest_date = p_date;
  if found then return picked; end if;
  picked := private.scheduled_quest(p_date, 'main', p_city);
  if picked is null then
    select q.id into picked
    from public.quests q
    where q.active and not q.indoor and not q.needs_company and q.tier in ('easy', 'explore')
      and (q.city_id is null or q.city_id = p_city)
      and (q.starts_on is null or q.starts_on <= p_date) and (q.ends_on is null or q.ends_on >= p_date)
    order by
      exists (select 1 from public.city_days c where c.city_id = p_city and c.quest_id = q.id and c.quest_date > p_date - 60),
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

create function private.done_today(p_user uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer from public.quest_completions
  where user_id = p_user and quest_date = private.today() and not participant
$$;

create function private.choices_of(p_user uuid)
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
    brave_quest_id = excluded.brave_quest_id, friends_quest_id = null, bad_weather = false;
  return c;
end;
$$;

create function private.free_days_left(p_user uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select greatest(0, 7 - coalesce((select weekly_goal from public.user_rules where user_id = p_user), 5)
    - (select count(*) from public.daily_choices
       where user_id = p_user and free_day and quest_date >= private.week_start(private.today()))::integer)
$$;

create function private.sick_days_left(p_user uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select greatest(0, private.cfg_int('quests.sick_days_per_month', 3)
    - (select count(*) from public.daily_choices
       where user_id = p_user and sick and quest_date >= date_trunc('month', private.today())::date)::integer)
$$;

create function private.max_quests()
returns integer
language sql stable security definer set search_path = ''
as $$ select private.cfg_int('quests.max_per_day', 2) $$;

create function private.midnight(p_date date)
returns timestamptz
language sql stable set search_path = ''
as $$ select (p_date + 1)::timestamp at time zone 'Europe/Vienna' $$;

create function private.time_json(p_user uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'source', source, 'minutes', minutes,
                                               'starts_at', starts_at, 'ends_at', ends_at) order by starts_at), '[]'::jsonb)
  from public.time_credits where user_id = p_user and ends_at > now()
$$;

create function private.week_json(p_user uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'goal', coalesce((select weekly_goal from public.user_rules where user_id = p_user), 5),
    'done', (select count(*) from public.quest_completions
             where user_id = p_user and not participant and week_start = private.week_start(private.today())),
    'days', (select jsonb_agg(jsonb_build_object('date', g::date,
               'done', (select count(*) from public.quest_completions
                        where user_id = p_user and not participant and quest_date = g::date),
               'free', exists (select 1 from public.daily_choices
                               where user_id = p_user and quest_date = g::date and free_day),
               'sick', exists (select 1 from public.daily_choices
                               where user_id = p_user and quest_date = g::date and sick)) order by g)
             from generate_series(private.week_start(private.today())::timestamp,
                                  private.week_start(private.today())::timestamp + interval '6 days', interval '1 day') g))
$$;

create function private.card_json(p_user uuid, p_kind text, p_quest uuid, p_lang text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('kind', p_kind,
    'done', exists (select 1 from public.quest_completions c
                    where c.user_id = p_user and c.quest_id = p_quest and c.quest_date = private.today()),
    'quest', private.quest_json(p_quest, p_lang)
      || (select jsonb_build_object('indoor', q.indoor, 'needs_company', q.needs_company, 'interests', to_jsonb(q.interests))
          from public.quests q where q.id = p_quest))
$$;

create function private.choices_json(p_user uuid, p_lang text)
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
    'bad_weather', c.bad_weather, 'sick', c.sick, 'sick_left', private.sick_days_left(p_user),
    'free_day', c.free_day, 'free_left', private.free_days_left(p_user),
    'week', private.week_json(p_user), 'time', private.time_json(p_user),
    'rules', private.rules_json(p_user), 'test_mode', private.is_admin());
end;
$$;

-- Adds quests that can be done at home until there are p_count of them.
create function private.fill_home(p_user uuid, p_count integer)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  c public.daily_choices := private.choices_of(p_user);
  picked uuid;
begin
  while cardinality(c.home_quest_ids) < p_count loop
    picked := private.pick_choice(p_user, c.city_id, c.quest_date, array['easy', 'explore', 'social_light'],
                                  c.home_quest_ids, true, false, (private.rules_of(p_user)).interests);
    exit when picked is null;
    c.home_quest_ids := c.home_quest_ids || picked;
  end loop;
  update public.daily_choices set home_quest_ids = c.home_quest_ids
  where user_id = p_user and quest_date = c.quest_date;
end;
$$;

-- p_bad_weather comes from the phone, which looks up the forecast for the city.
create function public.get_choices(p_lang text default 'de', p_bad_weather boolean default null)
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
  -- With a friend: only when one is really around. Without anyone the card goes away again.
  if not c.friends_declined and not c.sick then
    if private.friend_nearby(uid) then
      if c.friends_quest_id is null then
        update public.daily_choices set friends_quest_id = private.pick_choice(uid, c.city_id, c.quest_date,
          array['easy', 'explore', 'social_light', 'brave'], null, false, true, (private.rules_of(uid)).interests)
        where user_id = uid and quest_date = c.quest_date;
      end if;
    elsif c.friends_quest_id is not null and not exists (select 1 from public.quest_completions x
        where x.user_id = uid and x.quest_date = c.quest_date and x.quest_id = c.friends_quest_id) then
      update public.daily_choices set friends_quest_id = null where user_id = uid and quest_date = c.quest_date;
    end if;
  end if;
  return private.choices_json(uid, p_lang);
end;
$$;

-- "Does not work today": the quest with friends disappears for the day. Costs nothing.
create function public.decline_friends_quest(p_lang text default 'de')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_user();
begin
  perform private.choices_of(uid);
  update public.daily_choices set friends_declined = true where user_id = uid and quest_date = private.today();
  return private.choices_json(uid, p_lang);
end;
$$;

create function public.set_sick_day(p_lang text default 'de')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  c public.daily_choices := private.choices_of(uid);
begin
  if not c.sick then
    if private.sick_days_left(uid) = 0 then raise exception 'NO_SICK_DAYS_LEFT'; end if;
    update public.daily_choices set sick = true where user_id = uid and quest_date = c.quest_date;
    perform private.fill_home(uid, 3);
  end if;
  return private.choices_json(uid, p_lang);
end;
$$;

create function public.take_free_day(p_lang text default 'de')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  c public.daily_choices := private.choices_of(uid);
  r public.user_rules := private.rules_of(uid);
begin
  if not c.free_day then
    if private.free_days_left(uid) = 0 then raise exception 'NO_FREE_DAYS_LEFT'; end if;
    if private.done_today(uid) > 0 then raise exception 'ALREADY_COMPLETED'; end if;
    update public.daily_choices set free_day = true where user_id = uid and quest_date = c.quest_date;
    insert into public.time_credits (user_id, quest_date, source, minutes, starts_at, ends_at)
    values (uid, c.quest_date, 'free', r.minutes, now(), private.midnight(c.quest_date));
  end if;
  return private.choices_json(uid, p_lang);
end;
$$;

-- ---------- Finishing a quest or an event ----------

create function private.save_visit(p_user uuid, p_quest uuid, p_slot text, p_back text, p_front text,
  p_latitude double precision, p_longitude double precision, p_district text, p_verified boolean,
  p_for_friends boolean, p_groups uuid[], p_event_title text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  d date := private.today();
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
    photo_front_path, location_verified, xp_awarded, for_friends, city_id, event_title)
  values (p_user, p_quest, p_slot, d, private.week_start(d), p_back, p_front, p_verified, 0,
          coalesce(p_for_friends, true), prof.city_id, p_event_title)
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
    current_streak = case when last_completed_on = d then current_streak
                          when last_completed_on = d - 1 then current_streak + 1 else 1 end,
    longest_streak = greatest(longest_streak, case when last_completed_on = d - 1 then current_streak + 1 else 1 end),
    last_completed_on = d
  where id = p_user;
  -- The invitation counts once the invited person has done a quest.
  update public.referrals set rewarded_at = now() where invitee_id = p_user and rewarded_at is null;
  return new_id;
end;
$$;

-- Different places in a city, about 100 metres apart.
create function private.places_in(p_user uuid, p_city text)
returns integer
language sql stable security definer set search_path = ''
as $$
  select count(distinct (p.latitude, p.longitude))::integer
  from public.completion_places p
  join public.quest_completions c on c.id = p.completion_id
  join public.quests q on q.id = c.quest_id
  where p.user_id = p_user and c.moderation_status <> 'removed'
    and coalesce(c.city_id, q.city_id, (select city_id from public.profiles where id = p_user)) = p_city
$$;

create function private.visit_result(p_user uuid, p_id uuid, p_lang text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'completion_id', c.id, 'title', private.completion_title(c.id, p_lang),
    'time', (select jsonb_build_object('minutes', t.minutes, 'starts_at', t.starts_at, 'ends_at', t.ends_at, 'source', t.source)
             from public.time_credits t where t.completion_id = c.id),
    'week', private.week_json(p_user), 'done', private.done_today(p_user), 'max', private.max_quests(),
    'city_id', c.city_id, 'places', private.places_in(p_user, c.city_id),
    'on_map', exists (select 1 from public.completion_places p where p.completion_id = c.id),
    'invite_code', (select invite_code from public.profiles where id = p_user))
  from public.quest_completions c where c.id = p_id
$$;

-- p_away: the phone compared the position with the home address, which never leaves the phone.
create function public.complete_choice(p_quest_id uuid, p_photo_back_path text, p_photo_front_path text,
  p_latitude double precision default null, p_longitude double precision default null,
  p_accuracy_m double precision default null, p_district_id text default null, p_away boolean default false,
  p_for_friends boolean default true, p_group_ids uuid[] default null, p_tagged_user_ids uuid[] default null,
  p_lang text default 'de')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  c public.daily_choices;
  q public.quests;
  r public.user_rules := private.rules_of(uid);
  id uuid;
  tagged uuid;
begin
  -- Locks the profile, so two quick taps cannot count twice.
  c := private.choices_of(uid);
  select * into q from public.quests where quests.id = p_quest_id;
  if q.id is null or not (q.id = any (array[c.city_quest_id, c.own_quest_id, c.brave_quest_id, c.friends_quest_id] || c.home_quest_ids)) then
    raise exception 'QUEST_NOT_ASSIGNED';
  end if;
  if exists (select 1 from public.quest_completions x where x.user_id = uid and x.quest_date = c.quest_date and x.quest_id = q.id) then
    raise exception 'ALREADY_COMPLETED';
  end if;
  if private.done_today(uid) >= private.max_quests() then raise exception 'DAY_FULL'; end if;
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
    p_district_id, q.latitude is not null, p_for_friends, p_group_ids, null);
  insert into public.time_credits (user_id, quest_date, source, minutes, completion_id, starts_at, ends_at)
  values (uid, c.quest_date, 'quest', r.minutes, id, now(), private.midnight(c.quest_date));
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

-- Going to an event is a quest too. The time starts when the event is over
-- and stays until the end of the next day. Without an end it lasts two hours.
create function public.complete_event(p_title text, p_starts_at timestamptz, p_ends_at timestamptz,
  p_photo_back_path text, p_photo_front_path text,
  p_latitude double precision default null, p_longitude double precision default null,
  p_district_id text default null, p_away boolean default false,
  p_for_friends boolean default true, p_group_ids uuid[] default null, p_lang text default 'de')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  c public.daily_choices := private.choices_of(uid);
  r public.user_rules := private.rules_of(uid);
  over timestamptz := coalesce(p_ends_at, p_starts_at + interval '2 hours');
  title text := left(btrim(coalesce(p_title, '')), 120);
  id uuid;
begin
  if title = '' or p_starts_at is null or p_starts_at > now() + interval '1 hour'
     or over < now() - interval '1 hour' or over < p_starts_at or over > p_starts_at + interval '24 hours' then
    raise exception 'EVENT_NOT_NOW';
  end if;
  if exists (select 1 from public.quest_completions x where x.user_id = uid and x.quest_date = c.quest_date and x.event_title = title) then
    raise exception 'ALREADY_COMPLETED';
  end if;
  if private.done_today(uid) >= private.max_quests() then raise exception 'DAY_FULL'; end if;
  if not private.is_admin() then
    if p_latitude is null or p_longitude is null then raise exception 'LOCATION_REQUIRED'; end if;
    if not coalesce(p_away, false) then raise exception 'TOO_CLOSE_TO_HOME'; end if;
  end if;
  id := private.save_visit(uid, (select q.id from public.quests q where q.slug = 'event-visit'), 'event',
    p_photo_back_path, p_photo_front_path, p_latitude, p_longitude, p_district_id, false,
    p_for_friends, p_group_ids, title);
  over := greatest(over, now());
  insert into public.time_credits (user_id, quest_date, source, minutes, completion_id, starts_at, ends_at)
  values (uid, c.quest_date, 'event', r.minutes, id, over,
          private.midnight((over at time zone 'Europe/Vienna')::date + 1));
  return private.visit_result(uid, id, p_lang);
end;
$$;

-- ---------- Map with photos ----------

-- Only for the owner. Old versions keep using get_my_map.
create function public.get_photo_map(p_lang text default 'de')
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := private.require_user();
begin
  return jsonb_build_object(
    'city_id', (select city_id from public.profiles where id = uid),
    'places_in_city', private.places_in(uid, (select city_id from public.profiles where id = uid)),
    'places', coalesce((
      select jsonb_agg(jsonb_build_object('completion_id', c.id, 'latitude', p.latitude, 'longitude', p.longitude,
        'day', c.quest_date, 'title', private.completion_title(c.id, p_lang), 'photo', c.photo_back_path) order by c.created_at desc)
      from public.completion_places p join public.quest_completions c on c.id = p.completion_id
      where p.user_id = uid and c.moderation_status <> 'removed'), '[]'::jsonb));
end;
$$;

-- Admins can start their day again for testing.
create function public.admin_reset_choices()
returns void
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_user();
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  delete from public.quest_completions where user_id = uid and quest_date = private.today();
  delete from public.time_credits where user_id = uid and quest_date = private.today();
  delete from public.daily_choices where user_id = uid and quest_date = private.today();
end;
$$;

-- New functions: signed-in people only; helpers are for the database itself.
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('get_groups', 'get_group', 'create_group', 'join_group', 'leave_group',
      'rename_group', 'remove_group_member', 'get_group_feed', 'get_my_rules', 'set_my_rules', 'set_nearby_position',
      'get_choices', 'decline_friends_quest', 'set_sick_day', 'take_free_day', 'complete_choice', 'complete_event',
      'get_photo_map', 'admin_reset_choices')
  loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname in ('completion_title', 'after_member_left', 'in_group', 'shares_group_post',
      'new_group_code', 'group_json', 'rules_of', 'rules_json', 'friend_nearby', 'pick_choice', 'city_quest', 'done_today',
      'choices_of', 'free_days_left', 'sick_days_left', 'max_quests', 'midnight', 'time_json', 'week_json', 'card_json',
      'choices_json', 'fill_home', 'save_visit', 'visit_result', 'places_in')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;
