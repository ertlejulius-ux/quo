-- Events that members suggest. They stay invisible to others until the team approves them.
-- Also: the last seven days of your own quest photos for the profile.

create table public.event_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  city_id text not null check (city_id ~ '^[a-z_]{2,40}$'),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  starts_at timestamptz not null,
  place text check (place is null or char_length(place) <= 120),
  url text check (url is null or (url ~ '^https://' and char_length(url) <= 500)),
  kind text not null default 'culture' check (kind in ('campus','music','film','culture','market')),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index event_submissions_city_time on public.event_submissions (city_id, starts_at) where status = 'approved';
create index event_submissions_pending on public.event_submissions (created_at) where status = 'pending';

alter table public.event_submissions enable row level security;
-- Approved events are public to signed-in members; your own you always see; staff sees all.
create policy event_submissions_read on public.event_submissions for select to authenticated
  using (status = 'approved' or user_id = (select auth.uid()) or private.is_staff());
-- No direct writes: everything goes through the functions below.
revoke insert, update, delete on public.event_submissions from authenticated, anon;

create function public.submit_event(
  p_city text, p_title text, p_starts_at timestamptz, p_place text, p_url text, p_kind text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  new_id uuid;
begin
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

create function public.admin_review_event(p_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'FORBIDDEN'; end if;
  update public.event_submissions
     set status = case when p_approve then 'approved' else 'rejected' end,
         reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  perform private.audit(case when p_approve then 'event_approve' else 'event_reject' end, p_id::text);
end $$;

create function public.get_recent_photos(p_days int default 7)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'day', c.quest_date, 'back', c.photo_back_path, 'front', c.photo_front_path
  ) order by c.quest_date desc, c.created_at desc), '[]'::jsonb)
  from public.quest_completions c
  where c.user_id = private.require_user() and c.moderation_status = 'visible'
    and c.quest_date > private.today() - greatest(1, least(coalesce(p_days, 7), 31));
$$;

revoke all on function public.submit_event(text, text, timestamptz, text, text, text) from public, anon;
revoke all on function public.admin_review_event(uuid, boolean) from public, anon;
revoke all on function public.get_recent_photos(int) from public, anon;
grant execute on function public.submit_event(text, text, timestamptz, text, text, text) to authenticated;
grant execute on function public.admin_review_event(uuid, boolean) to authenticated;
grant execute on function public.get_recent_photos(int) to authenticated;
