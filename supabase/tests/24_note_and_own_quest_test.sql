-- A line about a quest, the question that asks for it, and quests people make up themselves.
\set ON_ERROR_STOP 1
reset role;
insert into auth.users (id, email)
select ('96000000-0000-0000-0000-00000000000' || n)::uuid, 'n' || n || '@test.local' from generate_series(1, 3) n;
set role authenticated;
do $$
begin
  for n in 1..3 loop
    perform set_config('request.jwt.claim.sub', '96000000-0000-0000-0000-00000000000' || n, false);
    perform public.set_birthdate(date '2000-01-01');
    perform public.complete_onboarding('note_' || n, 'Note ' || n, 2::smallint, 'graz', 'de', true);
  end loop;
end $$;
reset role;
-- 1 and 2 are friends, 3 is a stranger.
insert into public.friendships (requester_id, addressee_id, status, responded_at)
values ('96000000-0000-0000-0000-000000000001', '96000000-0000-0000-0000-000000000002', 'accepted', now());
insert into storage.objects (bucket_id, name)
select 'proofs', format('96000000-0000-0000-0000-00000000000%s/%s%s.jpg', u, s, i)
from generate_series(1, 3) u, unnest(array['b', 'f']) s, generate_series(1, 6) i;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', '96000000-0000-0000-0000-00000000000' || n, false) $$;
create function pg_temp.pic(u int, s text, i int) returns text language sql as $$ select format('96000000-0000-0000-0000-00000000000%s/%s%s.jpg', u, s, i) $$;
create function pg_temp.fails(p_sql text, p_code text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'should have failed with %: %', p_code, p_sql;
exception when others then
  if sqlerrm <> p_code then raise exception 'expected %, got %', p_code, sqlerrm; end if;
end $$;
create function pg_temp.own(p_title text, i int, p_extra text default '') returns text language sql as
$$ select format('select public.complete_choice(null, %L, %L, 47.07, 15.44, 10, p_away => true, p_title => %L%s)', pg_temp.pic(1,'b',i), pg_temp.pic(1,'f',i), p_title, p_extra) $$;

do $$
begin
  assert (select count(*) from private.task_questions) > 200, 'questions are there';
  assert private.clean_text(E'  a \n  b ', 10) = 'a b' and private.clean_text('   ', 10) is null and private.clean_text('abc def', 4) = 'abc';
  assert not exists (select 1 from public.quests q where q.active and (private.question_for(q.id, 'de') is null or private.question_for(q.id, 'en') is null)), 'every quest asks something';
  assert not exists (select 1 from public.city_days d join public.quests q on q.id = d.quest_id where q.slug = 'own-quest');
end $$;

set role authenticated;
select pg_temp.act(1);
do $$
declare c jsonb := public.get_choices('de'); q uuid; r jsonb; f record;
begin
  assert (select bool_and(length(x -> 'quest' ->> 'question') > 5) from jsonb_array_elements(c -> 'cards') x), 'each card has a question';
  select (x -> 'quest' ->> 'id')::uuid into q from jsonb_array_elements(c -> 'cards') x where x ->> 'kind' = 'own';
  -- As the app sends it, with a line and spaces around it.
  r := public.complete_choice(q, pg_temp.pic(1,'b',1), pg_temp.pic(1,'f',1), 47.07, 15.44, 10, p_away => true, p_note => E'  War kälter\nals gedacht ');
  perform set_config('t.first', r ->> 'completion_id', false);
  select * into f from public.get_feed('de') x where x.completion_id = (r ->> 'completion_id')::uuid;
  assert f.note = 'War kälter als gedacht', f.note;
  assert public.get_completion(f.completion_id, 'de') ->> 'note' = 'War kälter als gedacht';

  -- Not before the dice are used up.
  perform pg_temp.fails(pg_temp.own('Kaffee mit Mia', 2), 'QUEST_NOT_ASSIGNED');
  perform pg_temp.fails(pg_temp.own('  ', 2), 'TITLE_REQUIRED');
end $$;

select pg_temp.act(2);
do $$ begin
  assert (select note from public.get_feed('de') where completion_id = current_setting('t.first')::uuid) = 'War kälter als gedacht', 'friends read it';
end $$;
select pg_temp.act(3);
do $$ begin
  assert not exists (select 1 from public.get_feed('de') where completion_id = current_setting('t.first')::uuid);
  perform pg_temp.fails(format('select public.get_completion(%L)', current_setting('t.first')), 'NOT_FOUND');
  assert not exists (select 1 from public.quest_completions where note is not null), 'strangers read nothing';
end $$;

reset role;
update public.daily_choices set rolls = 3 where user_id = '96000000-0000-0000-0000-000000000001' and quest_date = private.today();
set role authenticated;
select pg_temp.act(1);
do $$
declare
  cid uuid := gen_random_uuid(); r jsonb; again jsonb; c jsonb; id uuid;
begin
  assert (public.get_choices('de') ->> 'rolls_left')::int = 0;
  -- The same rules as for every quest outside.
  perform pg_temp.fails(replace(pg_temp.own('Kaffee', 2), 'p_away => true', 'p_away => false'), 'TOO_CLOSE_TO_HOME');
  perform pg_temp.fails(replace(pg_temp.own('Kaffee', 2), '47.07, 15.44', 'null, null'), 'LOCATION_REQUIRED');
  r := public.complete_choice(null, pg_temp.pic(1,'b',2), pg_temp.pic(1,'f',2), 47.07, 15.44, 10, p_away => true, p_client_id => cid,
    p_title => ' Kaffee  mit Mia ', p_note => '', p_tagged_user_ids => array['96000000-0000-0000-0000-000000000002'::uuid]);
  again := public.complete_choice(null, pg_temp.pic(1,'b',3), pg_temp.pic(1,'f',3), 47.07, 15.44, 10, p_away => true, p_client_id => cid, p_title => 'Kaffee mit Mia');
  id := (r ->> 'completion_id')::uuid;
  assert again ->> 'completion_id' = r ->> 'completion_id', 'sent twice counts once';
  assert r ->> 'title' = 'Kaffee mit Mia' and r -> 'time' ->> 'source' = 'quest' and (r ->> 'done')::int = 2, r::text;
  assert public.get_completion(id) ->> 'title' = 'Kaffee mit Mia' and public.get_completion(id) ->> 'note' is null;
  c := public.get_choices('de');
  assert (select count(*) from jsonb_array_elements(c -> 'cards') x where x ->> 'kind' = 'mine' and (x ->> 'done')::boolean and x -> 'quest' ->> 'title' = 'Kaffee mit Mia') = 1, c::text;
  assert (select count(*) from jsonb_array_elements(public.get_photo_map('de') -> 'places') x where x ->> 'title' = 'Kaffee mit Mia') = 1, 'on the map';
  perform pg_temp.fails(pg_temp.own('Noch eine', 4), 'DAY_FULL');

  -- Deleting the photos takes every word along.
  perform public.delete_photo(id);
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.quest_completions where user_id = '96000000-0000-0000-0000-000000000001' and moderation_status = 'deleted' and note is null and event_title is null) = 1;
  assert not has_function_privilege('authenticated', 'private.question_for(uuid, text)', 'execute');
  assert not has_table_privilege('authenticated', 'private.task_questions', 'select');
  assert not exists (select 1 from pg_proc p where p.proname in ('complete_choice', 'complete_event', 'get_feed', 'get_group_feed') and has_function_privilege('anon', p.oid, 'execute'));
end $$;

-- An event with a line.
set role authenticated;
select pg_temp.act(2);
do $$ declare r jsonb;
begin
  r := public.complete_event('Konzert', now() - interval '1 hour', now() + interval '1 hour', pg_temp.pic(2,'b',1), pg_temp.pic(2,'f',1), 47.07, 15.44, p_away => true, p_note => repeat('x', 200));
  assert (select length(note) from public.get_feed('de') where completion_id = (r ->> 'completion_id')::uuid) = 140, 'never too long';
end $$;
reset role;
