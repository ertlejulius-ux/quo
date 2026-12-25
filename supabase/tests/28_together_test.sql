-- Invitations to events, "I'm out", and quests as a pair.
\set ON_ERROR_STOP 1
reset role;
create or replace function private.is_dark(p_city text, p_at timestamptz default now()) returns boolean
language sql stable set search_path = '' as $$ select false $$;
insert into auth.users (id, email)
select ('f9000000-0000-0000-0000-00000000000' || n)::uuid, 'f9' || n || '@test.local' from generate_series(1, 4) n;
create function pg_temp.u(n int) returns uuid language sql as $$ select ('f9000000-0000-0000-0000-00000000000' || n)::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.u(n)::text, false) $$;
create function pg_temp.fails(p_sql text, p_code text) returns void language plpgsql as $$
begin
  begin execute p_sql;
  exception when others then
    if sqlerrm <> p_code then raise exception 'expected %, got % for %', p_code, sqlerrm, p_sql; end if;
    return;
  end;
  raise exception 'should have failed with %: %', p_code, p_sql;
end $$;
grant execute on all functions in schema pg_temp to authenticated;
set role authenticated;
do $$ begin
  for n in 1..4 loop
    perform pg_temp.act(n); perform public.set_birthdate(date '2000-01-01');
    perform public.complete_onboarding('pair_' || n, 'Pair ' || n, 2::smallint, case when n = 4 then 'vienna' else 'graz' end, 'de', true);
  end loop;
end $$;
reset role;
-- 1 is friends with 2 and 4; 3 is a stranger.
insert into public.friendships (requester_id, addressee_id, status, responded_at) values
  (pg_temp.u(1), pg_temp.u(2), 'accepted', now()), (pg_temp.u(1), pg_temp.u(4), 'accepted', now());
set role authenticated;

-- ---- Events ----
do $$
declare
  ev jsonb := '{"title":"Kellerparty","url":"http://unsicher.test","source":{"city":"graz","name":"","url":"submitted","home":"","kind":"culture"},"time":"2030-01-01T20:00:00Z"}';
  i uuid;
begin
  perform pg_temp.act(1);
  assert public.invite_to_event('k|1', ev, now() + interval '1 day', array[pg_temp.u(2)]) = 1;
  assert public.invite_to_event('k|1', ev, now() + interval '1 day', array[pg_temp.u(2)]) = 0, 'once each';
  perform pg_temp.fails(format('select public.invite_to_event(%L, %L, now() + interval ''1 day'', array[%L]::uuid[])', 'k|1', ev, pg_temp.u(3)), 'NOT_FRIENDS');
  perform pg_temp.fails(format('select public.invite_to_event(%L, %L, now() + interval ''90 days'', array[%L]::uuid[])', 'k|1', ev, pg_temp.u(2)), 'INVALID_VALUE');
  begin perform 1 from public.event_invites; raise exception 'direct read'; exception when insufficient_privilege then null; end;
  assert (select (mine, display_name, coming is null) = (true, 'Pair 2', true) from public.get_event_invites());
  perform pg_temp.act(2);
  select id into i from public.get_event_invites() where not mine;
  assert (select event ->> 'url' from public.get_event_invites()) = '', 'only https travels';
  perform public.answer_event_invite(i, true);
  perform public.answer_event_invite(i, true);
  perform pg_temp.act(3);
  assert (select count(*) from public.get_event_invites()) = 0;
  perform pg_temp.fails(format('select public.answer_event_invite(%L, true)', i), 'NOT_FOUND');
  perform pg_temp.act(1);
  assert (select coming from public.get_event_invites()) = true;
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.notifications where user_id = pg_temp.u(2) and type = 'event_invite') = 1;
  assert (select count(*) from public.notifications where user_id = pg_temp.u(1) and type = 'event_yes') = 1;
end $$;
set role authenticated;

-- ---- I'm out ----
do $$ begin
  perform pg_temp.act(1);
  assert public.go_out(47.070714, 15.439504) between now() + interval '119 minutes' and now() + interval '121 minutes';
  assert (select (is_me, latitude, longitude) = (true, 47.07, 15.44) from public.get_out_now()), 'only about one kilometre exact';
  perform pg_temp.act(2);
  assert (select (is_me, display_name) = (false, 'Pair 1') from public.get_out_now());
  begin perform 1 from public.out_now; raise exception 'direct read'; exception when insufficient_privilege then null; end;
  perform pg_temp.act(3);
  assert (select count(*) from public.get_out_now()) = 0, 'strangers see nothing';
  perform pg_temp.act(1); perform public.stop_out();
  perform pg_temp.act(2);
  assert (select count(*) from public.get_out_now()) = 0;
end $$;

-- ---- A quest as a pair ----
do $$
declare c jsonb; q uuid; i uuid;
begin
  perform pg_temp.act(1);
  c := public.get_choices('de');
  -- The quest for everyone in Graz.
  select (x #>> '{quest,id}')::uuid into q from jsonb_array_elements(c -> 'cards') x where x ->> 'kind' = 'city';
  assert q is not null;
  perform pg_temp.fails(format('select public.invite_to_quest(%L, %L)', q, pg_temp.u(3)), 'NOT_FRIENDS');
  perform public.invite_to_quest(q, pg_temp.u(2));
  perform public.invite_to_quest(q, pg_temp.u(2));
  perform pg_temp.fails(format('select public.invite_to_quest(%L, %L)', q, pg_temp.u(4)), 'ALREADY_PAIRED');
  perform pg_temp.act(2);
  c := public.get_choices('de');
  assert jsonb_array_length(c -> 'invites') = 1 and c #>> '{invites,0,name}' = 'Pair 1', c ->> 'invites';
  i := (c #>> '{invites,0,id}')::uuid;
  c := public.answer_quest_invite(i, false);
  perform pg_temp.act(1);
  perform pg_temp.fails(format('select public.invite_to_quest(%L, %L)', q, pg_temp.u(2)), 'INVITE_DECLINED');
  perform pg_temp.act(2);
  -- Changed their mind.
  c := public.answer_quest_invite(i, true);
  assert jsonb_array_length(c -> 'invites') = 0;
  assert (select count(*) from jsonb_array_elements(c -> 'cards') x where x #>> '{quest,id}' = q::text and x ->> 'with' = 'Pair 1') = 1, c ->> 'cards';
  perform pg_temp.act(1);
  c := public.get_choices('de');
  assert (select count(*) from jsonb_array_elements(c -> 'cards') x where x ->> 'with' = 'Pair 2') = 1;
end $$;

-- Both do it: each post knows the other.
reset role;
insert into public.quest_completions (id, user_id, quest_id, slot, quest_date, week_start, photo_back_path, photo_front_path, xp_awarded, for_friends)
select ('f9c00000-0000-0000-0000-00000000000' || n)::uuid, pg_temp.u(n), i.quest_id, 'pick', i.quest_date,
       date_trunc('week', i.quest_date)::date, 'f9b' || n, 'f9f' || n, 0, true
from public.quest_invites i cross join generate_series(1, 2) n;
set role authenticated;
do $$ begin
  perform pg_temp.act(1);
  assert (select (partner_post, display_name, back_path) = ('f9c00000-0000-0000-0000-000000000002', 'Pair 2', 'f9b2')
          from public.get_pairs(array['f9c00000-0000-0000-0000-000000000001'::uuid]));
  perform pg_temp.act(3);
  assert (select count(*) from public.get_pairs(array['f9c00000-0000-0000-0000-000000000001'::uuid])) = 0, 'strangers see no pair';
end $$;
reset role;
delete from public.quest_completions where id::text like 'f9c0%';
