reset role;
begin;
do $$
begin
 assert (select count(*) from public.quests where slug like '37-%')=222;
 assert (select count(*) from private.emoji_catalog)=3963;
 assert not exists(select from public.quests where slug like '37-%' group by city_id having count(*)<>6);
 assert (select count(distinct city_id) from public.quests where slug like '37-%')=37;
 assert (select count(*) from public.quests where slug like '37-%' and latitude is not null)=74;
 assert not exists (select from public.quests q where slug like '37-%' and
   not exists (select from public.districts d where d.city_id=q.city_id));
 assert (select count(*) from public.quest_translations t join public.quests q on q.id=t.quest_id where slug like '37-%')=444;
end $$;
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
   assert (select count(*) from private.available_outings() o join public.quests t on t.id=o.quest_id
      where t.slug like '37-%' and t.city_id=target)=3;
   assert not exists(select from private.available_outings() o join public.quests t on t.id=o.quest_id
      where t.city_id<>target);
   q:=public.get_today('de');
   assert q->'main'->>'title' is not null and q->'easy'->>'title' is not null;
   assert not exists(select from public.quests where id=(q->'main'->>'id')::uuid and city_id<>target);
 end loop;
end $$;
insert into public.friendships(requester_id,addressee_id,status) values
 ('60000000-0000-0000-0000-000000000001','60000000-0000-0000-0000-000000000002','accepted'),
 ('60000000-0000-0000-0000-000000000001','60000000-0000-0000-0000-000000000003','accepted');
insert into public.quest_completions(id,user_id,quest_id,slot,quest_date,week_start,photo_back_path,photo_front_path,xp_awarded)
 select '61000000-0000-0000-0000-000000000001',user_id,main_quest_id,'main',quest_date,private.week_start(quest_date),'a','b',25
 from public.daily_assignments where user_id='60000000-0000-0000-0000-000000000001';
set role authenticated;
select set_config('request.jwt.claim.sub','60000000-0000-0000-0000-000000000002',false);
do $$
declare p uuid:='61000000-0000-0000-0000-000000000001';
begin
 perform public.react_to_post(p,'❤️');
 perform public.react_to_post(p,'👩🏽‍🚀');
 assert (select count(*)=1 and bool_and(mine and glyph='👩🏽‍🚀' and total=1) from public.feed_emojis(array[p]));
 begin
   perform public.react_to_post(p,'hello'); assert false;
 exception when foreign_key_violation then null; end;
 perform public.react_to_post(p,null);
 assert not exists(select from public.feed_emojis(array[p]));
end $$;
reset role;
rollback;
