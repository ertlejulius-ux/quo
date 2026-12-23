-- An admin can choose to have the same limits as everyone else.
\set ON_ERROR_STOP 1
reset role;
insert into auth.users (id, email) values ('97000000-0000-0000-0000-000000000001', 'l1@test.local'), ('97000000-0000-0000-0000-000000000002', 'l2@test.local');
set role authenticated;
do $$ begin
  for n in 1..2 loop
    perform set_config('request.jwt.claim.sub', '97000000-0000-0000-0000-00000000000' || n, false);
    perform public.set_birthdate(date '2000-01-01');
    perform public.complete_onboarding('like_' || n, 'Like ' || n, 2::smallint, 'graz', 'de', true);
  end loop;
end $$;
reset role;
insert into public.admins (user_id, role) values ('97000000-0000-0000-0000-000000000001', 'admin');
insert into storage.objects (bucket_id, name) select 'proofs', '97000000-0000-0000-0000-000000000001/' || x || '.jpg' from unnest(array['b', 'f']) x;
create function pg_temp.fails(p_sql text, p_code text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'should have failed with %: %', p_code, p_sql;
exception when others then
  if sqlerrm <> p_code then raise exception 'expected %, got %', p_code, sqlerrm; end if;
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', '97000000-0000-0000-0000-000000000001', false);
do $$
declare
  c jsonb := public.get_choices('de');
  pics text := '''97000000-0000-0000-0000-000000000001/b.jpg'', ''97000000-0000-0000-0000-000000000001/f.jpg''';
begin
  assert (c ->> 'test_mode')::boolean and (c ->> 'rolls_left')::int = 99, 'no limits at first';
  perform public.roll_choice('de');
  perform public.admin_like_everyone(true);
  c := public.get_choices('de');
  assert not (c ->> 'test_mode')::boolean and (c ->> 'rolls_left')::int = 2, 'the roll from before counts: ' || (c ->> 'rolls_left');
  perform pg_temp.fails(format('select public.complete_choice(null, %s, p_title => ''Kaffee'')', pics), 'QUEST_NOT_ASSIGNED');
  perform public.roll_choice('de');
  perform public.roll_choice('de');
  perform pg_temp.fails('select public.roll_choice(''de'')', 'NO_REROLLS_LEFT');
  perform pg_temp.fails(format('select public.complete_choice(null, %s, p_title => ''Kaffee'')', pics), 'LOCATION_REQUIRED');
  perform pg_temp.fails(format('select public.complete_event(''Konzert'', now(), null, %s)', pics), 'LOCATION_REQUIRED');
  perform public.admin_get_dashboard(); -- the admin area stays open
  perform public.admin_like_everyone(false);
  c := public.roll_choice('de');
  assert (c ->> 'rolls_left')::int = 99 and (c ->> 'test_mode')::boolean, 'and back';
  perform public.complete_choice(null, '97000000-0000-0000-0000-000000000001/b.jpg', '97000000-0000-0000-0000-000000000001/f.jpg', p_title => 'Kaffee');
end $$;
select set_config('request.jwt.claim.sub', '97000000-0000-0000-0000-000000000002', false);
do $$ begin
  assert not (public.get_choices('de') ->> 'test_mode')::boolean;
  perform pg_temp.fails('select public.admin_like_everyone(false)', 'FORBIDDEN');
end $$;
reset role;
do $$ begin
  assert not has_function_privilege('anon', 'public.admin_like_everyone(boolean)', 'execute');
  assert not has_function_privilege('authenticated', 'private.skips_rules()', 'execute');
end $$;
