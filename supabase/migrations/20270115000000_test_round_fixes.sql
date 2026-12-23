-- Fixes from the test round: friends, reports, bans, photos, quests, admin.

-- ---------- Settings ----------
update public.app_config set value = '3' where key = 'quests.rolls_per_day' and value = '1';
update public.app_config set value = '"https://ertlejulius-ux.github.io/obliko/invite.html?c="'
where key = 'share.invite_base_url' and value::text like '%example.com%';

-- ---------- Accounts without a name ----------
update public.profiles set display_name = username
where onboarding_completed_at is not null and btrim(coalesce(display_name, '')) = '';
alter table public.profiles add constraint profiles_named_when_onboarded
  check (onboarding_completed_at is null or btrim(coalesce(display_name, '')) <> '');
delete from public.friendships f using public.profiles p
where f.status = 'pending' and p.id = f.requester_id and p.onboarding_completed_at is null;

-- A finished sign-up: someone under 18 never gets this far.
create function private.require_member()
returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare uid uuid := private.require_user();
begin
  if not exists (select 1 from public.profiles where id = uid and onboarding_completed_at is not null) then
    raise exception 'ONBOARDING_INCOMPLETE';
  end if;
  return uid;
end;
$$;
revoke execute on function private.require_member() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.send_friend_request(p_user_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_member();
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

  if (select count(*) from public.notifications n
      where n.actor_id = uid and n.type = 'friend_request' and n.created_at > now() - interval '1 day')
     >= private.cfg_int('friends.requests_per_day', 50) then
    raise exception 'RATE_LIMIT';
  end if;
  insert into public.friendships (requester_id, addressee_id) values (uid, p_user_id) on conflict do nothing;
  if found then return 'request_sent'; end if;
  -- Both asked at the same moment: the other request is there now, accept it.
  update public.friendships set status = 'accepted', responded_at = now()
  where requester_id = p_user_id and addressee_id = uid and status = 'pending';
  return case when private.are_friends(uid, p_user_id) then 'friends' else 'request_sent' end;
end;
$$;

-- Asking again and again shows one entry in the bell, not many.
CREATE OR REPLACE FUNCTION private.on_friendship_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    delete from public.notifications
    where user_id = new.addressee_id and actor_id = new.requester_id and type = 'friend_request';
    perform private.notify(new.addressee_id, 'friend_request', new.requester_id,
                           jsonb_build_object('friendship_id', new.id));
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'accepted' then
    perform private.notify(new.requester_id, 'friend_accepted', new.addressee_id, '{}'::jsonb);
  end if;
  return new;
end;
$$;

-- Only the secret invite code makes friends at once. A username only sends a request.
CREATE OR REPLACE FUNCTION public.redeem_invite(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_member();
  me public.profiles;
  inviter public.profiles;
  code text := ltrim(btrim(coalesce(p_code, '')), '@');
  by_code boolean;
begin
  perform private.require_feature('invites');
  select * into me from public.profiles where id = uid;

  select * into inviter from public.profiles
  where (invite_code = upper(code) or username = lower(code))
    and onboarding_completed_at is not null and not private.is_banned(id)
  order by (invite_code = upper(code)) desc
  limit 1;
  if not found or inviter.id = uid or private.is_blocked(uid, inviter.id) then
    raise exception 'INVALID_INVITE_CODE';
  end if;
  by_code := inviter.invite_code = upper(code);
  if not by_code then
    return jsonb_build_object('inviter_id', inviter.id, 'display_name', inviter.display_name,
      'username', inviter.username, 'reward_xp', 0, 'status', public.send_friend_request(inviter.id));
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
    'reward_xp', private.cfg_int('referral.invitee_xp', 50),
    'status', 'friends'
  );
end;
$$;
CREATE OR REPLACE FUNCTION public.search_users(p_query text)
 RETURNS TABLE(id uuid, username text, display_name text, friendship_status text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  select p.id, p.username, p.display_name,
    (select case
       when f.status = 'accepted' then 'friends'
       when f.requester_id = auth.uid() then 'request_sent'
       else 'request_received' end
     from public.friendships f
     where (f.requester_id = auth.uid() and f.addressee_id = p.id)
        or (f.requester_id = p.id and f.addressee_id = auth.uid())) as friendship_status
  from public.profiles p
  where char_length(ltrim(btrim(p_query), '@')) >= 2
    and not private.is_banned(auth.uid())
    and exists (select 1 from public.profiles me where me.id = auth.uid() and me.onboarding_completed_at is not null)
    and p.username like lower(ltrim(btrim(replace(replace(p_query, '%', ''), '_', '\_')), '@')) || '%'
    and p.id <> auth.uid()
    and p.onboarding_completed_at is not null
    and not private.is_blocked(auth.uid(), p.id) and not private.is_banned(p.id)
  order by p.username
  limit 20
$$;

-- Whoever a group owner blocks is out of the owner's groups.
delete from public.group_members m using public.groups g, public.blocks b
where g.id = m.group_id and g.kind = 'private' and b.blocker_id = g.owner_id and b.blocked_id = m.user_id;
CREATE OR REPLACE FUNCTION public.block_user(p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_user();
begin
  if p_user_id = uid then
    raise exception 'CANNOT_BLOCK_SELF';
  end if;
  perform public.remove_friend(p_user_id);
  insert into public.blocks (blocker_id, blocked_id) values (uid, p_user_id)
  on conflict do nothing;
  with gone as (
    delete from public.group_members m using public.groups g
    where g.id = m.group_id and g.kind = 'private' and g.owner_id = uid and m.user_id = p_user_id
    returning m.group_id
  )
  update public.groups set code = private.new_group_code() where id in (select group_id from gone);
end;
$$;
CREATE OR REPLACE FUNCTION private.group_json(g groups, p_user uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  select jsonb_build_object(
    'id', g.id, 'name', g.name, 'kind', g.kind, 'city_id', g.city_id,
    'joined', private.in_group(p_user, g.id),
    'is_owner', g.kind = 'private' and g.owner_id = p_user,
    'code', case when private.in_group(p_user, g.id) then g.code end,
    'members', (select count(*) from public.group_members m where m.group_id = g.id),
    'posts', case when private.in_group(p_user, g.id) then (
      -- The same photos the group feed shows.
      select count(*) from public.completion_groups cg
      join public.quest_completions c on c.id = cg.completion_id
      where cg.group_id = g.id and private.post_is_open(c.created_at) and not c.participant
        and private.photo_shown(c.moderation_status)
        and (c.user_id = p_user or (c.moderation_status = 'visible' and c.created_at <= now() - private.group_delay(g.kind)))
        and private.in_group(c.user_id, g.id)
        and not private.is_blocked(p_user, c.user_id) and not private.is_banned(c.user_id)) else 0 end)
$$;
CREATE OR REPLACE FUNCTION public.get_my_progress()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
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
                             where n.user_id = uid and n.read_at is null
                               and (n.actor_id is null or not private.is_blocked(uid, n.actor_id))),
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
CREATE OR REPLACE FUNCTION private.can_view_completion(p_completion_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  select exists (
    select 1 from public.quest_completions c
    where c.id = p_completion_id and not c.participant
      and (c.user_id = auth.uid()
           or (c.moderation_status = 'visible' and private.post_is_open(c.created_at) and not private.is_banned(auth.uid())
               and ((c.for_friends and private.are_friends(auth.uid(), c.user_id))
                    or private.shares_group_post(auth.uid(), c.id, c.user_id))))
  )
$$;
CREATE OR REPLACE FUNCTION private.can_view_proof(p_object_name text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  select exists (
    select 1 from public.quest_completions c
    where (c.photo_back_path = p_object_name or c.photo_front_path = p_object_name)
      and c.moderation_status = 'visible'
      and not private.is_banned(auth.uid())
      and private.post_is_open(c.created_at)
      and ((c.for_friends and private.are_friends(auth.uid(), c.user_id))
           or private.shares_group_post(auth.uid(), c.id, c.user_id))
  )
$$;
CREATE OR REPLACE FUNCTION public.get_feed(p_lang text DEFAULT 'de'::text, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 20)
 RETURNS TABLE(completion_id uuid, user_id uuid, username text, display_name text, avatar_path text, quest_title text, tier text, xp_awarded integer, location_verified boolean, photo_back_path text, photo_front_path text, created_at timestamp with time zone, flame_count integer, i_reacted boolean, comment_count integer, is_own boolean, tagged_users jsonb, streak integer, note text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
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
         private.effective_streak(p.current_streak, p.last_completed_on, p.streak_freezes), c.note
  from public.quest_completions c
  join public.profiles p on p.id = c.user_id
  join public.quests q on q.id = c.quest_id
  where (c.user_id = auth.uid()
         or (c.moderation_status = 'visible' and c.for_friends and private.are_friends(auth.uid(), c.user_id)))
    and not c.participant and private.photo_shown(c.moderation_status)
    and not private.is_banned(c.user_id) and not private.is_banned(auth.uid())
    and private.post_is_open(c.created_at)
    and (p_before is null or c.created_at < p_before)
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;

drop policy "update own profile" on public.profiles;
create policy "update own profile" on public.profiles for update to authenticated
  using (id = auth.uid() and not private.is_banned(auth.uid())) with check (id = auth.uid());
drop policy "avatars: upload into own folder" on storage.objects;
create policy "avatars: upload into own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and not private.is_banned(auth.uid()));
drop policy "proofs: upload into own folder" on storage.objects;
create policy "proofs: upload into own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text and not private.is_banned(auth.uid()));

-- A photo of a post cannot be taken away and put back as another one.
create function private.proof_in_use(p_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.quest_completions c where p_name in (c.photo_back_path, c.photo_front_path)) $$;
revoke execute on function private.proof_in_use(text) from public, anon;
grant execute on function private.proof_in_use(text) to authenticated;
drop policy "proofs: delete own" on storage.objects;
create policy "proofs: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text and not private.proof_in_use(name));

-- The team only sees photos that a report is about.
create function private.staff_may_see(p_completion uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_staff() and exists (
    select 1 from public.quest_completions c
    where c.id = p_completion and (
      exists (select 1 from public.reports r where r.target_type = 'completion' and r.target_id = c.id)
      or exists (select 1 from public.reports r join public.comments m on m.id = r.target_id
                 where r.target_type = 'comment' and m.completion_id = c.id)
      or (c.moderation_status = 'visible'
          and (c.for_friends or exists (select 1 from public.completion_groups g where g.completion_id = c.id))
          and exists (select 1 from public.reports r where r.target_type = 'user' and r.target_id = c.user_id and r.status = 'open'))))
$$;
create function private.staff_may_see_proof(p_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.quest_completions c
                 where p_name in (c.photo_back_path, c.photo_front_path) and private.staff_may_see(c.id))
$$;
revoke execute on function private.staff_may_see(uuid), private.staff_may_see_proof(text) from public, anon;
grant execute on function private.staff_may_see(uuid), private.staff_may_see_proof(text) to authenticated;
drop policy "proofs: staff read" on storage.objects;
create policy "proofs: staff read" on storage.objects for select to authenticated
  using (bucket_id = 'proofs' and private.staff_may_see_proof(name));

CREATE OR REPLACE FUNCTION public.admin_get_user(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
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
               case when private.staff_may_see(c.id) then c.photo_back_path end as photo_back_path,
               case when private.staff_may_see(c.id) then c.photo_front_path end as photo_front_path,
               private.completion_title(c.id, 'de') as quest_title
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

-- Reading a post's row directly (with its exact time) and who is tagged: only you and your friends.
-- People from a shared group get what get_group_feed and get_completion give them.
create function private.can_read_post_row(p_completion uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.can_view_completion(p_completion) and exists (
    select 1 from public.quest_completions c
    where c.id = p_completion and (c.user_id = auth.uid() or (c.for_friends and private.are_friends(auth.uid(), c.user_id))))
$$;
revoke execute on function private.can_read_post_row(uuid) from public, anon;
grant execute on function private.can_read_post_row(uuid) to authenticated;
drop policy "read own and friends completions" on public.quest_completions;
create policy "read own and friends completions" on public.quest_completions for select to authenticated
  using (private.can_read_post_row(id));
drop policy "read tags of visible completions" on public.completion_tags;
create policy "read tags of visible completions" on public.completion_tags for select to authenticated
  using (private.can_read_post_row(completion_id));

CREATE OR REPLACE FUNCTION public.get_completion(p_id uuid, p_lang text DEFAULT 'de'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_user();
  r jsonb;
begin
  select jsonb_build_object(
    'id', c.id, 'day', c.quest_date, 'city', c.city_id,
    -- Strangers from a city group learn the day, not the time.
    'created_at', case when c.user_id = uid or (c.for_friends and private.are_friends(uid, c.user_id))
                         or not exists (select 1 from public.completion_groups cg join public.groups g on g.id = cg.group_id
                                        where cg.completion_id = c.id and g.kind = 'city')
                       then c.created_at
                       else date_trunc('day', c.created_at at time zone 'Europe/Vienna') at time zone 'Europe/Vienna' end,
    'time_hidden', not (c.user_id = uid or (c.for_friends and private.are_friends(uid, c.user_id)))
      and exists (select 1 from public.completion_groups cg join public.groups g on g.id = cg.group_id
                  where cg.completion_id = c.id and g.kind = 'city'), 'is_own', c.user_id = uid, 'archived', c.moderation_status = 'archived',
    'title', private.completion_title(c.id, p_lang), 'note', c.note,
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
$$;
CREATE OR REPLACE FUNCTION public.get_week_review(p_week date DEFAULT NULL::date, p_lang text DEFAULT 'de'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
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
      'photos', coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'day', c.quest_date, 'city', c.city_id, 'back', c.photo_back_path,
                  'title', private.completion_title(c.id, p_lang)) order by c.created_at)
                  filter (where private.photo_shown(c.moderation_status)), '[]'::jsonb))
    from public.quest_completions c
    left join public.completion_places p on p.completion_id = c.id
    where c.user_id = uid and not c.participant and c.week_start = monday and c.moderation_status <> 'removed'
  );
end;
$$;
CREATE OR REPLACE FUNCTION public.get_group_feed(p_group_id uuid, p_lang text DEFAULT 'de'::text, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 20)
 RETURNS TABLE(completion_id uuid, user_id uuid, username text, display_name text, avatar_path text, quest_title text, tier text, xp_awarded integer, location_verified boolean, photo_back_path text, photo_front_path text, created_at timestamp with time zone, flame_count integer, i_reacted boolean, comment_count integer, is_own boolean, tagged_users jsonb, streak integer, note text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
declare uid uuid := private.require_user();
begin
  if not private.in_group(uid, p_group_id) then raise exception 'GROUP_NOT_FOUND'; end if;
  return query
  select c.id, p.id, p.username, p.display_name, p.avatar_path,
         private.completion_title(c.id, p_lang), q.tier, c.xp_awarded, c.location_verified,
         c.photo_back_path, c.photo_front_path, v.shown_at,
         (select count(*)::integer from public.reactions r where r.completion_id = c.id),
         exists (select 1 from public.reactions r where r.completion_id = c.id and r.user_id = uid),
         (select count(*)::integer from public.comments cm
          where cm.completion_id = c.id and cm.moderation_status = 'visible'
            and not private.is_blocked(uid, cm.user_id)),
         -- Names of tagged friends stay out of groups: they did not choose this audience.
         c.user_id = uid, '[]'::jsonb, 0, c.note
  from (
    -- In a city group the time of others is only the day. The tiny offset keeps their order,
    -- so "load more" still works.
    select x.id, case when k.kind = 'city' and x.user_id <> uid then
             (date_trunc('day', x.created_at at time zone 'Europe/Vienna') at time zone 'Europe/Vienna')
             + row_number() over (partition by date_trunc('day', x.created_at at time zone 'Europe/Vienna') order by x.created_at, x.id)
               * interval '1 microsecond'
           else x.created_at end as shown_at
    from public.completion_groups cg
    join public.quest_completions x on x.id = cg.completion_id
    join public.groups k on k.id = cg.group_id
    where cg.group_id = p_group_id and private.post_is_open(x.created_at)
      and not x.participant and private.photo_shown(x.moderation_status)
      and (x.user_id = uid or (x.moderation_status = 'visible' and x.created_at <= now() - private.group_delay(k.kind)))
      and private.in_group(x.user_id, p_group_id)
      and not private.is_blocked(uid, x.user_id) and not private.is_banned(x.user_id)
  ) v
  join public.quest_completions c on c.id = v.id
  join public.profiles p on p.id = c.user_id
  join public.quests q on q.id = c.quest_id
  where p_before is null or v.shown_at < p_before
  order by v.shown_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
end;
$$;

-- A second report of the same thing reaches the team again. It does not hide it again.
CREATE OR REPLACE FUNCTION public.report_content(p_target_type text, p_target_id uuid, p_reason text, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_user();
  seen text;
begin
  if p_target_type = 'completion' then
    if not private.can_view_completion(p_target_id) then
      raise exception 'NOT_FOUND';
    end if;
    select status into seen from public.reports where reporter_id = uid and target_type = p_target_type and target_id = p_target_id;
    if seen is null then
      update public.quest_completions set moderation_status = 'under_review'
      where id = p_target_id and moderation_status = 'visible' and user_id <> uid;
    end if;
  elsif p_target_type = 'comment' then
    if not exists (select 1 from public.comments cm
                   where cm.id = p_target_id and private.can_view_completion(cm.completion_id)) then
      raise exception 'NOT_FOUND';
    end if;
    select status into seen from public.reports where reporter_id = uid and target_type = p_target_type and target_id = p_target_id;
    if seen is null then
      update public.comments set moderation_status = 'under_review'
      where id = p_target_id and moderation_status = 'visible' and user_id <> uid;
    end if;
  elsif p_target_type = 'user' then
    if p_target_id = uid or not exists (select 1 from public.profiles where id = p_target_id) then
      raise exception 'NOT_FOUND';
    end if;
  else
    raise exception 'INVALID_TARGET';
  end if;

  insert into public.reports (reporter_id, target_type, target_id, reason, note)
  values (uid, p_target_type, p_target_id, p_reason, nullif(btrim(p_note), ''))
  on conflict (reporter_id, target_type, target_id) do update
    set status = 'open', reason = excluded.reason, note = excluded.note, created_at = now()
    where public.reports.status <> 'open';
end;
$$;

-- Comments: the server sets the time, and there is a limit per hour.
create function private.before_comment()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null then
    new.created_at := now();
    if (select count(*) from public.comments c where c.user_id = new.user_id and c.created_at > now() - interval '1 hour')
       >= private.cfg_int('comments.per_hour', 60) then
      raise exception 'TOO_MANY_COMMENTS';
    end if;
  end if;
  return new;
end;
$$;
create trigger comments_limit before insert on public.comments
  for each row execute function private.before_comment();

-- A deleted comment leaves nothing behind in the bell.
create function private.after_comment_delete()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.notifications where type = 'comment' and data ->> 'comment_id' = old.id::text;
  return old;
end;
$$;
create trigger comments_cleanup after delete on public.comments
  for each row execute function private.after_comment_delete();
delete from public.notifications n where n.type = 'comment'
  and not exists (select 1 from public.comments c where c.id::text = n.data ->> 'comment_id');

-- Friends nearby: a position at most every ten minutes and 40 a day, so nobody can
-- probe where a friend is. The limit stays when the sharing is switched off and on.
create table private.nearby_limits (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  last_at timestamptz not null,
  day date not null,
  uses integer not null
);
CREATE OR REPLACE FUNCTION public.set_nearby_position(p_latitude double precision, p_longitude double precision)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_user();
  l private.nearby_limits;
begin
  if p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then raise exception 'INVALID_VALUE'; end if;
  delete from public.nearby_positions where seen_at < now() - interval '3 hours';
  if (private.rules_of(uid)).nearby then
    select * into l from private.nearby_limits where user_id = uid for update;
    if l.user_id is not null and (l.last_at > now() - interval '10 minutes' or (l.day = private.today() and l.uses >= 40)) then
      return;
    end if;
    insert into private.nearby_limits (user_id, last_at, day, uses) values (uid, now(), private.today(), 1)
    on conflict (user_id) do update set last_at = now(), day = excluded.day,
      uses = case when private.nearby_limits.day = excluded.day then private.nearby_limits.uses + 1 else 1 end;
    insert into public.nearby_positions (user_id, latitude, longitude, seen_at)
    values (uid, round(p_latitude::numeric, 2), round(p_longitude::numeric, 2), now())
    on conflict (user_id) do update set latitude = excluded.latitude, longitude = excluded.longitude, seen_at = now();
  end if;
end;
$$;

-- Is there still a quest of these levels that is new to this person?
create function private.brave_tiers(p_user uuid, p_city text, p_date date)
returns text[]
language plpgsql stable security definer set search_path = ''
as $$
declare lvl smallint := (select coalesce(courage_level, 1) from public.profiles where id = p_user);
begin
  if lvl = 1 then return array['social_light']; end if;
  if lvl = 2 then return array['social_light', 'brave']; end if;
  -- "Open" people: the braver ones, plus the lighter ones once those are used up.
  if exists (select 1 from public.quests q
             where q.active and q.tier = 'brave' and not q.indoor and not q.needs_company
               and (q.city_id is null or q.city_id = p_city)
               and private.task_of(q.id) not in (
                 select private.task_of(c.quest_id) from public.quest_completions c
                 where c.user_id = p_user and c.quest_id is not null and c.quest_date > p_date - 60)
               and private.task_of(q.id) not in (
                 select private.task_of(x) from public.daily_choices d
                 cross join lateral unnest(d.offered || array[d.brave_quest_id]) x
                 where d.user_id = p_user and x is not null and d.quest_date between p_date - 21 and p_date)) then
    return array['brave'];
  end if;
  return array['social_light', 'brave'];
end;
$$;
revoke execute on function private.brave_tiers(uuid, text, date) from public, anon, authenticated;
CREATE OR REPLACE FUNCTION private.choices_of(p_user uuid)
 RETURNS daily_choices
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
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
  -- What was there before stays valid for photos that are still on their way.
  c.offered := array(select distinct x from unnest(coalesce(c.offered, '{}') || c.home_quest_ids
    || array[c.city_quest_id, c.own_quest_id, c.brave_quest_id, c.friends_quest_id]) x where x is not null);
  c.friends_quest_id := null;
  c.city_quest_id := private.city_quest(prof.city_id, d);
  -- Just done that one: this person gets another instead. It is shown as "for you".
  if exists (select 1 from public.quest_completions x
             where x.user_id = p_user and x.quest_id is not null and x.quest_date > d - 60 and x.quest_date < d
               and private.task_of(x.quest_id) = private.task_of(c.city_quest_id)) then
    c.city_quest_id := coalesce(private.pick_choice(p_user, prof.city_id, d, array['easy', 'explore'],
                                                    array[c.city_quest_id], false, false, r.interests), c.city_quest_id);
  end if;
  c.own_quest_id := private.pick_choice(p_user, prof.city_id, d, array['easy', 'explore'],
                                        array[c.city_quest_id], false, false, r.interests);
  brave := private.brave_tiers(p_user, prof.city_id, d);
  c.brave_quest_id := private.pick_choice(p_user, prof.city_id, d, brave,
                                          array[c.city_quest_id, c.own_quest_id], false, false, r.interests);
  if c.city_quest_id is null and c.own_quest_id is null then raise exception 'NO_QUESTS_AVAILABLE'; end if;
  insert into public.daily_choices select c.*
  on conflict (user_id, quest_date) do update set
    city_id = excluded.city_id, city_quest_id = excluded.city_quest_id, own_quest_id = excluded.own_quest_id,
    brave_quest_id = excluded.brave_quest_id, friends_quest_id = null, bad_weather = false,
    offered = excluded.offered;
  return c;
end;
$$;
CREATE OR REPLACE FUNCTION private.choices_json_base(p_user uuid, p_lang text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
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
      (case when c.city_quest_id = (select cd.quest_id from public.city_days cd
                  where cd.city_id = c.city_id and cd.quest_date = c.quest_date) then 'city' else 'own' end, c.city_quest_id, 11), ('own', c.own_quest_id, 12), ('brave', c.brave_quest_id, 13)
    ) v(kind, id, pos)
    where v.id is not null
      and (not c.sick or exists (select 1 from public.quest_completions d
                                 where d.user_id = p_user and d.quest_id = v.id and d.quest_date = c.quest_date))
  ) x
  where exists (select 1 from public.quests q where q.id = x.id);
  return jsonb_build_object(
    'date', c.quest_date, 'city_id', c.city_id, 'cards', cards,
    'done', private.done_today(p_user), 'max', private.max_quests(),
    'month', (select count(distinct quest_date) from public.quest_completions
              where user_id = p_user and not participant and quest_date >= date_trunc('month', c.quest_date)::date),
    'bad_weather', c.bad_weather, 'dark', private.is_dark(c.city_id), 'sick', c.sick, 'sick_left', private.sick_days_left(p_user),
    'free_day', c.free_day, 'free_left', private.free_days_left(p_user),
    'week', private.week_json(p_user), 'time', private.time_json(p_user),
    'rules', private.rules_json(p_user), 'test_mode', private.skips_rules());
end;
$$;
CREATE OR REPLACE FUNCTION public.roll_choice(p_lang text DEFAULT 'de'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_user();
  c public.daily_choices := private.choices_of(uid);
  liked text[] := (private.rules_of(uid)).interests;
  finished uuid[];
  old uuid;
  picked uuid;
  slot text;
begin
  select * into c from public.daily_choices where user_id = uid and quest_date = c.quest_date for update;
  if private.done_today(uid) >= private.max_quests() then raise exception 'DAY_FULL'; end if;
  if private.rolls_left(uid) < 1 then raise exception 'NO_REROLLS_LEFT'; end if;
  finished := array(select x.quest_id from public.quest_completions x
                    where x.user_id = uid and x.quest_date = c.quest_date and x.quest_id is not null);
  -- In the dark or in bad weather the card for home is on screen, not the braver one.
  if c.sick or (c.own_quest_id = any (finished) and exists (select 1 from unnest(c.home_quest_ids) h where not (h = any (finished)))) then
    slot := 'home';
    select h.id into old from unnest(c.home_quest_ids) with ordinality h(id, pos)
    where not (h.id = any (finished)) order by h.pos limit 1;
  elsif c.own_quest_id is null or not (c.own_quest_id = any (finished)) then
    slot := 'own'; old := c.own_quest_id;
  else
    slot := 'brave'; old := c.brave_quest_id;
  end if;
  picked := private.pick_choice(uid, c.city_id, c.quest_date,
    case slot when 'brave' then private.brave_tiers(uid, c.city_id, c.quest_date) else array['easy', 'explore', 'social_light'] end,
    null, slot = 'home', false, liked);
  if picked is null then raise exception 'NO_QUESTS_AVAILABLE'; end if;
  update public.daily_choices set
    rolls = coalesce(rolls, 0) + 1,
    offered = array(select distinct x from unnest(offered || array[old, picked]) x where x is not null),
    own_quest_id = case when slot = 'own' then picked else own_quest_id end,
    brave_quest_id = case when slot = 'brave' then picked else brave_quest_id end,
    home_quest_ids = case when slot = 'home' then
      case when old is null then home_quest_ids || picked else array_replace(home_quest_ids, old, picked) end else home_quest_ids end
  where user_id = uid and quest_date = c.quest_date;
  return private.choices_json(uid, p_lang) || jsonb_build_object('rolled', picked);
end;
$$;
CREATE OR REPLACE FUNCTION public.get_choices(p_lang text DEFAULT 'de'::text, p_bad_weather boolean DEFAULT NULL::boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_user();
  c public.daily_choices := private.choices_of(uid);
begin
  if p_bad_weather and not c.bad_weather then
    update public.daily_choices set bad_weather = true where user_id = uid and quest_date = c.quest_date;
    perform private.fill_home(uid, 1);
  end if;
  -- Nobody has to go out at night to open their apps.
  if private.is_dark(c.city_id) then perform private.fill_home(uid, 1); end if;
  -- With a friend: only when one is really around. Without anyone the card goes away again.
  if not c.friends_declined and not c.sick then
    if private.friend_nearby(uid) then
      if c.friends_quest_id is null then
        update public.daily_choices set friends_quest_id = private.pick_choice(uid, c.city_id, c.quest_date,
          array['easy', 'explore', 'social_light', 'brave'], null, false, true, (private.rules_of(uid)).interests)
        where user_id = uid and quest_date = c.quest_date;
        update public.daily_choices set offered = offered || friends_quest_id
        where user_id = uid and quest_date = c.quest_date and friends_quest_id is not null;
      end if;
    elsif c.friends_quest_id is not null and not exists (select 1 from public.quest_completions x
        where x.user_id = uid and x.quest_date = c.quest_date and x.quest_id = c.friends_quest_id) then
      update public.daily_choices set friends_quest_id = null where user_id = uid and quest_date = c.quest_date;
    end if;
  end if;
  -- It got light and the weather is fine: the quest for home goes away again.
  select * into c from public.daily_choices where user_id = uid and quest_date = c.quest_date;
  if not c.sick and not c.bad_weather and not private.is_dark(c.city_id) and cardinality(c.home_quest_ids) > 0 then
    update public.daily_choices d set
      offered = d.offered || d.home_quest_ids,
      home_quest_ids = coalesce((select array_agg(h) from unnest(d.home_quest_ids) h
        where exists (select 1 from public.quest_completions x
                      where x.user_id = uid and x.quest_date = d.quest_date and x.quest_id = h)), '{}')
    where d.user_id = uid and d.quest_date = c.quest_date;
  end if;
  return private.choices_json(uid, p_lang);
end;
$$;
CREATE OR REPLACE FUNCTION public.complete_choice(p_quest_id uuid, p_photo_back_path text, p_photo_front_path text, p_latitude double precision DEFAULT NULL::double precision, p_longitude double precision DEFAULT NULL::double precision, p_accuracy_m double precision DEFAULT NULL::double precision, p_district_id text DEFAULT NULL::text, p_away boolean DEFAULT false, p_for_friends boolean DEFAULT true, p_group_ids uuid[] DEFAULT NULL::uuid[], p_tagged_user_ids uuid[] DEFAULT NULL::uuid[], p_lang text DEFAULT 'de'::text, p_done_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_client_id uuid DEFAULT NULL::uuid, p_note text DEFAULT NULL::text, p_title text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_user();
  at timestamptz := private.done_at(p_done_at);
  c public.daily_choices;
  y public.daily_choices; -- yesterday, for photos sent just after midnight
  q public.quests;
  r public.user_rules := private.rules_of(uid);
  id uuid;
  visit uuid;
  tagged uuid;
  own text := private.clean_text(p_title, 60);
begin
  c := private.choices_on(uid, (at at time zone 'Europe/Vienna')::date);
  -- Sent twice because the first answer got lost.
  select x.id into id from public.quest_completions x where x.user_id = uid and x.client_id = p_client_id;
  if id is not null then return private.visit_result(uid, id, p_lang); end if;
  if (at at time zone 'Europe/Vienna')::time < time '03:00' then
    select * into y from public.daily_choices where user_id = uid and quest_date = c.quest_date - 1;
  end if;
  if p_title is not null then
    if own is null then raise exception 'TITLE_REQUIRED'; end if;
    if not private.skips_rules() and greatest(coalesce(c.rolls, 0), coalesce(y.rolls, 0)) < private.cfg_int('quests.rolls_per_day', 3) then raise exception 'QUEST_NOT_ASSIGNED'; end if;
    select * into q from public.quests where slug = 'own-quest';
  else
    select * into q from public.quests where quests.id = p_quest_id;
  end if;
  if q.id is null or own is null and not coalesce(q.id = any (array[c.city_quest_id, c.own_quest_id, c.brave_quest_id, c.friends_quest_id,
       y.city_quest_id, y.own_quest_id, y.brave_quest_id, y.friends_quest_id] || c.home_quest_ids || c.offered
       || coalesce(y.home_quest_ids, '{}') || coalesce(y.offered, '{}')), false) then
    raise exception 'QUEST_NOT_ASSIGNED';
  end if;
  if own is null and exists (select 1 from public.quest_completions x where x.user_id = uid and x.quest_date = c.quest_date and x.quest_id = q.id) then
    raise exception 'ALREADY_COMPLETED';
  end if;
  if private.done_on(uid, c.quest_date) >= private.max_quests() then raise exception 'DAY_FULL'; end if;
  if not q.indoor and not private.skips_rules() then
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
  id := private.save_visit(uid, q.id, case when own is null then 'pick' else 'own' end, p_photo_back_path, p_photo_front_path,
    case when q.indoor then null else p_latitude end, case when q.indoor then null else p_longitude end,
    p_district_id, q.latitude is not null, p_for_friends, p_group_ids, own, c.quest_date, p_client_id);
  visit := id;
  update public.quest_completions x set note = private.clean_text(p_note, 140) where x.id = visit;
  insert into public.time_credits (id, user_id, quest_date, source, minutes, completion_id, starts_at, ends_at)
  values (coalesce(p_client_id, gen_random_uuid()), uid, c.quest_date, 'quest', r.minutes, id, at, private.midnight(c.quest_date));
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
CREATE OR REPLACE FUNCTION public.complete_event(p_title text, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone, p_photo_back_path text, p_photo_front_path text, p_latitude double precision DEFAULT NULL::double precision, p_longitude double precision DEFAULT NULL::double precision, p_district_id text DEFAULT NULL::text, p_away boolean DEFAULT false, p_for_friends boolean DEFAULT true, p_group_ids uuid[] DEFAULT NULL::uuid[], p_lang text DEFAULT 'de'::text, p_done_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_client_id uuid DEFAULT NULL::uuid, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_user();
  at timestamptz := private.done_at(p_done_at);
  c public.daily_choices := private.choices_on(uid, (at at time zone 'Europe/Vienna')::date);
  r public.user_rules := private.rules_of(uid);
  over timestamptz := coalesce(p_ends_at, p_starts_at + interval '2 hours');
  title text := left(btrim(coalesce(p_title, '')), 120);
  id uuid;
  visit uuid;
begin
  select x.id into id from public.quest_completions x where x.user_id = uid and x.client_id = p_client_id;
  if id is not null then return private.visit_result(uid, id, p_lang); end if;
  if title = '' or p_starts_at is null or p_starts_at > at + interval '1 hour'
     or over < at - interval '1 hour' or over < p_starts_at or over > p_starts_at + interval '31 days' then
    raise exception 'EVENT_NOT_NOW';
  end if;
  -- Once per day, and a single evening only once, also across midnight.
  if exists (select 1 from public.quest_completions x where x.user_id = uid and x.event_title = title
             and (x.quest_date = c.quest_date or (over <= p_starts_at + interval '24 hours' and x.created_at >= p_starts_at - interval '1 hour'))) then
    raise exception 'ALREADY_COMPLETED';
  end if;
  if private.done_on(uid, c.quest_date) >= private.max_quests() then raise exception 'DAY_FULL'; end if;
  if not private.skips_rules() then
    if p_latitude is null or p_longitude is null then raise exception 'LOCATION_REQUIRED'; end if;
    if not coalesce(p_away, false) then raise exception 'TOO_CLOSE_TO_HOME'; end if;
  end if;
  id := private.save_visit(uid, (select q.id from public.quests q where q.slug = 'event-visit'), 'event',
    p_photo_back_path, p_photo_front_path, p_latitude, p_longitude, p_district_id, false,
    p_for_friends, p_group_ids, title, c.quest_date, p_client_id);
  visit := id;
  update public.quest_completions x set note = private.clean_text(p_note, 140) where x.id = visit;
  -- A festival over several days: the minutes start now, not when it ends.
  if over > p_starts_at + interval '24 hours' then over := at; end if;
  over := greatest(over, at);
  insert into public.time_credits (id, user_id, quest_date, source, minutes, completion_id, starts_at, ends_at)
  values (coalesce(p_client_id, gen_random_uuid()), uid, c.quest_date, 'event', r.minutes, id, over,
          private.midnight((over at time zone 'Europe/Vienna')::date + 1));
  return private.visit_result(uid, id, p_lang);
end;
$$;
CREATE OR REPLACE FUNCTION public.admin_set_role(p_user_id uuid, p_role text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid := private.require_admin();
begin
  if p_user_id = uid then
    raise exception 'CANNOT_CHANGE_OWN_ROLE';
  end if;
  if p_role is null or p_role in ('', 'none') then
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
CREATE OR REPLACE FUNCTION public.admin_schedule_quest(p_quest_date date, p_slot text, p_quest_id uuid, p_city_id text DEFAULT NULL::text, p_note text DEFAULT NULL::text, p_apply_now boolean DEFAULT false)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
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
      -- The quest for everyone in the city, for new and for open days.
      insert into public.city_days (city_id, quest_date, quest_id)
      select c.id, v_date, p_quest_id from public.cities c where p_city_id is null or c.id = p_city_id
      on conflict (city_id, quest_date) do update set quest_id = excluded.quest_id;
      update public.daily_choices d set city_quest_id = p_quest_id,
        offered = case when d.city_quest_id is null then d.offered else d.offered || d.city_quest_id end
      where d.quest_date = v_date and (p_city_id is null or d.city_id = p_city_id)
        and not exists (select 1 from public.quest_completions x
                        where x.user_id = d.user_id and x.quest_date = v_date and x.quest_id = d.city_quest_id);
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
CREATE OR REPLACE FUNCTION public.admin_set_quest_active(p_quest_id uuid, p_active boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
begin
  perform private.require_admin();
  update public.quests set active = p_active where id = p_quest_id;
  if not p_active then
    -- Nobody gets it any more, also not those who open the app later today.
    delete from public.city_days where quest_id = p_quest_id and quest_date >= private.today();
    update public.daily_choices d set
      city_quest_id = case when d.city_quest_id = p_quest_id then private.city_quest(d.city_id, d.quest_date) else d.city_quest_id end,
      own_quest_id = case when d.own_quest_id = p_quest_id then private.pick_choice(d.user_id, d.city_id, d.quest_date,
        array['easy', 'explore'], array[p_quest_id], false, false, (private.rules_of(d.user_id)).interests) else d.own_quest_id end,
      brave_quest_id = case when d.brave_quest_id = p_quest_id then private.pick_choice(d.user_id, d.city_id, d.quest_date,
        private.brave_tiers(d.user_id, d.city_id, d.quest_date), array[p_quest_id], false, false, (private.rules_of(d.user_id)).interests) else d.brave_quest_id end,
      friends_quest_id = nullif(d.friends_quest_id, p_quest_id),
      home_quest_ids = array_remove(d.home_quest_ids, p_quest_id)
    where d.quest_date = private.today()
      and p_quest_id = any (array[d.city_quest_id, d.own_quest_id, d.brave_quest_id, d.friends_quest_id] || d.home_quest_ids)
      and not exists (select 1 from public.quest_completions x
                      where x.user_id = d.user_id and x.quest_date = d.quest_date and x.quest_id = p_quest_id);
  end if;
  perform private.audit('set_quest_active', p_quest_id::text, jsonb_build_object('active', p_active));
end;
$$;
CREATE OR REPLACE FUNCTION public.admin_upsert_quest(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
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
  if p ? 'place' then
    update public.quests set place = nullif(btrim(p ->> 'place'), '') where id = qid;
  end if;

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

-- The app has to know which events are done, so it does not offer them twice.
CREATE OR REPLACE FUNCTION private.choices_json(p_user uuid, p_lang text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
  select b.day || jsonb_build_object(
    'rolls_left', private.rolls_left(p_user),
    'events', coalesce((select jsonb_agg(jsonb_build_object('title', e.event_title, 'day', e.quest_date, 'at', e.created_at))
      from public.quest_completions e
      where e.user_id = p_user and e.event_title is not null and e.quest_date >= private.today() - 31), '[]'),
    'cards', coalesce((
      select jsonb_agg(jsonb_set(x.card, '{quest,question}', coalesce(to_jsonb(private.question_for((x.card #>> '{quest,id}')::uuid, p_lang)), 'null')) order by x.n)
      from jsonb_array_elements(b.day -> 'cards') with ordinality x(card, n)), '[]') || coalesce((
      select jsonb_agg(jsonb_build_object('kind', 'mine', 'done', true, 'quest', private.quest_json(c.quest_id, p_lang) || jsonb_build_object(
        'id', c.id, 'title', private.completion_title(c.id, p_lang), 'indoor', false, 'needs_company', false, 'interests', '[]'::jsonb)) order by c.created_at)
      from public.quest_completions c
      where c.user_id = p_user and c.quest_date = private.today() and c.slot = 'own'), '[]'))
  from (select private.choices_json_base(p_user, p_lang) as day) b
$$;
