-- Minutes: less at once, more from tomorrow. The week in photos.
\set ON_ERROR_STOP 1
reset role;
insert into auth.users (id, email) values ('9e000000-0000-0000-0000-000000000001', 'e1@test.local'), ('9e000000-0000-0000-0000-000000000002', 'e2@test.local');
set role authenticated;
do $$ begin
  for n in 1..2 loop
    perform set_config('request.jwt.claim.sub', '9e000000-0000-0000-0000-00000000000' || n, false);
    perform public.set_birthdate(date '2000-01-01');
    perform public.complete_onboarding('rules_' || n, 'Rules ' || n, 2::smallint, 'graz', 'de', true);
  end loop;
  perform set_config('request.jwt.claim.sub', '9e000000-0000-0000-0000-000000000001', false);
end $$;
reset role;
insert into storage.objects (bucket_id, name)
select 'proofs', format('9e000000-0000-0000-0000-000000000001/%s%s.jpg', s, i) from unnest(array['b', 'f']) s, generate_series(1, 2) i;
set role authenticated;

do $$
declare r jsonb; c jsonb; q uuid; w jsonb;
begin
  -- Setting up: any length at once.
  r := public.set_my_rules(p_minutes => 60);
  assert (r ->> 'minutes')::int = 60 and r ->> 'minutes_next' is null, r::text;
  w := public.get_week_review();
  assert (w ->> 'quests')::int = 0 and w -> 'photos' = '[]'::jsonb, w::text;

  c := public.get_choices('de');
  select (x -> 'quest' ->> 'id')::uuid into q from jsonb_array_elements(c -> 'cards') x where x ->> 'kind' = 'own';
  perform public.complete_choice(q, '9e000000-0000-0000-0000-000000000001/b1.jpg', '9e000000-0000-0000-0000-000000000001/f1.jpg', 47.07, 15.44, 10, p_away => true);
  assert (public.get_choices('de') -> 'time' -> 0 ->> 'minutes')::int = 60;

  -- More: from tomorrow. What was earned stays.
  r := public.set_my_rules(p_minutes => 90);
  assert (r ->> 'minutes')::int = 60 and (r ->> 'minutes_next')::int = 90, r::text;
  r := public.set_my_rules(p_weekly_goal => 4);
  assert (r ->> 'minutes_next')::int = 90 and (r ->> 'weekly_goal')::int = 4, r::text;
  -- Less: at once, also for the time of today, and tomorrow's plan is gone.
  r := public.set_my_rules(p_minutes => 20);
  assert (r ->> 'minutes')::int = 20 and r ->> 'minutes_next' is null, r::text;
  assert (public.get_choices('de') -> 'time' -> 0 ->> 'minutes')::int = 20;
  perform public.set_my_rules(p_minutes => 0);
  assert (public.get_choices('de') -> 'time' -> 0 ->> 'minutes')::int = 0;
  perform public.set_my_rules(p_minutes => 45);
end $$;
reset role;
update public.user_rules set minutes_from = private.today() where user_id = '9e000000-0000-0000-0000-000000000001';
set role authenticated;
do $$
declare r jsonb := public.get_my_rules(); w jsonb;
begin
  assert (r ->> 'minutes')::int = 45 and r ->> 'minutes_next' is null, r::text;
  assert (public.get_choices('de') -> 'time' -> 0 ->> 'minutes')::int = 0, 'the time of today stays as it is';

  w := public.get_week_review();
  assert (w ->> 'quests')::int = 1 and (w ->> 'days')::int = 1 and (w ->> 'places')::int = 1
    and w -> 'photos' -> 0 ->> 'back' like '%/b1.jpg' and w -> 'photos' -> 0 ->> 'title' <> '', w::text;
  assert (public.get_week_review((w ->> 'week')::date - 7) ->> 'quests')::int = 0;
  -- Only your own.
  perform set_config('request.jwt.claim.sub', '9e000000-0000-0000-0000-000000000002', false);
  assert (public.get_week_review() ->> 'quests')::int = 0;
end $$;
reset role;
