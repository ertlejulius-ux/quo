-- Photos sent later, quests at home after dark, cleaning up, rights.
\set ON_ERROR_STOP 1
reset role;
insert into auth.users (id, email)
select ('9d000000-0000-0000-0000-00000000000' || n)::uuid, 'd' || n || '@test.local' from generate_series(1, 2) n;
-- These tests stand at one spot. Quests with a fixed place would sometimes be too far away.
update public.quests set active = false where latitude is not null;

set role authenticated;
do $$ begin
  for n in 1..2 loop
    perform set_config('request.jwt.claim.sub', '9d000000-0000-0000-0000-00000000000' || n, false);
    perform public.set_birthdate(date '2000-01-01');
    perform public.complete_onboarding('later_' || n, 'Later ' || n, 2::smallint, 'graz', 'de', true);
  end loop;
end $$;
reset role;
insert into storage.objects (bucket_id, name)
select 'proofs', format('9d000000-0000-0000-0000-00000000000%s/%s%s.jpg', u, s, i)
from generate_series(1, 2) u, unnest(array['b', 'f']) s, generate_series(1, 6) i;
create function pg_temp.me(n int) returns void language sql as
$$ select set_config('request.jwt.claim.sub', '9d000000-0000-0000-0000-00000000000' || n, false) $$;
create function pg_temp.p(u int, s text, i int) returns text language sql as
$$ select format('9d000000-0000-0000-0000-00000000000%s/%s%s.jpg', u, s, i) $$;
create function pg_temp.err(p_sql text, p_error text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'should have failed with %: %', p_error, p_sql;
exception when others then
  if sqlerrm <> p_error then raise exception 'expected %, got %', p_error, sqlerrm; end if;
end $$;
create function pg_temp.q(c jsonb, k text) returns uuid language sql as
$$ select (x -> 'quest' ->> 'id')::uuid from jsonb_array_elements(c -> 'cards') x where x ->> 'kind' = k limit 1 $$;

set role authenticated;
-- After dark there is one more card, for at home.
do $$
declare c jsonb;
begin
  perform pg_temp.me(1);
  c := public.get_choices('de');
  assert jsonb_array_length(c -> 'cards') = 3 and not (c ->> 'dark')::boolean and (c ->> 'month')::int = 0, c::text;
  perform set_config('t.dark', 'yes', false);
  c := public.get_choices('de');
  assert jsonb_array_length(c -> 'cards') = 4 and (c ->> 'dark')::boolean and pg_temp.q(c, 'home') is not null, c::text;
  assert jsonb_array_length(public.get_choices('de') -> 'cards') = 4, 'only one more';
  perform set_config('t.dark', '', false);
end $$;

-- The same photos sent twice count once, and the time keeps the id from the phone.
do $$
declare c jsonb; r jsonb; again jsonb; cid uuid := gen_random_uuid(); t timestamptz := greatest(now() - interval '20 minutes', private.today()::timestamp at time zone 'Europe/Vienna');
begin
  c := public.get_choices('de');
  r := public.complete_choice(pg_temp.q(c, 'own'), pg_temp.p(1,'b',1), pg_temp.p(1,'f',1), 47.07, 15.44, 10, p_away => true, p_done_at => t, p_client_id => cid);
  again := public.complete_choice(pg_temp.q(c, 'own'), pg_temp.p(1,'b',2), pg_temp.p(1,'f',2), 47.07, 15.44, 10, p_away => true, p_done_at => t, p_client_id => cid);
  assert r ->> 'completion_id' = again ->> 'completion_id' and (again ->> 'done')::int = 1, again::text;
  c := public.get_choices('de');
  assert jsonb_array_length(c -> 'time') = 1 and c -> 'time' -> 0 ->> 'id' = cid::text
    and (c -> 'time' -> 0 ->> 'starts_at')::timestamptz = t and (c ->> 'month')::int = 1, c::text;
  -- Without an id from the phone everything is as before.
  perform pg_temp.err(format('select public.complete_choice(%L, %L, %L, 47.07, 15.44, 10, p_away => true)', pg_temp.q(c, 'own'), pg_temp.p(1,'b',2), pg_temp.p(1,'f',2)), 'ALREADY_COMPLETED');
  perform set_config('t.brave', pg_temp.q(c, 'brave')::text, false);
end $$;
reset role;

-- Another day: the quests of that day count, for that day.
insert into public.daily_choices (user_id, quest_date, city_id, city_quest_id, own_quest_id, brave_quest_id)
select user_id, quest_date - 1, city_id, city_quest_id, own_quest_id, brave_quest_id from public.daily_choices
where user_id = '9d000000-0000-0000-0000-000000000001' and quest_date = private.today();
set role authenticated;
do $$
declare q uuid := current_setting('t.brave'); r jsonb; y timestamptz := now() - interval '24 hours';
begin
  r := public.complete_choice(q, pg_temp.p(1,'b',2), pg_temp.p(1,'f',2), 47.07, 15.44, 10, p_away => true, p_done_at => y, p_client_id => gen_random_uuid());
  assert (r ->> 'done')::int = 1, 'today stays as it was';
  perform pg_temp.err(format('select public.complete_choice(%L, %L, %L, 47.07, 15.44, 10, p_away => true, p_done_at => %L)', q, pg_temp.p(1,'b',3), pg_temp.p(1,'f',3), now() - interval '4 days'), 'TOO_LATE');
  perform pg_temp.err(format('select public.complete_choice(%L, %L, %L, 47.07, 15.44, 10, p_away => true, p_done_at => %L)', q, pg_temp.p(1,'b',3), pg_temp.p(1,'f',3), now() - interval '2 days'), 'QUEST_NOT_ASSIGNED');
end $$;
reset role;
do $$ begin
  assert (select quest_date from public.quest_completions where user_id = '9d000000-0000-0000-0000-000000000001' and photo_back_path like '%/b2.jpg') = private.today() - 1;
  assert (select last_completed_on from public.profiles where id = '9d000000-0000-0000-0000-000000000001') = private.today(), 'never goes back';
end $$;

-- Another city in the meantime: the quest from before still counts.
set role authenticated;
do $$ begin
  perform pg_temp.me(2);
  perform set_config('t.old', pg_temp.q(public.get_choices('de'), 'city')::text, false);
end $$;
reset role;
update public.profiles set city_id = 'vienna' where id = '9d000000-0000-0000-0000-000000000002';
set role authenticated;
do $$
declare r jsonb; t timestamptz := now() - interval '5 minutes';
begin
  assert public.get_choices('de') ->> 'city_id' = 'vienna';
  r := public.complete_choice(current_setting('t.old')::uuid, pg_temp.p(2,'b',1), pg_temp.p(2,'f',1), 47.07, 15.44, 10, p_away => true, p_client_id => gen_random_uuid());
  assert (r ->> 'done')::int = 1, r::text;
  -- An event that is over by the time the photos arrive.
  r := public.complete_event('Konzert', now() - interval '26 hours', now() - interval '24 hours', pg_temp.p(2,'b',2), pg_temp.p(2,'f',2), 47.07, 15.44, p_away => true, p_done_at => now(), p_client_id => gen_random_uuid());
  raise exception 'too late for an event';
exception when others then
  if sqlerrm <> 'EVENT_NOT_NOW' then raise; end if;
end $$;
reset role;

-- Loose photos: only old ones, only one's own, never those of a post.
update storage.objects set created_at = now() - interval '5 days'
where name in (pg_temp.p(1,'b',1), pg_temp.p(1,'b',4), pg_temp.p(2,'b',4));
set role authenticated;
do $$ begin
  perform pg_temp.me(1);
  assert (select array_agg(x) from public.my_loose_photos() x) = array[pg_temp.p(1,'b',4)];
end $$;

-- No writing where no rule allows it, everything else still works.
do $$
declare t text;
begin
  for t in select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' loop
    assert not has_table_privilege('authenticated', 'public.' || quote_ident(t), 'truncate'), t;
    assert not has_table_privilege('anon', 'public.' || quote_ident(t), 'insert,update,delete,truncate') or exists (
      select 1 from pg_policy where polrelid = ('public.' || quote_ident(t))::regclass and polcmd <> 'r'), t;
  end loop;
  assert not has_table_privilege('authenticated', 'public.quest_completions', 'insert');
  assert has_any_column_privilege('authenticated', 'public.profiles', 'update');
  assert has_table_privilege('authenticated', 'public.comments', 'delete');
  assert not has_function_privilege('anon', 'public.my_loose_photos()', 'execute');
end $$;
reset role;
