-- One proof, multiple personal credits. Use separate accounts from the admin suite.
\set ON_ERROR_STOP 1
reset role;
-- The freeze migration switched these off; the tests check the features themselves.
update public.feature_flags set enabled = true where key in ('together','city_events','weekend','memories','campus');
insert into auth.users(id) select ('10000000-0000-0000-0000-00000000000'||n)::uuid from generate_series(1,5) n;
do $$
declare person uuid;
begin
  for person in select id from auth.users where id::text like '10000000-%' loop
    perform set_config('request.jwt.claim.sub',person::text,false);
    perform public.set_birthdate(date '2000-01-01');
    perform public.complete_onboarding('guest_'||right(person::text,1),'Guest',1::smallint,'vienna','de',true);
  end loop;
end $$;
insert into storage.objects(bucket_id,name)
select 'proofs',id||'/'||name||'.jpg' from auth.users cross join unnest(array['rear','selfie']) name
where id::text like '10000000-%';
insert into public.friendships(requester_id,addressee_id,status)
select '10000000-0000-0000-0000-000000000001',id,'accepted' from auth.users
where id::text like '10000000-%' and right(id::text,1)<>'1';

set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',false);
do $$
declare
  list jsonb := public.get_outings('de');
  quest uuid := (select (x->'quest'->>'id')::uuid from jsonb_array_elements(list) x where x->>'kind'='campus' limit 1);
  result jsonb;
  inbox jsonb;
begin
  assert quest is not null;
  assert not exists(select from jsonb_array_elements(list) x where x->>'place' like 'Graz%');
  assert exists(select from jsonb_array_elements(list) x where x->>'kind'='weekend')
    = (extract(isodow from now() at time zone 'Europe/Vienna')>=5);
  result := public.complete_outing(quest,auth.uid()||'/rear.jpg',auth.uid()||'/selfie.jpg',
    null,null,null,null,null,'de',true,array['10000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000004']::uuid[]);
  assert (result->>'together')::boolean;
  assert public.get_today()->'main'->>'id'=quest::text;
  inbox := public.my_participations();
  assert jsonb_array_length(inbox)=3;
  assert length(inbox->0->>'code')=6;
  assert (select jsonb_array_length(tagged_users) from public.get_feed() where is_own)=0;
end $$;
reset role;
select set_config('test.pin',pin,false) from private.participations where guest='10000000-0000-0000-0000-000000000002';
select set_config('test.id',id::text,false) from private.participations where guest='10000000-0000-0000-0000-000000000002';
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000005',false);
do $$ begin
  assert public.my_participations()='[]'::jsonb;
  begin
    perform public.answer_participation(current_setting('test.id')::uuid,true,current_setting('test.pin'));
    assert false;
  exception when others then assert sqlerrm='REQUEST_NOT_FOUND',sqlerrm; end;
  begin
    perform 1 from private.participations;
    assert false;
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',false);
do $$
declare
  invite jsonb := public.my_participations()->0;
  key uuid := (invite->>'id')::uuid;
  pin text := current_setting('test.pin');
  day date := (now() at time zone 'Europe/Vienna')::date;
  xp integer;
  journal jsonb;
begin
  assert invite->>'code' is null;
  assert public.answer_participation(key,true,'wrong')=-1;
  xp := public.answer_participation(key,true,lower(pin));
  assert xp>0;
  assert public.answer_participation(key,true,pin)=0;
  assert (public.get_my_progress()->>'current_streak')::integer=1;
  assert public.my_participations()='[]'::jsonb;
  assert public.get_today()->>'completed_slot'='main';
  assert (select count(*) from public.get_feed() where is_own)=0;
  assert (select count(*) from public.get_feed() where not is_own)=1;
  assert jsonb_array_length(public.get_profile(auth.uid())->'recent')=0;
  journal := public.get_memories(day);
  assert jsonb_array_length(journal)=1 and journal->0->>'back' is null;
  assert (journal->0->>'xp')::int=xp;
  begin
    perform public.complete_quest((public.get_today()->'easy'->>'id')::uuid,auth.uid()||'/rear.jpg',auth.uid()||'/selfie.jpg');
    assert false;
  exception when others then assert sqlerrm='ALREADY_COMPLETED',sqlerrm; end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',false);
do $$ begin
  perform public.answer_participation((public.my_participations()->0->>'id')::uuid,false,null);
  assert public.my_participations()='[]'::jsonb;
  assert (public.get_my_progress()->>'quests_total')::integer=0;
end $$;
reset role;
-- Simulate next morning after the new daily quest bridged a frozen day.
update public.quest_completions set quest_date=private.today()-1,created_at=now()-interval '1 day',
  week_start=private.week_start(private.today()-1) where user_id='10000000-0000-0000-0000-000000000001';
select set_config('test.pin',pin,false) from private.participations where guest='10000000-0000-0000-0000-000000000004';
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000004',false);
update public.profiles set current_streak=1,longest_streak=1,last_completed_on=private.today()-2,streak_freezes=1 where id=auth.uid();
insert into public.quest_completions(user_id,quest_id,slot,quest_date,week_start,xp_awarded,participant)
select auth.uid(),quest_id,'main',private.today()-2,private.week_start(private.today()-2),25,true
from private.outings where kind='weekend' limit 1;
set role authenticated;
do $$
declare
  today jsonb := public.get_today();
  guest_id uuid := (public.my_participations()->0->>'id')::uuid;
begin
  perform public.complete_quest((today->'easy'->>'id')::uuid,auth.uid()||'/rear.jpg',auth.uid()||'/selfie.jpg');
  assert (select count(*) from public.streak_frozen_days)=1;
  assert public.answer_participation(guest_id,true,current_setting('test.pin'))>0;
  assert (select count(*) from public.streak_frozen_days)=0;
  assert (public.get_my_progress()->>'current_streak')::int=3;
  assert (public.get_my_progress()->>'streak_freezes')::int>=1;
  assert public.get_today()->>'completed_slot'='easy';
end $$;
reset role;
