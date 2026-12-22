-- Places of friends on the map: opt-in, friends only, delayed, revocable.
\set ON_ERROR_STOP 1
reset role;

insert into auth.users (id, email) values
  ('90000000-0000-0000-0000-000000000001', 'm1@test.local'),
  ('90000000-0000-0000-0000-000000000002', 'm2@test.local'),
  ('90000000-0000-0000-0000-000000000003', 'm3@test.local');

set role authenticated;
do $$
declare u uuid;
begin
  foreach u in array array['90000000-0000-0000-0000-000000000001','90000000-0000-0000-0000-000000000002','90000000-0000-0000-0000-000000000003']::uuid[] loop
    perform set_config('request.jwt.claim.sub', u::text, false);
    perform public.set_birthdate(date '2000-01-01');
    perform public.complete_onboarding('map_' || right(u::text, 1), 'Map ' || right(u::text, 1), 1::smallint, 'vienna', 'de', true);
  end loop;
end $$;
reset role;

-- 1 and 2 are friends, 3 is a stranger. Person 2 has two places: one old, one fresh.
insert into public.friendships (requester_id, addressee_id, status, responded_at)
values ('90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000002', 'accepted', now());

insert into public.quest_completions (id, user_id, quest_id, slot, quest_date, week_start, photo_back_path, photo_front_path, xp_awarded, created_at)
select ('91000000-0000-0000-0000-00000000000' || n)::uuid, '90000000-0000-0000-0000-000000000002',
       (select id from public.quests order by id limit 1), 'main',
       (current_date - n * 3), date_trunc('week', current_date - n * 3)::date, 'a', 'b', 10,
       case n when 1 then now() - interval '2 days' else now() - interval '1 hour' end
from generate_series(1, 2) n;
insert into public.completion_places (completion_id, user_id, latitude, longitude)
select id, user_id, 48.2082, 16.3738 from public.quest_completions where user_id = '90000000-0000-0000-0000-000000000002';

set role authenticated;
select set_config('request.jwt.claim.sub', '90000000-0000-0000-0000-000000000001', false);
do $$ begin
  assert (select count(*) from public.get_friends_map()) = 0, 'nothing is shared before the friend says yes';
  assert not (public.get_place_sharing() ->> 'decided')::boolean, 'person 1 was never asked';
end $$;

select set_config('request.jwt.claim.sub', '90000000-0000-0000-0000-000000000002', false);
do $$ begin
  perform public.set_place_sharing(true);
  assert (public.get_place_sharing() ->> 'enabled')::boolean and (public.get_place_sharing() ->> 'decided')::boolean;
  assert (select count(*) from public.get_friends_map()) = 0, 'you do not see your own places here';
end $$;

select set_config('request.jwt.claim.sub', '90000000-0000-0000-0000-000000000001', false);
do $$ begin
  assert (select count(*) from public.get_friends_map()) = 1, 'only the place older than the delay shows';
  assert (select display_name from public.get_friends_map() limit 1) = 'Map 2';
  assert (select latitude = 48.21 and longitude = 16.3725 from public.get_friends_map() limit 1), 'only the approximate place';
end $$;

select set_config('request.jwt.claim.sub', '90000000-0000-0000-0000-000000000003', false);
do $$ begin
  assert (select count(*) from public.get_friends_map()) = 0, 'strangers see nothing';
  assert (select count(*) from public.place_sharing) = 0, 'the choice of others is private';
end $$;

-- Switching off hides everything at once.
select set_config('request.jwt.claim.sub', '90000000-0000-0000-0000-000000000002', false);
select public.set_place_sharing(false);
select set_config('request.jwt.claim.sub', '90000000-0000-0000-0000-000000000001', false);
do $$ begin
  assert (select count(*) from public.get_friends_map()) = 0, 'sharing off means nothing is visible';
end $$;

-- Blocking hides the places too.
select set_config('request.jwt.claim.sub', '90000000-0000-0000-0000-000000000002', false);
select public.set_place_sharing(true);
reset role;
insert into public.blocks (blocker_id, blocked_id) values ('90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000002');
set role authenticated;
select set_config('request.jwt.claim.sub', '90000000-0000-0000-0000-000000000001', false);
do $$ begin
  assert (select count(*) from public.get_friends_map()) = 0, 'blocked people disappear';
end $$;

-- Nobody can write the choice of someone else or bypass the function.
select set_config('request.jwt.claim.sub', '90000000-0000-0000-0000-000000000003', false);
do $$ begin
  begin
    insert into public.place_sharing (user_id, enabled) values ('90000000-0000-0000-0000-000000000003', true);
    assert false, 'direct writes must fail';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
\echo FRIENDS MAP TESTS PASSED
