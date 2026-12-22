-- End-to-end test of the database logic with three fake users.
-- Runs on a throwaway local Postgres (see README.md in this folder).
\set ON_ERROR_STOP 1

-- Three users: anna (Vienna), ben (Vienna), kid (under 18)
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'kid@test.local');

-- Badges give extra XP; this test checks the exact quest XP, so switch them off
-- here (02_growth_admin_test.sql tests them).
update public.feature_flags set enabled = false where key = 'achievements';
update public.feature_flags set enabled = true where key in ('duels', 'own_events', 'community_challenges');

do $$ begin
  assert (select count(*) from public.profiles) = 3, 'profiles created by trigger';
  assert (select count(*) from public.private_profiles) = 3, 'private profiles created';
end $$;

set role authenticated;

-- ---------- kid: under 18 is blocked for good ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
do $$ begin
  assert public.set_birthdate((current_date - interval '16 years')::date) = 'underage', 'kid underage';
  assert public.set_birthdate(date '1990-01-01') = 'underage', 'no retry with another date';
  begin
    perform public.complete_onboarding('kiddo', 'Kid', 1::smallint, 'vienna', 'de', true);
    assert false, 'kid must not finish onboarding';
  exception when others then
    assert sqlerrm = 'AGE_NOT_CONFIRMED', sqlerrm;
  end;
end $$;

-- ---------- anna ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
do $$
declare
  t jsonb;
begin
  begin
    perform public.get_today('de');
    assert false, 'get_today before onboarding must fail';
  exception when others then
    assert sqlerrm = 'ONBOARDING_INCOMPLETE', sqlerrm;
  end;

  assert public.set_birthdate(date '2003-05-10') = 'ok';
  assert public.is_username_available('anna_w');
  perform public.complete_onboarding('Anna_W', 'Anna', 2::smallint, 'vienna', 'de', true);
  assert (select username from public.profiles where id = auth.uid()) = 'anna_w', 'username lowercased';

  t := public.get_today('de');
  assert t -> 'main' ->> 'tier' in ('explore', 'social_light'), 'courage 2 main tier: ' || (t -> 'main' ->> 'tier');
  assert t -> 'easy' ->> 'tier' = 'easy', 'easy tier';
  assert t -> 'boss' ->> 'tier' = 'boss', 'boss tier';
  assert (t -> 'boss' ->> 'title') is not null, 'boss has a title';
  -- Same assignment on a second call
  assert public.get_today('en') -> 'main' ->> 'id' = t -> 'main' ->> 'id', 'stable assignment';
  assert public.get_today('en') -> 'easy' ->> 'title' ~ '^[A-Z]', 'english title';
end $$;

-- Users must not be able to change XP or read quests directly
do $$ begin
  begin
    update public.profiles set xp_total = 99999 where id = auth.uid();
    assert false, 'xp update must be denied';
  exception when insufficient_privilege then null;
  end;
  assert (select count(*) from public.quests) = 0, 'quests not directly readable';
  assert (select count(*) from public.private_profiles) = 1, 'only own private profile';
end $$;

-- Anna "uploads" two photos and completes her easy quest
reset role;
insert into storage.objects (bucket_id, name, owner) values
  ('proofs', '00000000-0000-0000-0000-00000000000a/day1-back.jpg', '00000000-0000-0000-0000-00000000000a'),
  ('proofs', '00000000-0000-0000-0000-00000000000a/day1-front.jpg', '00000000-0000-0000-0000-00000000000a');
set role authenticated;

do $$
declare
  easy_id uuid := (public.get_today('de') -> 'easy' ->> 'id')::uuid;
  main_id uuid := (public.get_today('de') -> 'main' ->> 'id')::uuid;
  r jsonb;
begin
  begin
    perform public.complete_quest(easy_id, 'someone-else/x.jpg', '00000000-0000-0000-0000-00000000000a/day1-front.jpg');
    assert false, 'foreign path must fail';
  exception when others then assert sqlerrm = 'INVALID_PHOTO_PATH', sqlerrm;
  end;
  begin
    perform public.complete_quest(easy_id, '00000000-0000-0000-0000-00000000000a/nope-back.jpg',
                                           '00000000-0000-0000-0000-00000000000a/day1-front.jpg');
    assert false, 'missing upload must fail';
  exception when others then assert sqlerrm = 'PHOTO_NOT_UPLOADED', sqlerrm;
  end;

  r := public.complete_quest(easy_id,
         '00000000-0000-0000-0000-00000000000a/day1-back.jpg',
         '00000000-0000-0000-0000-00000000000a/day1-front.jpg',
         48.20851, 16.37212, 12, 'vienna-01');
  assert (r ->> 'xp_awarded')::int = 10, 'easy gives 10 xp';
  assert (r ->> 'streak')::int = 1, 'streak 1';
  assert (r ->> 'location_verified')::boolean = false, 'easy has no place';

  begin
    perform public.complete_quest(main_id,
         '00000000-0000-0000-0000-00000000000a/day1-back.jpg',
         '00000000-0000-0000-0000-00000000000a/day1-front.jpg');
    assert false, 'second daily quest must fail';
  exception when others then assert sqlerrm = 'ALREADY_COMPLETED', sqlerrm;
  end;

  r := public.get_my_progress();
  assert (r ->> 'xp_total')::int = 10;
  assert (r ->> 'current_streak')::int = 1;
  assert (r ->> 'completed_today')::boolean;
  assert (r ->> 'places_count')::int = 1;
  assert (r ->> 'districts_discovered')::int = 1;
  assert (r ->> 'districts_total')::int = 23;
  assert jsonb_array_length(r -> 'week') = 7;

  -- Rounded private location
  assert (select latitude from public.completion_places) = 48.209, 'rounded to ~100 m';
  assert jsonb_array_length(public.get_my_map() -> 'places') = 1;
end $$;

-- Pretend yesterday was also done: streak continues
reset role;
update public.profiles set last_completed_on = last_completed_on - 1, current_streak = 4
  where id = '00000000-0000-0000-0000-00000000000a';
delete from public.quest_completions where user_id = '00000000-0000-0000-0000-00000000000a';
set role authenticated;
do $$
declare r jsonb;
begin
  r := public.complete_quest((public.get_today('de') -> 'easy' ->> 'id')::uuid,
         '00000000-0000-0000-0000-00000000000a/day1-back.jpg',
         '00000000-0000-0000-0000-00000000000a/day1-front.jpg');
  assert (r ->> 'streak')::int = 5, 'streak continues: ' || (r ->> 'streak');
end $$;

-- Boss quest with a location: out of range, then in range
reset role;
update public.weekly_assignments set boss_quest_id = (select id from public.quests where slug = 'boss-graz-sunrise')
  where user_id = '00000000-0000-0000-0000-00000000000a';
insert into storage.objects (bucket_id, name) values
  ('proofs', '00000000-0000-0000-0000-00000000000a/boss-back.jpg'),
  ('proofs', '00000000-0000-0000-0000-00000000000a/boss-front.jpg');
set role authenticated;
do $$
declare
  boss uuid;
  r jsonb;
begin
  boss := (public.get_today('de') -> 'boss' ->> 'id')::uuid;
  begin
    perform public.complete_quest(boss, '00000000-0000-0000-0000-00000000000a/boss-back.jpg',
      '00000000-0000-0000-0000-00000000000a/boss-front.jpg', 48.2, 16.37, 10);
    assert false, 'too far away';
  exception when others then assert sqlerrm = 'OUT_OF_RANGE', sqlerrm;
  end;
  begin
    perform public.complete_quest(boss, '00000000-0000-0000-0000-00000000000a/boss-back.jpg',
      '00000000-0000-0000-0000-00000000000a/boss-front.jpg');
    assert false, 'location required';
  exception when others then assert sqlerrm = 'LOCATION_REQUIRED', sqlerrm;
  end;
  -- 230 m away with 40 m accuracy: radius 200 + 40 tolerance -> ok
  r := public.complete_quest(boss, '00000000-0000-0000-0000-00000000000a/boss-back.jpg',
      '00000000-0000-0000-0000-00000000000a/boss-front.jpg', 47.07807, 15.4370, 40);
  assert (r ->> 'location_verified')::boolean, 'verified';
  assert (r ->> 'xp_awarded')::int = 200;
  assert (r ->> 'level_up')::boolean, 'level up from 20 to 220 xp';
  assert (public.get_today('de') ->> 'boss_completed')::boolean;
end $$;

-- ---------- ben ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
do $$ begin
  assert public.set_birthdate(date '2001-01-01') = 'ok';
  begin
    perform public.complete_onboarding('anna_w', 'Ben', 3::smallint, 'vienna', 'en', true);
    assert false, 'username taken';
  exception when others then assert sqlerrm = 'USERNAME_TAKEN', sqlerrm;
  end;
  perform public.complete_onboarding('ben', 'Ben', 3::smallint, 'vienna', 'en', true);
  assert public.get_today('en') -> 'main' ->> 'tier' in ('social_light', 'brave');

  -- Not friends yet: no access to anna
  assert (select count(*) from public.quest_completions) = 0, 'cannot see strangers completions';
  assert (select count(*) from public.profiles) = 1, 'cannot see strangers profiles';
  assert (select count(*) from public.get_feed('en')) = 0;
  assert (select count(*) from public.completion_places) = 0;

  assert (select count(*) from public.search_users('ann')) = 1, 'search finds anna';
  assert public.send_friend_request((select id from public.search_users('anna_w'))) = 'request_sent';
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
do $$ begin
  assert (select status from public.get_friends()) = 'request_received';
  perform public.respond_friend_request((select friendship_id from public.get_friends()), true);
  assert (select status from public.get_friends()) = 'friends';
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
do $$
declare
  c uuid;
  duel uuid;
begin
  assert (select count(*) from public.get_feed('en')) = 2, 'friend sees 2 posts';
  assert (select count(*) from public.completion_places) = 0, 'never sees friends places';
  assert (select bool_and(location_verified is not null) from public.get_feed('en'));
  c := (select completion_id from public.get_feed('en') limit 1);

  insert into public.reactions (completion_id, user_id) values (c, auth.uid());
  insert into public.comments (completion_id, user_id, body) values (c, auth.uid(), 'Nice!');
  assert (select flame_count from public.get_feed('en') where completion_id = c) = 1;
  assert (select comment_count from public.get_feed('en') where completion_id = c) = 1;

  -- Duel
  duel := public.challenge_duel('00000000-0000-0000-0000-00000000000a');
  begin
    perform public.challenge_duel('00000000-0000-0000-0000-00000000000a');
    assert false, 'only one duel per week';
  exception when others then assert sqlerrm = 'DUEL_ALREADY_EXISTS', sqlerrm;
  end;

  -- Report hides the photo for everyone
  perform public.report_content('completion', c, 'inappropriate');
  assert (select count(*) from public.get_feed('en')) = 1, 'reported post hidden';
end $$;

-- Storage policy check: ben can read anna's visible proof, not the reported one
do $$ begin
  assert (select count(*) from storage.objects where bucket_id = 'proofs') = 2,
    'ben sees exactly the 2 photos of the visible post, got ' || (select count(*) from storage.objects where bucket_id = 'proofs');
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
do $$
declare d jsonb;
begin
  assert (select count(*) from public.get_feed('de')) = 2, 'owner still sees reported post';
  d := public.get_duels();
  assert jsonb_array_length(d) = 1;
  assert d -> 0 ->> 'status' = 'pending';
  perform public.respond_duel((d -> 0 ->> 'id')::uuid, true);
  d := public.get_duels();
  assert (d -> 0 ->> 'my_xp')::int = 210, 'anna week xp ' || (d -> 0 ->> 'my_xp');
  assert (d -> 0 ->> 'opponent_xp')::int = 0;

  -- Block ben: friendship and duel are gone, search hides him
  perform public.block_user('00000000-0000-0000-0000-00000000000b');
  assert (select count(*) from public.get_friends()) = 0;
  assert jsonb_array_length(public.get_duels()) = 0;
  assert (select count(*) from public.search_users('ben')) = 0;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
do $$ begin
  assert (select count(*) from public.get_feed('en')) = 0, 'blocked: no feed';
  begin
    perform public.send_friend_request('00000000-0000-0000-0000-00000000000a');
    assert false, 'blocked user cannot send request';
  exception when others then assert sqlerrm = 'USER_NOT_FOUND', sqlerrm;
  end;
end $$;

-- Anonymous users get nothing
reset role;
set role anon;
do $$ begin
  begin
    perform public.get_today('de');
    assert false, 'anon must not call get_today';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Account deletion: deleting the auth user removes everything
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  assert (select count(*) from public.quest_completions where user_id = '00000000-0000-0000-0000-00000000000a') = 0;
  assert (select count(*) from public.xp_events where user_id = '00000000-0000-0000-0000-00000000000a') = 0;
  assert (select count(*) from public.profiles where id = '00000000-0000-0000-0000-00000000000a') = 0;
end $$;

select 'FLOW TESTS PASSED' as result;
