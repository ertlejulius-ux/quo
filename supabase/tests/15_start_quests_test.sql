-- New quests are complete, name their place, and skipped quests pause for a week.
\set ON_ERROR_STOP 1
reset role;

do $$
declare
  u uuid := 'f0000000-0000-0000-0000-000000000001';
  qa uuid; qb uuid; qc uuid; picked uuid;
begin
  assert (select count(*) from public.quests where slug like 'start-%') = 148;
  assert (select count(*) from public.quests where slug like 'start-vienna-%' and city_id = 'vienna' and place is not null) = 45;
  assert (select count(*) from public.quests where slug like 'start-graz-%' and city_id = 'graz' and place is not null) = 45;
  assert (select count(*) from public.quests where slug like 'start-%' and latitude is not null) = 0, 'no location check';
  assert (select count(*) from public.quest_translations t join public.quests q on q.id = t.quest_id where q.slug like 'start-%') = 296;
  assert private.quest_json((select id from public.quests where slug = 'start-vienna-01'), 'de') ->> 'place' = 'Hoher Markt';

  insert into auth.users (id, email) values (u, 'q1@test.local');
  perform set_config('request.jwt.claim.sub', u::text, false);
  perform public.set_birthdate(date '2000-01-01');
  perform public.complete_onboarding('skip_test', 'Skip', 2::smallint, 'vienna', 'de', true);

  -- A tier with exactly three quests makes the choice predictable.
  update public.quests set active = false where tier = 'brave';
  insert into public.quests (slug, tier, xp) values ('t-skip-a','brave',75) returning id into qa;
  insert into public.quests (slug, tier, xp) values ('t-skip-b','brave',75) returning id into qb;
  insert into public.quests (slug, tier, xp) values ('t-skip-c','brave',75) returning id into qc;
  delete from public.daily_assignments where user_id = u;
  insert into public.daily_assignments (user_id, quest_date, main_quest_id, easy_quest_id, alt_rolls) values
    (u, private.today() - 1, qa, qc, 0),   -- qc was never rolled, so never seen
    (u, private.today() - 3, qb, qc, 0);
  for i in 1..15 loop
    assert private.pick_quest(u, 'vienna', array['brave'], null) = qc, 'skipped quests pause, unseen ones do not';
  end loop;
  assert private.pick_quest(u, 'vienna', array['brave'], array[qc]) = qb, 'all shown: longest ago first';
  update public.daily_assignments set alt_rolls = 1 where user_id = u and quest_date = private.today() - 1;
  for i in 1..15 loop
    assert private.pick_quest(u, 'vienna', array['brave'], null) = qb, 'a rolled alternative counts as seen';
  end loop;
  -- After seven days it may come back.
  update public.daily_assignments set quest_date = private.today() - 7 where user_id = u and main_quest_id = qa;
  assert private.pick_quest(u, 'vienna', array['brave'], array[qc]) = qa, 'back after a week';
end $$;
