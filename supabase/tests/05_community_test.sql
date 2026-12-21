reset role;
begin;
insert into auth.users(id) select ('50000000-0000-0000-0000-00000000000'||n)::uuid from generate_series(1,3) n;
do $$
declare u uuid;
begin
 for u in select id from auth.users where id::text like '50000000-%' loop
 perform set_config('request.jwt.claim.sub',u::text,false);
 perform public.set_birthdate(date '2000-01-01');
 perform public.complete_onboarding('story_'||right(u::text,1),'Story',1::smallint,'vienna','de',true);
 end loop;
end $$;
insert into public.friendships(requester_id,addressee_id,status) values
 ('50000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000002','accepted');
set role authenticated;
select set_config('request.jwt.claim.sub','50000000-0000-0000-0000-000000000001',false);
insert into storage.objects(bucket_id,name) values ('stories',auth.uid()||'/ab.mp4'),('stories',auth.uid()||'/cd.jpg');
select public.publish_story(auth.uid()||'/ab.mp4',auth.uid()||'/cd.jpg');
select public.submit_quest_idea('Find a quiet spot');
do $$ begin
 assert not exists(select from public.quest_ideas);
 assert (select count(*) from public.story_feed())=1;
end $$;
select set_config('request.jwt.claim.sub','50000000-0000-0000-0000-000000000002',false);
do $$ begin
 assert (select count(*) from public.story_feed())=1;
 assert (select count(*) from storage.objects where bucket_id='stories')=2;
 perform public.remove_story((select id from public.story_feed() limit 1));
 assert (select count(*) from public.story_feed())=1;
end $$;
select set_config('request.jwt.claim.sub','50000000-0000-0000-0000-000000000003',false);
do $$ begin
 assert not exists(select from public.story_feed());
 assert not exists(select from storage.objects where bucket_id='stories');
end $$;
reset role;
update public.friend_stories set expires_at=now()-interval '1 second';
set role authenticated;
select set_config('request.jwt.claim.sub','50000000-0000-0000-0000-000000000002',false);
do $$ begin
 assert not exists(select from public.story_feed());
 assert not exists(select from storage.objects where bucket_id='stories');
end $$;
select set_config('request.jwt.claim.sub','50000000-0000-0000-0000-000000000001',false);
do $$ begin
  assert (select count(*) from public.my_expired_story_files())=1;
  perform public.forget_expired_stories(array(select id from public.my_expired_story_files()));
  assert not exists(select from public.my_expired_story_files());
end $$;
rollback;
reset role;
