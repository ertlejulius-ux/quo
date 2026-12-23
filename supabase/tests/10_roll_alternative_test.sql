-- The alternative quest is rolled at random, a limited number of times per day.
\set ON_ERROR_STOP 1
reset role;

do $$ begin
  assert private.cfg_int('quests.rolls_per_day', 0) = 3, 'three rolls by default';
end $$;
update public.app_config set value = '3' where key = 'quests.rolls_per_day';
insert into auth.users (id, email) values ('a0000000-0000-0000-0000-000000000001', 'roll1@test.local');
set role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000001', false);
select public.set_birthdate(date '2000-01-01');
select public.complete_onboarding('roller', 'Roller', 1::smallint, 'vienna', 'de', true);

do $$
declare
  t0 jsonb;
  t1 jsonb;
  t2 jsonb;
  t3 jsonb;
begin
  t0 := public.get_today('de');
  assert (t0 ->> 'alt_rolls')::int = 0, 'nothing rolled yet';
  assert (t0 ->> 'alt_rolls_left')::int = 3, 'three rolls when set to three';

  t1 := public.roll_alternative('de');
  assert (t1 ->> 'alt_rolls')::int = 1;
  assert (t1 ->> 'alt_rolls_left')::int = 2;
  assert t1 -> 'easy' ->> 'id' <> t1 -> 'main' ->> 'id', 'alternative differs from main';
  assert t1 -> 'easy' ->> 'id' <> t0 -> 'easy' ->> 'id', 'alternative differs from the old one';
  assert t1 -> 'main' ->> 'id' = t0 -> 'main' ->> 'id', 'main quest is untouched';
  assert (public.get_today('de') -> 'easy' ->> 'id') = t1 -> 'easy' ->> 'id', 'result stays';

  t2 := public.roll_alternative('de');
  t3 := public.roll_alternative('de');
  assert (t3 ->> 'alt_rolls_left')::int = 0;
  assert t3 -> 'easy' ->> 'id' <> t2 -> 'easy' ->> 'id', 'every roll lands on something new';
  begin
    perform public.roll_alternative('de');
    assert false, 'only three rolls';
  exception when others then assert sqlerrm = 'NO_REROLLS_LEFT', sqlerrm;
  end;
end $$;

-- Without the reroll flag there is exactly one roll.
reset role;
insert into auth.users (id, email) values ('a0000000-0000-0000-0000-000000000002', 'roll2@test.local');
update public.feature_flags set enabled = false where key = 'quest_reroll';
set role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000002', false);
select public.set_birthdate(date '2000-01-01');
select public.complete_onboarding('roller2', 'Roller 2', 1::smallint, 'vienna', 'de', true);
do $$ begin
  assert (public.get_today('de') ->> 'alt_rolls_left')::int = 1;
  perform public.roll_alternative('de');
  assert (public.get_today('de') ->> 'alt_rolls_left')::int = 0;
  begin
    perform public.roll_alternative('de');
    assert false, 'flag off: one roll only';
  exception when others then assert sqlerrm = 'NO_REROLLS_LEFT', sqlerrm;
  end;
end $$;
reset role;
update public.feature_flags set enabled = true where key = 'quest_reroll';
select 'ROLL TESTS PASSED' as result;
