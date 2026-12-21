reset role;
begin;
insert into auth.users(id) select ('60000000-0000-0000-0000-00000000000'||n)::uuid from generate_series(1,3) n;
do $$
declare u uuid; q jsonb; target text;
begin
 assert (select count(*) from public.cities where active)>=15978;
 for u in select id from auth.users where id::text like '60000000-%' loop
   target:=(array['de-2950159','at-2775220','ch-2657896'])[right(u::text,1)::int];
   perform set_config('request.jwt.claim.sub',u::text,false);
   perform public.set_birthdate(date '2000-01-01');
   perform public.complete_onboarding('dach_'||right(u::text,1),'Dach',1::smallint,target,'de',true);
   q:=public.get_today('de');
   assert q->'main'->>'title' is not null and q->'easy'->>'title' is not null;
   assert not exists(select from public.quests where id=(q->'main'->>'id')::uuid and city_id<>target);
 end loop;
 update public.profiles set city_id='vienna' where id=u;
 update public.daily_assignments set main_quest_id=(select id from public.quests where slug='vie-naschmarkt'),rerolls=1 where user_id=u;
 update public.profiles set city_id='de-2950159' where id=u;
 assert exists(select from public.daily_assignments a join public.quests q on q.id=a.main_quest_id where a.user_id=u and (q.city_id is null or q.city_id='de-2950159') and a.rerolls=1);
end $$;
insert into public.friendships(requester_id,addressee_id,status) values
 ('60000000-0000-0000-0000-000000000001','60000000-0000-0000-0000-000000000002','accepted'),
 ('60000000-0000-0000-0000-000000000001','60000000-0000-0000-0000-000000000003','accepted');
insert into public.quest_completions(id,user_id,quest_id,slot,quest_date,week_start,photo_back_path,photo_front_path,xp_awarded)
 select '61000000-0000-0000-0000-000000000001',user_id,main_quest_id,'main',quest_date,private.week_start(quest_date),'a','b',25
 from public.daily_assignments where user_id='60000000-0000-0000-0000-000000000001';
set role authenticated;
select set_config('request.jwt.claim.sub','60000000-0000-0000-0000-000000000002',false);
insert into public.selfie_replies(completion_id,jpeg) values('61000000-0000-0000-0000-000000000001','/9j/test');
do $$ begin assert (select count(*) from public.selfie_replies)=1; end $$;
select set_config('request.jwt.claim.sub','60000000-0000-0000-0000-000000000003',false);
do $$ begin assert not exists(select from public.selfie_replies); end $$;
select set_config('request.jwt.claim.sub','60000000-0000-0000-0000-000000000001',false);
do $$ begin
 assert (select count(*) from public.selfie_replies)=1;
 delete from public.selfie_replies;
 assert not exists(select from public.selfie_replies);
end $$;
reset role;
set role service_role;
do $$
begin
 assert public.stage_city_events(jsonb_build_array(jsonb_build_object(
   'external_id','ticketmaster:TestDE','city_id','de-2950159','title','Konzert',
   'place','Berlin','source_url','https://example.com/',
   'starts_at',now()+interval '2 hours','ends_at',now()+interval '4 hours')))=1;
end $$;
reset role;
rollback;
