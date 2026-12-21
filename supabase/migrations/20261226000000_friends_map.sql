-- The map stops being a fog of war. It shows places on a normal map:
-- your own, and the places of friends who chose to share theirs.
--
-- Sharing is opt-in. Nothing is shared until the person says yes during profile
-- setup or later in the settings, and switching it off hides everything again
-- right away because friends read the current setting, not a copy.
-- Places are never live: a place only shows up after a delay (24 hours by default,
-- admins can change `map.share_delay_hours`). Coordinates are already rounded to
-- about 100 m when they are stored.

-- 1. The choice -----------------------------------------------------------

create table public.place_sharing (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  enabled boolean not null default false,
  decided_at timestamptz not null default now()
);
alter table public.place_sharing enable row level security;
create policy "own sharing choice" on public.place_sharing
  for select to authenticated using (user_id = auth.uid());
-- No insert or update policy: the choice is written by set_place_sharing() only.

create function public.set_place_sharing(p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare uid uuid := private.require_user();
begin
  insert into public.place_sharing (user_id, enabled, decided_at)
  values (uid, p_enabled, now())
  on conflict (user_id) do update set enabled = excluded.enabled, decided_at = now();
end;
$$;

-- enabled: current choice. decided: the person has been asked at least once.
create function public.get_place_sharing()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'enabled', coalesce((select s.enabled from public.place_sharing s where s.user_id = auth.uid()), false),
    'decided', exists (select 1 from public.place_sharing s where s.user_id = auth.uid())
  );
$$;

-- 2. Places of friends ----------------------------------------------------

insert into public.app_config (key, value, description) values
  ('map.share_delay_hours', '24',
   'Map: hours before a friend''s place shows up for others. Keeps places from being live.')
on conflict (key) do nothing;

create function public.get_friends_map()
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
           cp.latitude, cp.longitude, c.quest_date, q.tier::text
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

revoke all on function public.set_place_sharing(boolean), public.get_place_sharing(),
  public.get_friends_map() from public, anon;
grant execute on function public.set_place_sharing(boolean), public.get_place_sharing(),
  public.get_friends_map() to authenticated;

-- 3. The fog settings are no longer used ----------------------------------

delete from public.app_config where key in ('map.cell_size_m', 'map.reveal_radius_cells');
