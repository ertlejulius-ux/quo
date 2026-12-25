-- Events the server collects every night from big public sources (see
-- supabase/functions/collect-events). The app reads them through get_city_events.
-- Sources that need no server stay in the app (src/api/calendars.ts).

create table public.city_events (
  source text not null,
  external_id text not null check (char_length(external_id) <= 200),
  city_id text not null check (city_id ~ '^[a-z_]{2,40}$'),
  title text not null check (char_length(title) between 1 and 200),
  starts_at timestamptz not null,
  ends_at timestamptz,
  day_only boolean not null default false,        -- no time known
  place text check (place is null or char_length(place) <= 160),
  url text check (url is null or (url ~ '^https://' and char_length(url) <= 600)),
  kind text not null default 'culture' check (kind in ('campus', 'music', 'party', 'film', 'culture', 'market', 'sport')),
  primary key (source, external_id)
);
create index city_events_city_time on public.city_events (city_id, starts_at);

-- One row per source: on or off, and how the last run went.
create table public.event_sources (
  id text primary key,
  city_id text not null,
  name text not null,
  home text not null,
  enabled boolean not null default true,
  every_hours int not null default 12 check (every_hours between 1 and 168),
  priority int not null default 5,                -- the same event twice: the smaller number wins
  checked_at timestamptz,
  ok_at timestamptz,
  event_count int,
  error text
);

-- Sources that list events one by one: what has been read already.
create table public.event_source_items (
  source text not null,
  item_id text not null check (char_length(item_id) <= 200),
  fetched_at timestamptz not null default now(),
  primary key (source, item_id)
);

-- Only the server function writes and reads these directly.
alter table public.city_events enable row level security;
alter table public.event_sources enable row level security;
alter table public.event_source_items enable row level security;
revoke all on public.city_events, public.event_sources, public.event_source_items from anon, authenticated;

insert into public.event_sources (id, city_id, name, home, enabled, every_hours, priority) values
  ('wien_erleben', 'vienna', 'Stadt Wien (CC BY 4.0)', 'https://www.wien.gv.at/veranstaltungen', true, 12, 1),
  ('ticketmaster_vienna', 'vienna', 'Ticketmaster', 'https://www.ticketmaster.at', true, 12, 2),
  ('ticketmaster_graz', 'graz', 'Ticketmaster', 'https://www.ticketmaster.at', true, 12, 2),
  -- Off until the people who run this calendar have said yes.
  ('graz_kalender', 'graz', 'FOMO Graz Kalender', 'https://graz-kalender.at', false, 12, 3);

-- ---------- What the app reads ----------

create function public.get_city_events(p_city text)
returns table (source text, source_name text, source_home text, title text, starts_at timestamptz,
  ends_at timestamptz, day_only boolean, place text, url text, kind text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_user();
  return query
  select x.source, x.source_name, x.source_home, x.title, x.starts_at, x.ends_at, x.day_only, x.place, x.url, x.kind
  from (
    -- The same event in two sources: keep the better one.
    select distinct on (regexp_replace(lower(e.title), '[^[:alnum:]]', '', 'g'), date_trunc('hour', e.starts_at))
      e.source, s.name as source_name, s.home as source_home, e.title, e.starts_at, e.ends_at, e.day_only, e.place, e.url, e.kind
    from public.city_events e join public.event_sources s on s.id = e.source and s.enabled
    where e.city_id = p_city
      and e.starts_at < now() + interval '15 days'
      and (e.starts_at > now() - interval '6 hours' or e.ends_at > now()
        or (e.day_only and (e.starts_at at time zone 'Europe/Vienna')::date >= (now() at time zone 'Europe/Vienna')::date))
    order by regexp_replace(lower(e.title), '[^[:alnum:]]', '', 'g'), date_trunc('hour', e.starts_at), s.priority
  ) x
  order by x.starts_at
  limit 900;
end $$;
revoke all on function public.get_city_events(text) from public, anon;
grant execute on function public.get_city_events(text) to authenticated;

-- ---------- Admin: which sources run ----------

create function public.admin_event_sources()
returns setof public.event_sources
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_staff();
  return query select * from public.event_sources order by city_id, priority;
end $$;

create function public.admin_set_event_source(p_id text, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.event_sources set enabled = p_enabled, checked_at = null where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  perform private.audit('event_source', p_id, jsonb_build_object('enabled', p_enabled));
end $$;

revoke all on function public.admin_event_sources() from public, anon;
revoke all on function public.admin_set_event_source(text, boolean) from public, anon;
grant execute on function public.admin_event_sources() to authenticated;
grant execute on function public.admin_set_event_source(text, boolean) to authenticated;

-- ---------- The nightly run ----------

-- The timer and the function share a random word, made here. Nobody has to type it anywhere.
create table private.collector (secret text not null);
insert into private.collector values (replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));

create function public.collector_secret_ok(p_secret text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.collector where secret = p_secret)
$$;
revoke all on function public.collector_secret_ok(text) from public, anon, authenticated;
grant execute on function public.collector_secret_ok(text) to service_role;

-- Every ten minutes one source that is due. Skipped where the timer is not available (tests).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
    create extension if not exists pg_cron;
    perform cron.schedule('obliko-collect-events', '*/10 * * * *', $job$
      select net.http_post(
        url := 'https://ipjgdaclexijydxkgpdm.supabase.co/functions/v1/collect-events',
        headers := jsonb_build_object('content-type', 'application/json', 'x-collector-secret', (select secret from private.collector)),
        body := '{}'::jsonb,
        timeout_milliseconds := 60000)
    $job$);
  end if;
end $$;

-- ---------- Suggestions from members ----------

alter table public.event_submissions drop constraint if exists event_submissions_kind_check;
alter table public.event_submissions add constraint event_submissions_kind_check
  check (kind in ('campus', 'music', 'party', 'film', 'culture', 'market', 'sport'));
update public.feature_flags set enabled = true where key = 'own_events';
