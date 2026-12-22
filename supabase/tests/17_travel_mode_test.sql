-- Travel mode changes the city for quests, keeps the home city and hides the trip from others.
\set ON_ERROR_STOP 1
reset role;

do $$
declare
  u uuid := 'f2000000-0000-0000-0000-000000000001';
  v uuid := 'f2000000-0000-0000-0000-000000000002';
begin
  insert into auth.users (id, email) values (u, 'tr1@test.local'), (v, 'tr2@test.local');
  perform set_config('request.jwt.claim.sub', v::text, false);
  perform public.set_birthdate(date '2000-01-01');
  perform public.complete_onboarding('travel_v', 'V', 2::smallint, 'vienna', 'de', true);
  perform set_config('request.jwt.claim.sub', u::text, false);
  perform public.set_birthdate(date '2000-01-01');
  perform public.complete_onboarding('travel_u', 'U', 2::smallint, 'vienna', 'de', true);
  insert into public.friendships (requester_id, addressee_id, status) values (u, v, 'accepted');

  perform public.set_travel_city('graz');
  assert (select city_id from public.profiles where id = u) = 'vienna', 'ignored while it is off';

  perform public.get_today('de');
  update public.daily_assignments set main_quest_id = (select id from public.quests where slug = 'start-vienna-01') where user_id = u;
  perform public.set_travel_mode(true);
  perform public.set_travel_city('graz');
  perform public.set_travel_city('de-2867714');
  assert (select city_id from public.profiles where id = u) = 'de-2867714';
  assert (select coalesce(q.city_id, 'de-2867714') from public.daily_assignments a join public.quests q on q.id = a.main_quest_id
          where a.user_id = u) = 'de-2867714', 'the quest for a place at home is replaced';
  assert public.get_profile(u, 'de') ->> 'city_id' = 'de-2867714', 'own profile: current city';

  perform set_config('request.jwt.claim.sub', v::text, false);
  assert public.get_profile(u, 'de') ->> 'city_id' = 'vienna', 'friends see the home city';
  set local role authenticated;
  assert (select count(*) from public.profiles where id = u) = 0, 'not readable from the table';
  assert (select count(*) from public.profiles where id = v) = 1;
  assert (select count(*) from public.travel_mode) = 0, 'not readable by friends';
  reset role;

  perform set_config('request.jwt.claim.sub', u::text, false);
  perform public.set_travel_mode(true);
  assert (select home_city_id from public.travel_mode where user_id = u) = 'vienna', 'turning it on twice keeps home';
  perform public.set_travel_mode(false);
  assert (select city_id from public.profiles where id = u) = 'vienna', 'back home';
  begin
    perform public.set_travel_city('nowhere');
    raise exception 'should fail';
  exception when others then assert sqlerrm = 'INVALID_VALUE'; end;
end $$;
