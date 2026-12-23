-- New app: choices, rules, time, free and sick days, groups, friends nearby, events.
\set ON_ERROR_STOP 1
reset role;
select private.tag_quests(); -- the seed quests come after the migrations here
do $$ begin
  assert private.is_dark('vienna', '2026-12-23 17:00+01') and not private.is_dark('vienna', '2026-12-23 15:30+01');
  assert private.is_dark('graz', '2026-06-21 22:00+02') and not private.is_dark('graz', '2026-06-21 20:30+02');
  assert private.is_dark('graz', '2026-06-21 03:00+02') and not private.is_dark('graz', '2026-06-21 05:30+02');
end $$;
-- From here on the tests decide themselves whether it is dark.
create or replace function private.is_dark(p_city text, p_at timestamptz default now()) returns boolean
language sql stable set search_path = '' as $$ select coalesce(current_setting('t.dark', true), '') = 'yes' $$;

insert into auth.users (id, email)
select ('9c000000-0000-0000-0000-00000000000' || n)::uuid, 'c' || n || '@test.local' from generate_series(1, 5) n;
set role authenticated;
do $$
begin
  for n in 1..5 loop
    perform set_config('request.jwt.claim.sub', '9c000000-0000-0000-0000-00000000000' || n, false);
    perform public.set_birthdate(date '2000-01-01');
    perform public.complete_onboarding('choice_' || n, 'Choice ' || n, 2::smallint, 'graz', 'de', true);
  end loop;
end $$;
reset role;
-- 1 and 2 are friends. 3 is in the same groups later, 4 and 5 are strangers.
insert into public.friendships (requester_id, addressee_id, status, responded_at)
values ('9c000000-0000-0000-0000-000000000001', '9c000000-0000-0000-0000-000000000002', 'accepted', now());
insert into storage.objects (bucket_id, name)
select 'proofs', format('9c000000-0000-0000-0000-00000000000%s/%s%s.jpg', u, s, i)
from generate_series(1, 5) u, unnest(array['b', 'f']) s, generate_series(1, 6) i;

create function pg_temp.act_as(n int) returns void language sql as
$$ select set_config('request.jwt.claim.sub', '9c000000-0000-0000-0000-00000000000' || n, false) $$;
create function pg_temp.pic(u int, s text, i int) returns text language sql as
$$ select format('9c000000-0000-0000-0000-00000000000%s/%s%s.jpg', u, s, i) $$;
create function pg_temp.fails(p_sql text, p_error text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'should have failed with %: %', p_error, p_sql;
exception when others then
  if sqlerrm <> p_error then raise exception 'expected %, got %', p_error, sqlerrm; end if;
end $$;
create function pg_temp.card(c jsonb, k text) returns jsonb language sql as
$$ select x -> 'quest' from jsonb_array_elements(c -> 'cards') x where x ->> 'kind' = k limit 1 $$;

set role authenticated;
-- Rules
select pg_temp.act_as(1);
do $$
declare r jsonb;
begin
  r := public.get_my_rules();
  assert (r ->> 'minutes')::int = 30 and (r ->> 'weekly_goal')::int = 3 and (r ->> 'openness')::int = 2, r::text;
  r := public.set_my_rules(p_minutes => 45, p_weekly_goal => 4, p_interests => array['nature', 'music', 'nature']);
  assert (r ->> 'minutes')::int = 45 and r -> 'interests' = '["music", "nature"]', r::text;
  r := public.set_my_rules(p_openness => 3);
  assert (r ->> 'openness')::int = 3 and (r ->> 'minutes')::int = 45 and jsonb_array_length(r -> 'interests') = 2, 'rest stays';
  assert public.set_my_rules(p_interests => '{}') -> 'interests' = '[]', 'interests can be emptied';
  perform public.set_my_rules(p_minutes => 0);
  assert (public.get_my_rules() ->> 'minutes')::int = 0, 'zero minutes is a choice';
  perform public.set_my_rules(p_minutes => 45);
  perform pg_temp.fails('select public.set_my_rules(p_minutes => 121)', 'INVALID_VALUE');
  perform pg_temp.fails('select public.set_my_rules(p_weekly_goal => 1)', 'INVALID_VALUE');
  perform pg_temp.fails($q$select public.set_my_rules(p_interests => array['cars'])$q$, 'INVALID_VALUE');
end $$;

-- Three cards; the city quest is the same for everybody, no company, not at home
do $$
declare a jsonb; b jsonb;
begin
  a := public.get_choices('de');
  assert jsonb_array_length(a -> 'cards') = 3, a::text;
  assert a -> 'cards' = public.get_choices('de') -> 'cards', 'cards stay the same all day';
  assert not exists (select 1 from jsonb_array_elements(a -> 'cards') x
                     where (x -> 'quest' ->> 'indoor')::boolean or (x -> 'quest' ->> 'needs_company')::boolean);
  assert pg_temp.card(a, 'brave') ->> 'tier' = 'brave', 'open people get brave ones';
  perform pg_temp.act_as(2);
  b := public.get_choices('de');
  assert pg_temp.card(a, 'city') ->> 'id' = pg_temp.card(b, 'city') ->> 'id', 'same city quest';
  assert pg_temp.card(a, 'city') ->> 'id' <> pg_temp.card(a, 'own') ->> 'id';
end $$;

-- Friends nearby: both have to agree and be close; only yes or no comes back
do $$
declare c jsonb;
begin
  perform pg_temp.act_as(2); perform public.set_nearby_position(47.0707, 15.4395);
  perform pg_temp.act_as(1); perform public.set_my_rules(p_nearby => true); perform public.set_nearby_position(47.0707, 15.4395);
  assert pg_temp.card(public.get_choices('de'), 'friends') is null, 'the friend did not agree';
  perform pg_temp.act_as(2); perform public.set_my_rules(p_nearby => true); perform public.set_nearby_position(48.2, 16.37);
  perform pg_temp.act_as(1);
  assert pg_temp.card(public.get_choices('de'), 'friends') is null, 'the friend is in another city';
end $$;
-- Ten minutes later (a new position is only taken that often).
reset role;
update private.nearby_limits set last_at = last_at - interval '11 minutes';
set role authenticated;
do $$
declare c jsonb;
begin
  perform pg_temp.act_as(2); perform public.set_nearby_position(47.0750, 15.4400);
  perform pg_temp.act_as(4); perform public.set_my_rules(p_nearby => true); perform public.set_nearby_position(47.0707, 15.4395);
  assert pg_temp.card(public.get_choices('de'), 'friends') is null, 'strangers do not count';
  perform pg_temp.act_as(1);
  c := public.get_choices('de');
  assert (pg_temp.card(c, 'friends') ->> 'needs_company')::boolean, 'now there is one';
  assert c::text not like '%47.07%' and c::text not like '%Choice 2%', 'no place and no name';
  c := public.decline_friends_quest('de');
  assert pg_temp.card(c, 'friends') is null and pg_temp.card(public.get_choices('de'), 'friends') is null, 'declined for today';
  assert jsonb_array_length(c -> 'cards') = 3 and (c ->> 'max')::int = 2, 'costs nothing';
  perform pg_temp.act_as(2);
  assert pg_temp.card(public.get_choices('de'), 'friends') is not null;
  perform pg_temp.act_as(1); perform public.set_my_rules(p_nearby => false);
  perform pg_temp.act_as(2);
  assert pg_temp.card(public.get_choices('de'), 'friends') is null, 'gone when the friend switches it off';
end $$;

-- Groups
create temp table ids (k text primary key, v text);
do $$
declare g jsonb; c jsonb;
begin
  perform pg_temp.act_as(1);
  g := public.create_group('  WG Annenstraße ');
  assert g ->> 'name' = 'WG Annenstraße' and (g ->> 'is_owner')::boolean and length(g ->> 'code') = 8, g::text;
  insert into ids values ('private', g ->> 'id'), ('code', g ->> 'code');
  select x into c from jsonb_array_elements(public.get_groups()) x where x ->> 'name' = 'Neu in Graz';
  assert not (c ->> 'joined')::boolean and c ->> 'code' is null;
  insert into ids values ('city', c ->> 'id');
  perform public.join_group(p_group_id => (c ->> 'id')::uuid);
  perform pg_temp.act_as(3);
  perform pg_temp.fails(format('select public.get_group(%L)', g ->> 'id'), 'GROUP_NOT_FOUND');
  perform pg_temp.fails(format('select public.join_group(p_group_id => %L)', g ->> 'id'), 'GROUP_NOT_FOUND');
  perform pg_temp.fails('select public.join_group(p_code => ''AAAAAAAA'')', 'GROUP_NOT_FOUND');
  assert (public.join_group(p_code => lower(left(g ->> 'code', 4)) || ' ' || right(g ->> 'code', 4)) ->> 'joined')::boolean;
  assert jsonb_array_length(public.get_group((g ->> 'id')::uuid) -> 'people') = 2;
  perform public.join_group(p_group_id => (c ->> 'id')::uuid);
  assert public.get_group((c ->> 'id')::uuid) -> 'people' = '[]', 'city groups do not list people';
  perform pg_temp.fails(format('select public.rename_group(%L, ''Neu'')', g ->> 'id'), 'FORBIDDEN');
  perform pg_temp.fails(format('select public.remove_group_member(%L, %L)', g ->> 'id', '9c000000-0000-0000-0000-000000000001'), 'FORBIDDEN');
end $$;

-- Finishing quests
do $$
declare c jsonb; r jsonb; city text; own text; brave text; grp uuid;
begin
  perform pg_temp.act_as(1);
  c := public.get_choices('de');
  city := pg_temp.card(c, 'city') ->> 'id'; own := pg_temp.card(c, 'own') ->> 'id'; brave := pg_temp.card(c, 'brave') ->> 'id';
  perform pg_temp.fails(format('select public.complete_choice(%L, %L, %L)', city, pg_temp.pic(1,'b',1), pg_temp.pic(1,'f',1)), 'LOCATION_REQUIRED');
  perform pg_temp.fails(format('select public.complete_choice(%L, %L, %L, 47.0707, 15.4395)', city, pg_temp.pic(1,'b',1), pg_temp.pic(1,'f',1)), 'TOO_CLOSE_TO_HOME');
  perform pg_temp.fails(format('select public.complete_choice(%L, %L, %L, 47.0707, 15.4395, p_away => true)', city, pg_temp.pic(2,'b',1), pg_temp.pic(1,'f',1)), 'INVALID_PHOTO_PATH');
  perform pg_temp.fails(format('select public.complete_choice(%L, %L, %L, 47.0707, 15.4395, p_away => true)', city, pg_temp.pic(1,'b',9), pg_temp.pic(1,'f',1)), 'PHOTO_NOT_UPLOADED');
  perform pg_temp.fails(format('select public.complete_choice(%L, %L, %L, 47.0707, 15.4395, p_away => true, p_group_ids => array[%L]::uuid[])',
    city, pg_temp.pic(1,'b',1), pg_temp.pic(1,'f',1), gen_random_uuid()), 'GROUP_NOT_FOUND');
  perform pg_temp.fails(format('select public.complete_choice(%L, %L, %L, 47.0707, 15.4395, p_away => true, p_tagged_user_ids => array[%L]::uuid[])',
    city, pg_temp.pic(1,'b',1), pg_temp.pic(1,'f',1), '9c000000-0000-0000-0000-000000000004'), 'NOT_FRIENDS');
  perform pg_temp.fails(format('select public.complete_choice(%L, %L, %L, 47.0707, 15.4395, p_away => true)',
    gen_random_uuid(), pg_temp.pic(1,'b',1), pg_temp.pic(1,'f',1)), 'QUEST_NOT_ASSIGNED');

  -- Only for the city group, not for friends.
  r := public.complete_choice(city::uuid, pg_temp.pic(1,'b',1), pg_temp.pic(1,'f',1), 47.07071, 15.43951, 10, null, true,
    false, array[(select v from ids where k = 'city')]::uuid[], array['9c000000-0000-0000-0000-000000000002']::uuid[], 'de');
  assert (r -> 'time' ->> 'minutes')::int = 45 and (r ->> 'places')::int = 1 and (r ->> 'on_map')::boolean, r::text;
  assert (r -> 'time' ->> 'ends_at')::timestamptz > now() and (r -> 'week' ->> 'done')::int = 1 and (r -> 'week' ->> 'goal')::int = 4;
  insert into ids values ('post', r ->> 'completion_id');
  perform pg_temp.fails(format('select public.complete_choice(%L, %L, %L, 47.0707, 15.4395, p_away => true)', city, pg_temp.pic(1,'b',2), pg_temp.pic(1,'f',2)), 'ALREADY_COMPLETED');
  perform pg_temp.fails(format('select public.complete_choice(%L, %L, %L, 47.0707, 15.4395, p_away => true)', own, pg_temp.pic(1,'b',1), pg_temp.pic(1,'f',1)), 'INVALID_PHOTO_PATH');
  perform pg_temp.fails('select public.take_free_day()', 'ALREADY_COMPLETED');

  -- The second one goes to friends and the private group.
  r := public.complete_choice(own::uuid, pg_temp.pic(1,'b',2), pg_temp.pic(1,'f',2), 47.0750, 15.4400, 10, null, true,
    true, array[(select v from ids where k = 'private')]::uuid[], null, 'de');
  assert (r ->> 'places')::int = 2 and (r ->> 'done')::int = 2;
  insert into ids values ('post2', r ->> 'completion_id');
  perform pg_temp.fails(format('select public.complete_choice(%L, %L, %L, 47.0707, 15.4395, p_away => true)', brave, pg_temp.pic(1,'b',3), pg_temp.pic(1,'f',3)), 'DAY_FULL');
  c := public.get_choices('de');
  assert jsonb_array_length(c -> 'time') = 2 and (c ->> 'done')::int = 2;
  assert (select count(*) from jsonb_array_elements(c -> 'cards') x where (x ->> 'done')::boolean) = 2;
  assert jsonb_array_length(public.get_photo_map() -> 'places') = 2 and (public.get_photo_map() ->> 'places_in_city')::int = 2;
  -- No XP, and older app versions still see "done today".
  assert (public.get_my_progress() ->> 'xp_total')::int = 0 and (public.get_my_progress() ->> 'completed_today')::boolean;
  assert (public.get_today('de') -> 'main') is not null;
end $$;

-- Strangers in a city group see a photo three hours later.
do $$
declare city uuid := (select v from ids where k = 'city'); post uuid := (select v from ids where k = 'post');
begin
  perform pg_temp.act_as(3);
  assert (select count(*) from public.get_group_feed(city)) = 0;
  assert not private.can_view_proof(pg_temp.pic(1,'b',1)) and not private.can_view_completion(post);
  perform pg_temp.fails(format('select public.get_completion(%L)', post), 'NOT_FOUND');
  perform pg_temp.act_as(1);
  assert (select count(*) from public.get_group_feed(city)) = 1, 'one sees the own photo at once';
  perform set_config('t.post', post::text, false);
end $$;
reset role;
update public.quest_completions set created_at = now() - interval '3 hours 1 minute' where id = current_setting('t.post')::uuid;
set role authenticated;

-- Who sees what
do $$
declare city uuid := (select v from ids where k = 'city'); priv uuid := (select v from ids where k = 'private');
  post uuid := (select v from ids where k = 'post'); post2 uuid := (select v from ids where k = 'post2');
begin
  perform pg_temp.act_as(2); -- friend, in no group
  assert (select array_agg(completion_id) from public.get_feed('de')) = array[post2], 'friends only see posts for friends';
  assert not private.can_view_completion(post) and not private.can_view_proof(pg_temp.pic(1,'b',1)) and private.can_view_proof(pg_temp.pic(1,'b',2));
  assert jsonb_array_length(public.get_profile('9c000000-0000-0000-0000-000000000001') -> 'recent') = 1, 'profile follows';
  perform pg_temp.fails(format('select * from public.get_group_feed(%L)', city), 'GROUP_NOT_FOUND');
  assert not exists (select 1 from public.notifications where type = 'tagged' and data ->> 'completion_id' = post::text), 'no hint about a hidden post';
  perform pg_temp.act_as(3); -- in both groups, no friend
  assert (select count(*) from public.get_feed('de')) = 0;
  assert (select array_agg(completion_id) from public.get_group_feed(city)) = array[post];
  assert (select array_agg(completion_id) from public.get_group_feed(priv)) = array[post2];
  assert (select tagged_users from public.get_group_feed(city)) = '[]', 'tagged friends stay private';
  assert private.can_view_proof(pg_temp.pic(1,'f',1)) and private.can_view_avatar('9c000000-0000-0000-0000-000000000001');
  assert public.get_completion(post) ->> 'back' = pg_temp.pic(1,'b',1);
  insert into public.comments (completion_id, user_id, body) values (post, '9c000000-0000-0000-0000-000000000003', 'schön');
  assert (select count(*) from public.quest_completions) = 0, 'the rows with exact times are only for friends';
  assert (select count(*) from public.completion_places) = 0, 'no places of others';
  perform pg_temp.act_as(4); -- stranger
  assert (select count(*) from public.quest_completions) = 0;
  assert not private.can_view_proof(pg_temp.pic(1,'b',1)) and not private.can_view_proof(pg_temp.pic(1,'b',2));
  perform pg_temp.fails(format('select public.get_completion(%L)', post), 'NOT_FOUND');
  -- Joins and sees it, reports it, and it is hidden for everybody else.
  perform public.join_group(p_group_id => city);
  assert (select count(*) from public.get_group_feed(city)) = 1;
  perform public.report_content('completion', post, 'inappropriate');
  perform pg_temp.act_as(3);
  assert (select count(*) from public.get_group_feed(city)) = 0, 'hidden until it is checked';
  -- Blocking works inside groups.
  assert (select count(*) from public.get_group_feed(priv)) = 1;
  perform public.block_user('9c000000-0000-0000-0000-000000000001');
  assert (select count(*) from public.get_group_feed(priv)) = 0 and not private.can_view_proof(pg_temp.pic(1,'b',2));
end $$;
reset role;
delete from public.blocks where blocker_id = '9c000000-0000-0000-0000-000000000003';
set role authenticated;

-- Removing and leaving
do $$
declare priv uuid := (select v from ids where k = 'private'); old_code text := (select v from ids where k = 'code');
begin
  perform pg_temp.act_as(1);
  perform public.remove_group_member(priv, '9c000000-0000-0000-0000-000000000003');
  perform pg_temp.act_as(3);
  perform pg_temp.fails(format('select public.join_group(p_code => %L)', old_code), 'GROUP_NOT_FOUND');
  assert not private.can_view_proof(pg_temp.pic(1,'b',2)), 'access ends at once';
  perform pg_temp.act_as(1);
  perform set_config('t.code', public.get_group(priv) ->> 'code', false);
  perform pg_temp.act_as(3); perform public.join_group(p_code => current_setting('t.code'));
  perform pg_temp.act_as(1); perform public.leave_group(priv);
  perform pg_temp.act_as(3);
  assert (public.get_group(priv) ->> 'is_owner')::boolean, 'the next person takes over';
  assert (select count(*) from public.get_group_feed(priv)) = 0, 'posts leave with their author';
  perform public.leave_group(priv);
  perform pg_temp.fails(format('select public.get_group(%L)', priv), 'GROUP_NOT_FOUND');
end $$;

-- Bad weather, sick days, free days
do $$
declare c jsonb; q uuid; r jsonb;
begin
  perform pg_temp.act_as(4);
  c := public.get_choices('de', true);
  assert (pg_temp.card(c, 'home') ->> 'indoor')::boolean and jsonb_array_length(c -> 'cards') = 4, 'one for bad weather';
  c := public.set_sick_day('de');
  assert jsonb_array_length(c -> 'cards') = 3
    and not exists (select 1 from jsonb_array_elements(c -> 'cards') x where x ->> 'kind' <> 'home'), c::text;
  assert (public.set_sick_day('de') ->> 'sick')::boolean, 'twice changes nothing';
  q := pg_temp.card(c, 'home') ->> 'id';
  r := public.complete_choice(q, pg_temp.pic(4,'b',1), pg_temp.pic(4,'f',1), 47.07, 15.44, 10);
  assert not (r ->> 'on_map')::boolean and (r -> 'time' ->> 'minutes')::int = 30, 'home needs no way out and shows no home on the map';
  perform pg_temp.act_as(5);
  c := public.take_free_day('de');
  assert (c ->> 'free_day')::boolean and (c ->> 'free_left')::int = 3 and c -> 'time' -> 0 ->> 'source' = 'free';
  assert jsonb_array_length(public.take_free_day('de') -> 'time') = 1, 'only once a day';
end $$;
reset role;
insert into public.daily_choices (user_id, quest_date, city_id, sick)
select '9c000000-0000-0000-0000-000000000005', private.today() - n, 'graz', true from generate_series(1, 9) n;
set role authenticated;
do $$ begin
  perform pg_temp.act_as(5);
  assert (public.set_sick_day() ->> 'sick')::boolean, 'as often as someone needs it';
end $$;

-- Events
do $$
declare r jsonb; t timestamptz := now() - interval '30 minutes';
begin
  perform pg_temp.act_as(5);
  perform pg_temp.fails(format('select public.complete_event(''Flohmarkt'', %L, null, %L, %L, 47.07, 15.44, p_away => true)', now() + interval '3 hours', pg_temp.pic(5,'b',1), pg_temp.pic(5,'f',1)), 'EVENT_NOT_NOW');
  perform pg_temp.fails(format('select public.complete_event(''Flohmarkt'', %L, null, %L, %L, 47.07, 15.44)', t, pg_temp.pic(5,'b',1), pg_temp.pic(5,'f',1)), 'TOO_CLOSE_TO_HOME');
  r := public.complete_event('Flohmarkt', t, null, pg_temp.pic(5,'b',1), pg_temp.pic(5,'f',1), 47.07, 15.44, p_away => true);
  assert r ->> 'title' = 'Flohmarkt' and (r -> 'time' ->> 'starts_at')::timestamptz = t + interval '2 hours', r::text;
  assert (r -> 'time' ->> 'ends_at')::timestamptz between now() + interval '22 hours' and now() + interval '52 hours', 'until the end of the next day';
  assert (select quest_title from public.get_feed('de')) = 'Flohmarkt';
  perform pg_temp.fails(format('select public.complete_event(''Flohmarkt'', %L, null, %L, %L, 47.07, 15.44, p_away => true)', t, pg_temp.pic(5,'b',2), pg_temp.pic(5,'f',2)), 'ALREADY_COMPLETED');
end $$;

-- Nobody reads the tables directly, anonymous users call nothing.
do $$
declare t text;
begin
  foreach t in array array['user_rules', 'city_days', 'daily_choices', 'time_credits', 'nearby_positions', 'groups', 'group_members', 'completion_groups'] loop
    assert not has_table_privilege('authenticated', 'public.' || t, 'select,insert,update,delete'), t;
    assert not has_table_privilege('anon', 'public.' || t, 'select'), t;
  end loop;
  assert not has_function_privilege('anon', 'public.get_choices(text, boolean)', 'execute');
  assert not has_function_privilege('authenticated', 'private.friend_nearby(uuid)', 'execute');
  perform pg_temp.fails('select public.admin_reset_choices()', 'FORBIDDEN');
end $$;
reset role;
-- Another city: new cards. Deleting an account leaves nothing behind.
update public.profiles set city_id = 'vienna' where id = '9c000000-0000-0000-0000-000000000003';
set role authenticated;
do $$ begin
  perform pg_temp.act_as(3);
  assert public.get_choices('de') ->> 'city_id' = 'vienna';
end $$;
reset role;
delete from auth.users where id = '9c000000-0000-0000-0000-000000000001';
do $$ begin
  assert not exists (select 1 from public.user_rules where user_id = '9c000000-0000-0000-0000-000000000001')
     and not exists (select 1 from public.group_members where user_id = '9c000000-0000-0000-0000-000000000001');
end $$;
