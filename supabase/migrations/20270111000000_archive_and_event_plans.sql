-- Photos can be archived or deleted by their owner. The quest still counts: week, time and
-- free days stay as they are. Friends can see that someone goes to an event, if that person wants.

-- 1. Photos ----------------------------------------------------------------------

alter table public.quest_completions drop constraint quest_completions_moderation_status_check;
alter table public.quest_completions add constraint quest_completions_moderation_status_check
  check (moderation_status in ('visible', 'under_review', 'removed', 'archived', 'deleted'));

-- Photo files that have to go. The app removes them right away; if that was cut off, it finds them here.
create table private.deleted_files (
  name text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index deleted_files_user on private.deleted_files (user_id);
alter table private.deleted_files enable row level security;
revoke all on private.deleted_files from public, anon, authenticated;

create function private.photo_shown(p_status text)
returns boolean language sql immutable set search_path = '' as $$
  select p_status not in ('removed', 'archived', 'deleted')
$$;
revoke all on function private.photo_shown(text) from public, anon, authenticated;

-- Out of the feed, the map, the profile and the week in photos. Only the owner finds it in the archive.
create function public.archive_photo(p_id uuid, p_archived boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  now_is text;
begin
  select moderation_status into now_is from public.quest_completions
  where id = p_id and user_id = uid and not participant for update;
  if now_is is null or now_is in ('removed', 'deleted') then raise exception 'NOT_FOUND'; end if;
  if now_is = 'under_review' then raise exception 'PHOTO_UNDER_REVIEW'; end if;
  update public.quest_completions
  set moderation_status = case when p_archived then 'archived' else 'visible' end where id = p_id;
end;
$$;

-- Gone for good, with its place, comments and likes. Returns the files the app has to remove.
create function public.delete_photo(p_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  c public.quest_completions;
begin
  select * into c from public.quest_completions where id = p_id and user_id = uid and not participant for update;
  if c.id is null or c.moderation_status in ('removed', 'deleted') then raise exception 'NOT_FOUND'; end if;
  -- Someone reported it. It is already hidden from everyone, but the team has to see it first.
  if c.moderation_status = 'under_review' then raise exception 'PHOTO_UNDER_REVIEW'; end if;

  insert into private.deleted_files (name, user_id)
  select n, uid from unnest(array[c.photo_back_path, c.photo_front_path]) n where n <> ''
  on conflict (name) do nothing;
  update public.quest_completions
  set moderation_status = 'deleted', photo_back_path = '', photo_front_path = '', for_friends = false where id = p_id;
  delete from public.completion_places where completion_id = p_id;
  delete from public.completion_groups where completion_id = p_id;
  delete from public.completion_tags where completion_id = p_id;
  delete from public.selfie_replies where completion_id = p_id;
  delete from public.reactions where completion_id = p_id;
  delete from public.comments where completion_id = p_id;
  delete from public.notifications where data ->> 'completion_id' = p_id::text;
  return to_jsonb(array[c.photo_back_path, c.photo_front_path]);
end;
$$;

create function public.get_archived_photos()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'day', c.quest_date, 'created_at', c.created_at,
    'back', c.photo_back_path, 'front', c.photo_front_path) order by c.created_at desc), '[]'::jsonb)
  from public.quest_completions c
  where c.user_id = private.require_user() and c.moderation_status = 'archived'
$$;

-- The owner's own pages. Everyone else only ever sees 'visible', so nothing changes there.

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
    and not c.participant and private.photo_shown(c.moderation_status)
    and not private.is_banned(c.user_id)
    and private.post_is_open(c.created_at)
    and (p_before is null or c.created_at < p_before)
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$function$;

CREATE OR REPLACE FUNCTION public.get_group_feed(p_group_id uuid, p_lang text DEFAULT 'de'::text, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 20)
 RETURNS TABLE(completion_id uuid, user_id uuid, username text, display_name text, avatar_path text, quest_title text, tier text, xp_awarded integer, location_verified boolean, photo_back_path text, photo_front_path text, created_at timestamp with time zone, flame_count integer, i_reacted boolean, comment_count integer, is_own boolean, tagged_users jsonb, streak integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    and not c.participant and private.photo_shown(c.moderation_status)
    and (c.user_id = uid or (c.moderation_status = 'visible' and c.created_at <= now()
         - private.group_delay((select g.kind from public.groups g where g.id = p_group_id))))
    and private.in_group(c.user_id, p_group_id)
    and not private.is_blocked(uid, c.user_id) and not private.is_banned(c.user_id)
    and (p_before is null or c.created_at < p_before)
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_photos(p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
    select c.id, c.quest_date as day, c.created_at, c.photo_back_path as back, c.photo_front_path as front
    from public.quest_completions c
    where c.user_id = private.require_user() and private.photo_shown(c.moderation_status)
      and (p_before is null or c.created_at < p_before)
    order by c.created_at desc
    limit least(greatest(coalesce(p_limit, 30), 1), 60)
  ) x
$function$;

CREATE OR REPLACE FUNCTION public.get_photo_map(p_lang text DEFAULT 'de'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid := private.require_user();
begin
  return jsonb_build_object(
    'city_id', (select city_id from public.profiles where id = uid),
    'places_in_city', private.places_in(uid, (select city_id from public.profiles where id = uid)),
    'places', coalesce((
      select jsonb_agg(jsonb_build_object('completion_id', c.id, 'latitude', p.latitude, 'longitude', p.longitude,
        'day', c.quest_date, 'title', private.completion_title(c.id, p_lang), 'photo', c.photo_back_path) order by c.created_at desc)
      from public.completion_places p join public.quest_completions c on c.id = p.completion_id
      where p.user_id = uid and private.photo_shown(c.moderation_status)), '[]'::jsonb));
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
          and not c.participant and private.photo_shown(c.moderation_status)
        order by c.created_at desc
        limit 12
      ) x
    ), '[]'::jsonb)
  );
end;
$function$;

CREATE OR REPLACE FUNCTION private.places_in(p_user uuid, p_city text)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select count(distinct (p.latitude, p.longitude))::integer
  from public.completion_places p
  join public.quest_completions c on c.id = p.completion_id
  join public.quests q on q.id = c.quest_id
  where p.user_id = p_user and private.photo_shown(c.moderation_status)
    and coalesce(c.city_id, q.city_id, (select city_id from public.profiles where id = p_user)) = p_city
$function$;

-- The quest still counts for the week, only the photo and its place are left out.
CREATE OR REPLACE FUNCTION public.get_week_review(p_week date DEFAULT NULL::date, p_lang text DEFAULT 'de'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := private.require_user();
  monday date := private.week_start(coalesce(p_week, private.today()));
begin
  return (
    select jsonb_build_object(
      'week', monday,
      'quests', count(*),
      'days', count(distinct c.quest_date),
      'places', count(distinct (p.latitude, p.longitude)) filter (where p.completion_id is not null and private.photo_shown(c.moderation_status)),
      'photos', coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'day', c.quest_date, 'back', c.photo_back_path,
                  'title', private.completion_title(c.id, p_lang)) order by c.created_at)
                  filter (where private.photo_shown(c.moderation_status)), '[]'::jsonb))
    from public.quest_completions c
    left join public.completion_places p on p.completion_id = c.id
    where c.user_id = uid and not c.participant and c.week_start = monday and c.moderation_status <> 'removed'
  );
end;
$function$;

-- The owner can open an archived photo.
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
    'id', c.id, 'day', c.quest_date, 'created_at', c.created_at, 'is_own', c.user_id = uid, 'archived', c.moderation_status = 'archived',
    'title', private.completion_title(c.id, p_lang),
    'back', c.photo_back_path, 'front', c.photo_front_path)
  into r
  from public.quest_completions c
  where c.id = p_id and c.moderation_status not in ('removed', 'deleted')
    and (c.user_id = uid
         or (private.can_view_completion(c.id) and not private.is_blocked(uid, c.user_id)
             and not private.is_banned(c.user_id)));
  if r is null then
    raise exception 'NOT_FOUND';
  end if;
  return r;
end;
$function$;

-- Closing a report never brings back a photo that its owner put away.
CREATE OR REPLACE FUNCTION public.admin_resolve_reports(p_target_type text, p_target_id uuid, p_action text, p_ban_days integer DEFAULT NULL::integer, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    where id = p_target_id and moderation_status not in ('archived', 'deleted');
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
$function$;

CREATE OR REPLACE FUNCTION public.admin_list_reports(p_status text DEFAULT 'open'::text, p_limit integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
                 where c.id = r.target_id and c.moderation_status <> 'deleted')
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
$function$;

-- Files whose removal was cut off come up here at once, other leftovers after four days.
CREATE OR REPLACE FUNCTION public.my_loose_photos()
 RETURNS SETOF text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid := private.require_user();
begin
  return query
  select o.name::text from storage.objects o
  join private.deleted_files d on d.name = o.name and d.user_id = uid
  where o.bucket_id = 'proofs'
  union
  (select o.name::text from storage.objects o
  where o.bucket_id = 'proofs' and (storage.foldername(o.name))[1] = uid::text
    and o.created_at < now() - interval '4 days'
    and not exists (select 1 from public.quest_completions c
                    where c.user_id = uid and o.name in (c.photo_back_path, c.photo_front_path))
  limit 100);
end;
$function$;

-- 2. Who goes to an event ---------------------------------------------------------
-- Events come from public calendars and are not stored here. A plan is the day or time and the
-- title of the event, and only for people who want their friends to see it.

create table public.event_plans (
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_key text not null check (char_length(event_key) between 3 and 300),
  starts_at timestamptz not null,
  primary key (user_id, event_key)
);
create index event_plans_start on public.event_plans (starts_at);
alter table public.event_plans enable row level security;
revoke all on public.event_plans from public, anon, authenticated;

create function public.share_event_plan(p_key text, p_starts_at timestamptz)
returns void
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := private.require_user();
begin
  delete from public.event_plans where starts_at < now() - interval '1 day'; -- over: nobody needs it
  if p_key is null or p_starts_at is null or p_starts_at < now() - interval '1 day'
     or p_starts_at > now() + interval '60 days' or char_length(p_key) not between 3 and 300
     or (select count(*) from public.event_plans where user_id = uid and event_key <> p_key) >= 30 then
    raise exception 'INVALID_VALUE';
  end if;
  insert into public.event_plans (user_id, event_key, starts_at) values (uid, p_key, p_starts_at)
  on conflict (user_id, event_key) do update set starts_at = excluded.starts_at;
end;
$$;

create function public.unshare_event_plan(p_key text)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.event_plans where user_id = private.require_user() and event_key = p_key
$$;

create function public.get_friend_plans()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('key', e.event_key, 'user_id', p.id,
    'display_name', p.display_name, 'avatar_path', p.avatar_path) order by p.display_name), '[]'::jsonb)
  from public.event_plans e
  join public.profiles p on p.id = e.user_id
  where e.starts_at > now() - interval '1 day' and private.are_friends(private.require_user(), e.user_id)
    and not private.is_blocked(auth.uid(), e.user_id) and not private.is_banned(e.user_id)
$$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('archive_photo', 'delete_photo', 'get_archived_photos',
      'share_event_plan', 'unshare_event_plan', 'get_friend_plans')
  loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
