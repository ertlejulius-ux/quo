-- Every city with more than 15,000 students has 225 quests with a place.
\set ON_ERROR_STOP 1
reset role;

do $$
declare
  u uuid := 'f1000000-0000-0000-0000-000000000001';
  started timestamptz; local_days int := 0; picked uuid; r jsonb;
begin
  assert (select count(*) from public.quests where slug like 'spot-%') = 62 * 225;
  assert (select count(*) from (select city_id from public.quests where slug like 'spot-%'
          group by city_id having count(*) = 225 and count(distinct place) = 25
            and count(*) filter (where tier = 'social_light') between 40 and 75) x) = 62, 'same amount for every city';
  assert (select count(*) from public.quest_translations t join public.quests q on q.id = t.quest_id
          where q.slug like 'spot-%') = 62 * 450, 'German and English';
  assert not exists (select 1 from public.quests q join public.quest_translations t on t.quest_id = q.id and t.language = 'de'
          where q.slug like 'spot-%' group by q.city_id, q.place, t.title having count(*) > 1), 'no task twice at one place';

  insert into auth.users (id, email) values (u, 'q2@test.local');
  perform set_config('request.jwt.claim.sub', u::text, false);
  perform public.set_birthdate(date '2000-01-01');
  perform public.complete_onboarding('spot_test', 'Spot', 2::smallint, 'de-2849483', 'de', true);

  started := clock_timestamp();
  for i in 1..200 loop
    picked := private.pick_quest(u, 'de-2849483', array['explore','social_light'], null);
    if (select city_id from public.quests where id = picked) is not null then
      local_days := local_days + 1;
    end if;
  end loop;
  raise notice 'local % of 200, % ms each', local_days, round(extract(epoch from clock_timestamp() - started) * 1000 / 200, 1);
  assert local_days between 60 and 150, 'a mix of local and general quests';

  begin
    perform public.admin_list_quests('de');
    raise exception 'admins only';
  exception when others then
    if sqlerrm = 'admins only' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
  r := public.admin_list_quests('de', 'steinerne', 'all', 'de-2849483', null, 100);
  assert jsonb_array_length(r) = 9 and r -> 0 ->> 'place' = 'Steinerne Brücke', 'search by place';
  assert jsonb_array_length(public.admin_list_quests('de', null, 'main', null, null, 100)) = 100;
end $$;
