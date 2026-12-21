-- Test mode: admins roll and swap without limit, skip the location proof and can reset their day.
\set ON_ERROR_STOP 1
reset role;
insert into auth.users (id, email) values
  ('b0000000-0000-0000-0000-000000000001', 'tester-admin@test.local'),
  ('b0000000-0000-0000-0000-000000000002', 'tester-user@test.local');
set role authenticated;
do $$
declare u uuid;
begin
  foreach u in array array['b0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000002']::uuid[] loop
    perform set_config('request.jwt.claim.sub', u::text, false);
    perform public.set_birthdate(date '2000-01-01');
    perform public.complete_onboarding('tester_' || right(u::text, 1), 'Tester', 1::smallint, 'vienna', 'de', true);
    perform public.get_today('de');
  end loop;
end $$;
reset role;
insert into public.admins (user_id, role) values ('b0000000-0000-0000-0000-000000000001', 'admin');
-- Both get a main quest with a fixed place.
update public.daily_assignments
set main_quest_id = (select id from public.quests where latitude is not null and active
                     and (city_id is null or city_id = 'vienna') order by slug limit 1)
where user_id in ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002');
insert into storage.objects (bucket_id, name, owner) values
  ('proofs', 'b0000000-0000-0000-0000-000000000001/a-back.jpg', 'b0000000-0000-0000-0000-000000000001'),
  ('proofs', 'b0000000-0000-0000-0000-000000000001/a-front.jpg', 'b0000000-0000-0000-0000-000000000001'),
  ('proofs', 'b0000000-0000-0000-0000-000000000002/u-back.jpg', 'b0000000-0000-0000-0000-000000000002'),
  ('proofs', 'b0000000-0000-0000-0000-000000000002/u-front.jpg', 'b0000000-0000-0000-0000-000000000002');

set role authenticated;
select set_config('request.jwt.claim.sub', 'b0000000-0000-0000-0000-000000000002', false);
do $$
declare main_id uuid := (public.get_today('de') -> 'main' ->> 'id')::uuid;
begin
  assert not (public.get_today('de') ->> 'test_mode')::boolean, 'normal user is not in test mode';
  begin
    perform public.complete_quest(main_id, 'b0000000-0000-0000-0000-000000000002/u-back.jpg',
                                  'b0000000-0000-0000-0000-000000000002/u-front.jpg');
    assert false, 'normal users need the location';
  exception when others then assert sqlerrm = 'LOCATION_REQUIRED', sqlerrm;
  end;
  perform public.reroll_quest('de');
  begin
    perform public.reroll_quest('de');
    assert false, 'normal users swap once';
  exception when others then assert sqlerrm = 'NO_REROLLS_LEFT', sqlerrm;
  end;
  begin
    perform public.admin_reset_my_day();
    assert false, 'only admins can reset';
  exception when others then assert sqlerrm <> '', sqlerrm;
  end;
end $$;

select set_config('request.jwt.claim.sub', 'b0000000-0000-0000-0000-000000000001', false);
do $$
declare
  main_id uuid := (public.get_today('de') -> 'main' ->> 'id')::uuid;
  r jsonb;
  i integer;
begin
  assert (public.get_today('de') ->> 'test_mode')::boolean, 'admin is in test mode';
  for i in 1..5 loop perform public.roll_alternative('de'); end loop;
  assert (public.get_today('de') ->> 'alt_rolls_left')::int > 100, 'unlimited rolls';

  r := public.complete_quest(main_id, 'b0000000-0000-0000-0000-000000000001/a-back.jpg',
                             'b0000000-0000-0000-0000-000000000001/a-front.jpg');
  assert (r ->> 'location_verified')::boolean, 'admin passes without a location';

  perform public.admin_reset_my_day();
  assert public.get_today('de') ->> 'completed_slot' is null, 'day is open again';
  for i in 1..3 loop perform public.reroll_quest('de'); end loop;
  main_id := (public.get_today('de') -> 'main' ->> 'id')::uuid;
  r := public.complete_quest(main_id, 'b0000000-0000-0000-0000-000000000001/a-back.jpg',
                             'b0000000-0000-0000-0000-000000000001/a-front.jpg');
  assert (r ->> 'xp_awarded')::int > 0, 'a quest can be done again';
end $$;
reset role;
select 'ADMIN TEST MODE TESTS PASSED' as result;
