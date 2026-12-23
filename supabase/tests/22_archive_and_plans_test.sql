-- Archive and delete a photo: it is gone everywhere, the quest still counts. Friends see who goes to an event.
\set ON_ERROR_STOP 1
reset role;
insert into auth.users (id, email) select ('9f000000-0000-0000-0000-00000000000' || n)::uuid, 'f' || n || '@test.local' from generate_series(1, 3) n;
set role authenticated;
do $$ begin
  for n in 1..3 loop
    perform set_config('request.jwt.claim.sub', '9f000000-0000-0000-0000-00000000000' || n, false);
    perform public.set_birthdate(date '2000-01-01');
    perform public.complete_onboarding('photo_' || n, 'Photo ' || n, 2::smallint, 'graz', 'de', true);
  end loop;
end $$;
reset role;
insert into public.friendships (requester_id, addressee_id, status)
  values ('9f000000-0000-0000-0000-000000000001', '9f000000-0000-0000-0000-000000000002', 'accepted');
insert into storage.objects (bucket_id, name)
select 'proofs', format('9f000000-0000-0000-0000-000000000001/%s%s.jpg', s, i) from unnest(array['b', 'f']) s, generate_series(1, 2) i;
create temp table made (n int, id uuid);
grant all on made to authenticated;
set role authenticated;

create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', '9f000000-0000-0000-0000-00000000000' || n, false) $$;
create function pg_temp.fails(p_sql text, p_code text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'should have failed: %', p_sql;
exception when others then
  assert sqlerrm like '%' || p_code || '%', p_sql || ' -> ' || sqlerrm;
end $$;

do $$
declare q uuid; c jsonb; me uuid; w jsonb; files jsonb; places int;
begin
  perform pg_temp.act(1);
  for i in 1..2 loop
    c := public.get_choices('de');
    select (x -> 'quest' ->> 'id')::uuid into q from jsonb_array_elements(c -> 'cards') x where not (x ->> 'done')::boolean and x ->> 'kind' in ('own', 'city') limit 1;
    c := public.complete_choice(q, format('9f000000-0000-0000-0000-000000000001/b%s.jpg', i), format('9f000000-0000-0000-0000-000000000001/f%s.jpg', i),
      47.07 + i * 0.01, 15.44, 10, p_away => true, p_for_friends => true);
    insert into made values (i, (c ->> 'completion_id')::uuid);
  end loop;
  select id into me from made where n = 1;
  places := (public.get_photo_map('de') ->> 'places_in_city')::int;
  assert places = 2;

  perform pg_temp.act(2);
  assert (select count(*) from public.get_feed('de') where user_id = '9f000000-0000-0000-0000-000000000001') = 2;
  assert private.can_view_proof('9f000000-0000-0000-0000-000000000001/b1.jpg');
  insert into public.comments (completion_id, user_id, body) values (me, '9f000000-0000-0000-0000-000000000002', 'Schön');
  -- Not your photo.
  perform pg_temp.fails(format('select public.archive_photo(%L, true)', me), 'NOT_FOUND');
  perform pg_temp.fails(format('select public.delete_photo(%L)', me), 'NOT_FOUND');

  -- Archive: gone for friends and from the own pages, still in the archive.
  perform pg_temp.act(1);
  perform public.archive_photo(me, true);
  assert not exists (select 1 from public.get_feed('de') where completion_id = me);
  assert not exists (select 1 from jsonb_array_elements(public.get_my_photos()) x where x ->> 'id' = me::text);
  assert jsonb_array_length(public.get_photo_map('de') -> 'places') = 1 and (public.get_photo_map('de') ->> 'places_in_city')::int = 1;
  assert not exists (select 1 from jsonb_array_elements(public.get_profile('9f000000-0000-0000-0000-000000000001', 'de') -> 'recent') x where x ->> 'completion_id' = me::text);
  assert public.get_archived_photos() -> 0 ->> 'id' = me::text and jsonb_array_length(public.get_archived_photos()) = 1;
  assert (public.get_completion(me, 'de') ->> 'archived')::boolean;
  w := public.get_week_review();
  assert (w ->> 'quests')::int = 2 and jsonb_array_length(w -> 'photos') = 1, w::text;
  c := public.get_choices('de');
  assert (c ->> 'done')::int = 2 and (c -> 'week' ->> 'done')::int = 2 and jsonb_array_length(c -> 'time') = 2, 'the quest still counts';
  perform pg_temp.act(2);
  assert not exists (select 1 from public.get_feed('de') where completion_id = me);
  assert not private.can_view_proof('9f000000-0000-0000-0000-000000000001/b1.jpg');
  perform pg_temp.fails(format('select public.get_completion(%L, ''de'')', me), 'NOT_FOUND');
  assert public.get_archived_photos() = '[]'::jsonb;

  -- And back.
  perform pg_temp.act(1);
  perform public.archive_photo(me, false);
  assert exists (select 1 from public.get_feed('de') where completion_id = me) and public.get_archived_photos() = '[]'::jsonb;

  -- Reported: hidden from everyone, but it cannot be put away before the team has seen it.
  perform pg_temp.act(2);
  perform public.report_content('completion', me, 'other');
  perform pg_temp.act(1);
  perform pg_temp.fails(format('select public.delete_photo(%L)', me), 'PHOTO_UNDER_REVIEW');
  perform pg_temp.fails(format('select public.archive_photo(%L, true)', me), 'PHOTO_UNDER_REVIEW');
end $$;
reset role;
update public.quest_completions set moderation_status = 'visible' where id = (select id from made where n = 1);
set role authenticated;
do $$
declare me uuid; c jsonb; files jsonb;
begin
  select id into me from made where n = 1;
  perform pg_temp.act(1);
  files := public.delete_photo(me);
  assert files = '["9f000000-0000-0000-0000-000000000001/b1.jpg", "9f000000-0000-0000-0000-000000000001/f1.jpg"]'::jsonb, files::text;
  perform pg_temp.fails(format('select public.get_completion(%L, ''de'')', me), 'NOT_FOUND');
  perform pg_temp.fails(format('select public.delete_photo(%L)', me), 'NOT_FOUND');
  perform pg_temp.fails(format('select public.archive_photo(%L, false)', me), 'NOT_FOUND');
  assert jsonb_array_length(public.get_my_photos()) = 1 and public.get_archived_photos() = '[]'::jsonb;
  assert jsonb_array_length(public.get_photo_map('de') -> 'places') = 1;
  c := public.get_choices('de');
  assert (c ->> 'done')::int = 2 and jsonb_array_length(c -> 'time') = 2, 'the quest still counts';
  -- The files are still there because nobody removed them: the app finds them at once, and only its own.
  assert (select count(*) from public.my_loose_photos()) = 2;
  perform pg_temp.act(2);
  assert (select count(*) from public.my_loose_photos()) = 0;
end $$;
reset role;
do $$ begin
  assert not exists (select 1 from public.comments where completion_id = (select id from made where n = 1));
  assert not exists (select 1 from public.completion_places where completion_id = (select id from made where n = 1));
end $$;
set role authenticated;

-- Plans: friends only, and only what someone shared.
do $$
begin
  perform pg_temp.act(1);
  perform public.share_event_plan('2026|konzert', now() + interval '1 day');
  perform public.share_event_plan('2026|konzert', now() + interval '1 day');
  assert public.get_friend_plans() = '[]'::jsonb, 'not your own';
  perform pg_temp.fails('select public.share_event_plan(''x'', now())', 'INVALID_VALUE');
  perform pg_temp.fails('select public.share_event_plan(''long ago'', now() - interval ''3 days'')', 'INVALID_VALUE');
  perform pg_temp.act(2);
  assert jsonb_array_length(public.get_friend_plans()) = 1 and public.get_friend_plans() -> 0 ->> 'display_name' = 'Photo 1';
  perform public.unshare_event_plan('2026|konzert');
  assert jsonb_array_length(public.get_friend_plans()) = 1, 'only your own';
  perform pg_temp.act(3);
  assert public.get_friend_plans() = '[]'::jsonb, 'strangers see nothing';
  perform pg_temp.fails('select 1 from public.event_plans', 'permission denied');
  perform pg_temp.act(1);
  perform public.unshare_event_plan('2026|konzert');
  perform pg_temp.act(2);
  assert public.get_friend_plans() = '[]'::jsonb;
end $$;
reset role;
