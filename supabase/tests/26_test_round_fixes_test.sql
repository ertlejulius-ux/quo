-- The fixes from the test round.
\set ON_ERROR_STOP 1
reset role;
create or replace function private.is_dark(p_city text, p_at timestamptz default now()) returns boolean
language sql stable set search_path = '' as $$ select coalesce(current_setting('t.dark', true), '') = 'yes' $$;
insert into auth.users (id, email)
select ('d7000000-0000-0000-0000-00000000000' || n)::uuid, 'd' || n || '@test.local' from generate_series(1, 8) n;
create function pg_temp.u(n int) returns uuid language sql as $$ select ('d7000000-0000-0000-0000-00000000000' || n)::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.u(n)::text, false) $$;
create function pg_temp.fails(p_sql text, p_code text) returns void language plpgsql as $$
begin
  begin execute p_sql;
  exception when others then
    if sqlerrm <> p_code then raise exception 'expected %, got % for %', p_code, sqlerrm, p_sql; end if;
    return;
  end;
  raise exception 'should have failed with %: %', p_code, p_sql;
end $$;
grant execute on all functions in schema pg_temp to authenticated;
set role authenticated;
do $$ begin
  for n in 1..6 loop
    perform pg_temp.act(n); perform public.set_birthdate(date '2000-01-01');
    perform public.complete_onboarding('fix_' || n, 'Fix ' || n, 2::smallint, 'graz', 'de', true);
  end loop;
end $$;

-- 7 never finished the sign-up: no search, no request, and a finished account keeps a name.
do $$ begin
  perform pg_temp.act(7); perform public.set_birthdate(date '2000-01-01');
  perform pg_temp.fails(format('select public.send_friend_request(%L)', pg_temp.u(1)), 'ONBOARDING_INCOMPLETE');
  assert (select count(*) from public.search_users('fix_')) = 0;
  perform pg_temp.act(1);
  assert (select count(*) from public.search_users('@fix_2')) = 1, '@ in the search';
  begin update public.profiles set display_name = null where id = pg_temp.u(1); raise exception 'no';
  exception when check_violation then null; end;
end $$;

-- A username only sends a request.
do $$ begin
  perform pg_temp.act(2);
  assert public.redeem_invite('fix_1') ->> 'status' = 'request_sent';
  assert not exists (select 1 from public.get_friends() where status = 'friends');
  assert public.redeem_invite('fix_1') ->> 'status' = 'request_sent', 'twice is fine';
  perform pg_temp.act(1);
  assert (select count(*) from public.notifications where type = 'friend_request') = 1;
  assert public.send_friend_request(pg_temp.u(2)) = 'friends';
end $$;
reset role;
-- 1 and 2 are friends now. A group owned by 1 with 3 and 4; a photo of 1 for friends and the city group.
insert into storage.objects (bucket_id, name)
select 'proofs', format('%s/%s.jpg', pg_temp.u(u), x) from generate_series(1, 2) u, unnest(array['b', 'f', 'b2', 'f2']) x;
set role authenticated;
do $$
declare g uuid; city uuid; code text; post uuid; q uuid;
begin
  perform pg_temp.act(1);
  g := (public.create_group('Fix WG') ->> 'id')::uuid;
  code := public.get_group(g) ->> 'code';
  city := (select (x ->> 'id')::uuid from jsonb_array_elements(public.get_groups()) x where x ->> 'kind' = 'city' limit 1);
  perform public.join_group(p_group_id => city);
  perform pg_temp.act(3); perform public.join_group(p_code => code); perform public.join_group(p_group_id => city);
  perform pg_temp.act(1);
  -- Blocking a member of your own group takes them out.
  perform public.block_user(pg_temp.u(3));
  assert jsonb_array_length(public.get_group(g) -> 'people') = 1;
  perform public.unblock_user(pg_temp.u(3));
  q := (public.get_choices('de') -> 'cards' -> 0 -> 'quest' ->> 'id')::uuid;
  post := (public.complete_choice(q, pg_temp.u(1) || '/b.jpg', pg_temp.u(1) || '/f.jpg', 47.07, 15.44, 10, p_away => true,
                                  p_group_ids => array[city]) ->> 'completion_id')::uuid;
  perform set_config('t.post', post::text, false);
  perform set_config('t.city', city::text, false);
  -- A photo of a post cannot be deleted from the storage.
  delete from storage.objects where name = pg_temp.u(1) || '/b.jpg';
  assert exists (select 1 from storage.objects where name = pg_temp.u(1) || '/b.jpg');
end $$;
reset role;
update public.quest_completions set created_at = created_at - interval '5 hours' where id = current_setting('t.post')::uuid;
set role authenticated;
do $$
declare post uuid := current_setting('t.post')::uuid; city uuid := current_setting('t.city')::uuid; seen timestamptz;
begin
  -- A stranger from the city group: the day, not the time, and no row with the time either.
  perform pg_temp.act(4); perform public.join_group(p_group_id => city);
  seen := (select created_at from public.get_group_feed(city) where completion_id = post);
  assert seen is not null and (seen at time zone 'Europe/Vienna')::time < '00:00:01', seen::text;
  assert (public.get_completion(post) ->> 'created_at')::timestamptz at time zone 'Europe/Vienna' = date_trunc('day', seen at time zone 'Europe/Vienna');
  assert not exists (select 1 from public.quest_completions where id = post);
  assert (select count(*) from public.get_group_feed(city, 'de', seen)) = 0, 'paging goes on after the shown time';
  -- Reported, dismissed, reported again: it reaches the team again and stays visible.
  perform public.report_content('completion', post, 'spam');
end $$;
reset role;
update public.quest_completions set moderation_status = 'visible' where id = current_setting('t.post')::uuid;
update public.reports set status = 'dismissed';
insert into public.admins (user_id, role) values (pg_temp.u(5), 'moderator'), (pg_temp.u(1), 'admin');
set role authenticated;
do $$
declare post uuid := current_setting('t.post')::uuid;
begin
  perform pg_temp.act(4); perform public.report_content('completion', post, 'harassment');
  assert exists (select 1 from public.reports where status = 'open' and reason = 'harassment' and target_id = post);
  perform pg_temp.act(5);
  assert (select moderation_status from public.quest_completions where id = post) is null, 'staff reads rows through the admin functions';
  assert (select count(*) from storage.objects where bucket_id = 'proofs' and name like pg_temp.u(1) || '/%') = 2,
    'only the reported photo, not the others of this person';
  assert (select count(*) from storage.objects where bucket_id = 'proofs' and name like pg_temp.u(2) || '/%') = 0;
end $$;
reset role;
do $$ begin assert (select moderation_status from public.quest_completions where id = current_setting('t.post')::uuid) = 'visible'; end $$;

-- Banned people read nothing of others.
insert into public.user_bans (user_id, reason) values (pg_temp.u(2), 'test');
set role authenticated;
do $$ begin
  perform pg_temp.act(2);
  assert not private.can_view_completion(current_setting('t.post')::uuid);
  assert (select count(*) from public.get_feed('de')) = 0 and (select count(*) from public.search_users('fix_')) = 0;
end $$;
reset role;
delete from public.user_bans where user_id = pg_temp.u(2);

-- Comments: a limit per hour, the server's time, and nothing left in the bell.
set role authenticated;
do $$
declare post uuid := current_setting('t.post')::uuid; first uuid;
begin
  perform pg_temp.act(2);
  insert into public.comments (completion_id, user_id, body, created_at) values (post, pg_temp.u(2), 'eins', '2000-01-01') returning id into first;
  assert (select created_at > now() - interval '1 minute' from public.comments where id = first);
  insert into public.comments (completion_id, user_id, body) select post, pg_temp.u(2), 'x' from generate_series(1, 59);
  perform pg_temp.fails(format('insert into public.comments (completion_id, user_id, body) values (%L, %L, ''zu viel'')', post, pg_temp.u(2)), 'TOO_MANY_COMMENTS');
  delete from public.comments where id = first;
  perform pg_temp.act(1);
  assert not exists (select 1 from public.notifications where data ->> 'comment_id' = first::text);
end $$;

-- Quests: only offered ones; yesterday's count shortly after midnight.
reset role;
select set_config('t.other', (select id::text from public.quests where active and indoor limit 1), false);
select set_config('t.yesterday', (select id::text from public.quests where active and not indoor and not needs_company and latitude is null and tier = 'easy' limit 1), false);
set role authenticated;
do $$ begin
  perform pg_temp.act(2);
  perform public.get_choices('de');
  perform pg_temp.fails(format('select public.complete_choice(%L, %L, %L)', current_setting('t.other'), pg_temp.u(2) || '/b.jpg', pg_temp.u(2) || '/f.jpg'), 'QUEST_NOT_ASSIGNED');
end $$;
reset role;
delete from public.daily_choices where user_id = pg_temp.u(2);
insert into public.daily_choices (user_id, quest_date, city_id, city_quest_id)
values (pg_temp.u(2), private.today() - 1, 'graz', current_setting('t.yesterday')::uuid);
set role authenticated;
do $$ begin
  perform pg_temp.act(2);
  perform public.get_choices('de');
end $$;
reset role;
update public.daily_choices set city_quest_id = null, own_quest_id = null, brave_quest_id = null, offered = '{}'
where user_id = pg_temp.u(2) and quest_date = private.today();
set role authenticated;
do $$ begin
  perform pg_temp.act(2);
  perform public.complete_choice(current_setting('t.yesterday')::uuid, pg_temp.u(2) || '/b.jpg', pg_temp.u(2) || '/f.jpg', 47.07, 15.44, 10,
    p_away => true, p_done_at => (date_trunc('day', now() at time zone 'Europe/Vienna') + interval '1 minute') at time zone 'Europe/Vienna');
  assert exists (select 1 from public.quest_completions where user_id = pg_temp.u(2) and quest_date = private.today());
end $$;

-- An evening event counts once, also across midnight.
do $$ begin
  perform pg_temp.act(2);
  perform public.complete_event('Konzert', now() - interval '30 minutes', null, pg_temp.u(2) || '/b2.jpg', pg_temp.u(2) || '/f2.jpg', 47.07, 15.44, p_away => true);
  perform pg_temp.fails(format('select public.complete_event(''Konzert'', now() - interval ''30 minutes'', null, %L, %L, 47.07, 15.44, p_away => true)',
    pg_temp.u(2) || '/b.jpg', pg_temp.u(2) || '/f.jpg'), 'ALREADY_COMPLETED');
end $$;

-- Friends nearby: a new position only every ten minutes.
do $$ begin
  perform pg_temp.act(2); perform public.set_my_rules(p_nearby => true);
  perform public.set_nearby_position(47.07, 15.44); perform public.set_nearby_position(48.2, 16.37);
  perform public.set_my_rules(p_nearby => false); perform public.set_my_rules(p_nearby => true);
  perform public.set_nearby_position(48.2, 16.37);
end $$;
reset role;
do $$ begin assert not exists (select 1 from public.nearby_positions where user_id = pg_temp.u(2)), 'switching off does not reset the limit'; end $$;

-- Admin: a role can be taken away again, a swapped city quest reaches open days, a switched-off one disappears.
set role authenticated;
do $$ begin
  perform pg_temp.act(1);
  perform public.admin_set_role(pg_temp.u(5), 'none');
  perform pg_temp.act(6); perform public.get_choices('de');
end $$;
reset role;
do $$ begin assert not exists (select 1 from public.admins where user_id = pg_temp.u(5)); end $$;
reset role;
do $$
declare q uuid := (select id from public.quests where active and not indoor and not needs_company and tier = 'easy' and city_id is null
                   and id <> (select quest_id from public.city_days where city_id = 'graz' and quest_date = private.today()) limit 1);
begin perform set_config('t.q', q::text, false); end $$;
set role authenticated;
do $$ begin
  perform pg_temp.act(1);
  perform public.admin_schedule_quest(private.today(), 'main', current_setting('t.q')::uuid, 'graz', null, true);
  perform pg_temp.act(6);
  assert exists (select 1 from jsonb_array_elements(public.get_choices('de') -> 'cards') x where x -> 'quest' ->> 'id' = current_setting('t.q') and x ->> 'kind' = 'city');
  perform pg_temp.act(1);
  perform public.admin_set_quest_active(current_setting('t.q')::uuid, false);
  perform pg_temp.act(6);
  assert not exists (select 1 from jsonb_array_elements(public.get_choices('de') -> 'cards') x where x -> 'quest' ->> 'id' = current_setting('t.q'));
end $$;
reset role;
update public.quests set active = true where id = current_setting('t.q')::uuid;
do $$ begin
  assert (select value from public.app_config where key = 'share.invite_base_url') #>> '{}' like 'https://ertlejulius-ux.github.io/%';
  assert not has_function_privilege('anon', 'private.proof_in_use(text)', 'execute');
  assert not has_function_privilege('authenticated', 'private.require_member()', 'execute');
end $$;
