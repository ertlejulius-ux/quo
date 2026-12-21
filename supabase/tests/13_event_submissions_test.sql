-- Suggested events stay hidden until the team approves them.
\set ON_ERROR_STOP 1
reset role;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000031', 'ev1@test.local'),
  ('a0000000-0000-0000-0000-000000000032', 'ev2@test.local'),
  ('a0000000-0000-0000-0000-000000000033', 'ev3@test.local');
set role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000031', false);
select public.set_birthdate(date '2000-01-01');
select public.complete_onboarding('eventer', 'Eventer', 1::smallint, 'vienna', 'de', true);
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000032', false);
select public.set_birthdate(date '2000-01-01');
select public.complete_onboarding('viewer', 'Viewer', 1::smallint, 'vienna', 'de', true);
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000033', false);
select public.set_birthdate(date '2000-01-01');
select public.complete_onboarding('modster', 'Mod', 1::smallint, 'vienna', 'de', true);
reset role;
insert into public.admins (user_id, role) values ('a0000000-0000-0000-0000-000000000033', 'admin');
set role authenticated;

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000031', false);
do $$
declare ev uuid;
begin
  ev := public.submit_event('vienna', 'Lesung im Hof', now() + interval '2 days', 'Hof', 'https://example.org', 'culture');
  assert (select status from public.event_submissions where id = ev) = 'pending';
  begin
    insert into public.event_submissions (user_id, city_id, title, starts_at) values (auth.uid(), 'vienna', 'Direkt', now());
    assert false, 'no direct inserts';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.submit_event('vienna', 'Zu spät', now() + interval '400 days', null, null, 'music');
    assert false, 'date window';
  exception when others then assert sqlerrm = 'EVENT_DATE', sqlerrm;
  end;
  begin
    perform public.submit_event('vienna', 'Link', now() + interval '1 day', null, 'http://plain', 'music');
    assert false, 'https only';
  exception when check_violation then null;
  end;
  perform public.submit_event('vienna', 'Zwei', now() + interval '1 day', null, null, 'music');
  perform public.submit_event('vienna', 'Drei', now() + interval '1 day', null, null, 'music');
  perform public.submit_event('vienna', 'Vier', now() + interval '1 day', null, null, 'music');
  perform public.submit_event('vienna', 'Fünf', now() + interval '1 day', null, null, 'music');
  begin
    perform public.submit_event('vienna', 'Sechs', now() + interval '1 day', null, null, 'music');
    assert false, 'five open at most';
  exception when others then assert sqlerrm = 'EVENT_LIMIT', sqlerrm;
  end;
  assert (select count(*) from public.event_submissions) = 5, 'owner sees own pending';
  begin
    perform public.admin_review_event(ev, true);
    assert false, 'members cannot approve';
  exception when others then assert sqlerrm = 'FORBIDDEN', sqlerrm;
  end;
end $$;

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000032', false);
do $$ begin
  assert (select count(*) from public.event_submissions) = 0, 'others see nothing pending';
end $$;

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000033', false);
do $$ begin
  assert (select count(*) from public.event_submissions where status = 'pending') = 5, 'staff sees the queue';
  perform public.admin_review_event((select id from public.event_submissions where title = 'Lesung im Hof'), true);
  perform public.admin_review_event((select id from public.event_submissions where title = 'Zwei'), false);
end $$;

select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000032', false);
do $$ begin
  assert (select count(*) from public.event_submissions) = 1, 'approved one is visible';
  assert (select title from public.event_submissions) = 'Lesung im Hof';
  assert jsonb_array_length(public.get_recent_photos(7)) = 0, 'no photos yet';
end $$;

reset role;
select 'EVENT SUBMISSION TESTS PASSED' as result;
