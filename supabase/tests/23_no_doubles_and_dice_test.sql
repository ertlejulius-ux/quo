-- The same task never comes twice on one day, not soon again either, and the dice give another one.
\set ON_ERROR_STOP 1
reset role;
-- Left over from another test, they have no title to compare.
update public.quests q set active = false where not exists (select 1 from public.quest_translations t where t.quest_id = q.id);
insert into auth.users (id, email) values ('9b000000-0000-0000-0000-000000000001', 'd1@test.local');
select set_config('request.jwt.claim.sub', '9b000000-0000-0000-0000-000000000001', false);
set role authenticated;
select public.set_birthdate(date '2000-01-01');
select public.complete_onboarding('dice_1', 'Dice 1', 2::smallint, 'graz', 'de', true);
reset role;

-- 60 days in a row, every second personal quest is done.
do $$
declare
  me uuid := '9b000000-0000-0000-0000-000000000001';
  today date := private.today();
  d date; own uuid; brave uuid; city uuid; home uuid;
  seen_before int; done_before int;
begin
  for i in 0..59 loop
    d := today - 60 + i;
    city := private.city_quest('graz', d);
    own := private.pick_choice(me, 'graz', d, array['easy', 'explore'], array[city], false, false, array['music']);
    brave := private.pick_choice(me, 'graz', d, array['social_light', 'brave'], array[city, own], false, false, array['music']);
    home := private.pick_choice(me, 'graz', d, array['easy', 'explore', 'social_light'], array[city, own, brave], true, false, array['music']);
    assert (select count(distinct private.task_of(x)) = 4 from unnest(array[city, own, brave, home]) x), 'twice on one day';
    select count(*) into done_before from public.quest_completions c where c.user_id = me and private.task_of(c.quest_id) = private.task_of(own);
    assert done_before = 0, 'done less than two months ago: ' || private.task_of(own);
    select count(*) into seen_before from public.daily_choices p where p.user_id = me and p.quest_date between d - 21 and d - 1
      and private.task_of(own) in (private.task_of(p.city_quest_id), private.task_of(p.own_quest_id), private.task_of(p.brave_quest_id));
    assert seen_before = 0, 'shown less than three weeks ago: ' || private.task_of(own);
    insert into public.daily_choices (user_id, quest_date, city_id, city_quest_id, own_quest_id, brave_quest_id, home_quest_ids)
      values (me, d, 'graz', city, own, brave, array[home]);
    if i % 2 = 0 then
      insert into public.quest_completions (user_id, quest_id, quest_date, week_start, slot, photo_back_path, photo_front_path, xp_awarded)
        values (me, own, d, private.week_start(d), 'main', me || '/b' || i || '.jpg', me || '/f' || i || '.jpg', 0);
    end if;
  end loop;
  assert (select count(distinct private.task_of(quest_id)) = count(*) from public.city_days where city_id = 'graz' and quest_date between today - 60 and today - 1), 'city quest repeats';
end $$;

set role authenticated;
do $$
declare
  a jsonb := public.get_choices('de');
  b jsonb;
  all_seen text[] := array(select c -> 'quest' ->> 'title' from jsonb_array_elements(a -> 'cards') c);
begin
  assert (a ->> 'rolls_left')::int = 3, a ->> 'rolls_left';
  for i in 1..3 loop
    b := public.roll_choice('de');
    assert (b ->> 'rolls_left')::int = 3 - i, 'one roll less';
    assert exists (select 1 from jsonb_array_elements(b -> 'cards') c where c -> 'quest' ->> 'id' = b ->> 'rolled' and c ->> 'kind' = 'own'), 'the rolled one is there';
    assert not (select c -> 'quest' ->> 'title' from jsonb_array_elements(b -> 'cards') c where c ->> 'kind' = 'own') = any (all_seen), 'something new';
    assert (select c -> 'quest' ->> 'id' from jsonb_array_elements(b -> 'cards') c where c ->> 'kind' = 'city')
         = (select c -> 'quest' ->> 'id' from jsonb_array_elements(a -> 'cards') c where c ->> 'kind' = 'city'), 'the city quest stays';
    all_seen := all_seen || (select c -> 'quest' ->> 'title' from jsonb_array_elements(b -> 'cards') c where c ->> 'kind' = 'own');
  end loop;
  begin
    perform public.roll_choice('de');
    raise exception 'should have failed';
  exception when others then assert sqlerrm like '%NO_REROLLS_LEFT%', sqlerrm; end;
end $$;

-- A day in bed: the dice give another quest for home.
reset role;
update public.daily_choices set rolls = 0 where user_id = '9b000000-0000-0000-0000-000000000001' and quest_date = private.today();
set role authenticated;
do $$
declare b jsonb := public.set_sick_day('de'); n int := jsonb_array_length(b -> 'cards');
begin
  b := public.roll_choice('de');
  assert jsonb_array_length(b -> 'cards') = n, 'as many as before';
  assert (select bool_and(c ->> 'kind' = 'home') from jsonb_array_elements(b -> 'cards') c), 'all at home';
  assert exists (select 1 from jsonb_array_elements(b -> 'cards') c where c -> 'quest' ->> 'id' = b ->> 'rolled'), 'rolled is there';
end $$;
reset role;
do $$ begin
  assert not has_function_privilege('anon', 'public.roll_choice(text)', 'execute'), 'anon cannot roll';
  assert not has_function_privilege('authenticated', 'private.choices_json_base(uuid, text)', 'execute'), 'helper is private';
end $$;
