-- Editing comments and the events the server collects.
\set ON_ERROR_STOP 1
reset role;
insert into auth.users (id, email)
select ('e8000000-0000-0000-0000-00000000000' || n)::uuid, 'e8' || n || '@test.local' from generate_series(1, 3) n;
create function pg_temp.u(n int) returns uuid language sql as $$ select ('e8000000-0000-0000-0000-00000000000' || n)::uuid $$;
create function pg_temp.act(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.u(n)::text, false) $$;
create function pg_temp.fails(p_sql text, p_code text) returns void language plpgsql as $$
begin
  begin execute p_sql;
  exception when others then
    if sqlerrm not like p_code then raise exception 'expected %, got % for %', p_code, sqlerrm, p_sql; end if;
    return;
  end;
  raise exception 'should have failed with %: %', p_code, p_sql;
end $$;
grant execute on all functions in schema pg_temp to authenticated;
set role authenticated;
do $$ begin
  for n in 1..3 loop
    perform pg_temp.act(n); perform public.set_birthdate(date '2000-01-01');
    perform public.complete_onboarding('ev8_' || n, 'Eva ' || n, 2::smallint, 'graz', 'de', true);
  end loop;
end $$;

-- ---- Comments: 1 posts, 2 comments, 1 and 2 are friends ----
reset role;
insert into public.friendships (requester_id, addressee_id, status, responded_at) values (pg_temp.u(1), pg_temp.u(2), 'accepted', now());
insert into public.quest_completions (id, user_id, quest_id, slot, quest_date, week_start, photo_back_path, photo_front_path, xp_awarded)
select 'e8c00000-0000-0000-0000-000000000001', pg_temp.u(1), q.id, 'main', current_date, date_trunc('week', current_date)::date, 'e8b', 'e8f', 10
from public.quests q order by q.id limit 1;
set role authenticated;
do $$
declare c uuid;
begin
  perform pg_temp.act(2);
  insert into public.comments (completion_id, user_id, body) values ('e8c00000-0000-0000-0000-000000000001', auth.uid(), 'Schön') returning id into c;
  perform public.edit_comment(c, '  Sehr schön  ');
  assert (select (body, edited) = ('Sehr schön', true) from public.get_comments('e8c00000-0000-0000-0000-000000000001') where id = c);
  perform public.edit_comment(c, 'Sehr schön'); -- unchanged: fine
  perform pg_temp.fails(format('select public.edit_comment(%L, %L)', c, '   '), 'INVALID_VALUE');
  begin update public.comments set body = 'x' where id = c; raise exception 'direct update';
  exception when insufficient_privilege then null; end;
  perform pg_temp.act(1);
  perform pg_temp.fails(format('select public.edit_comment(%L, %L)', c, 'Meins'), 'NOT_FOUND');
  perform public.report_content('comment', c, 'other');
  perform pg_temp.act(2);
  perform pg_temp.fails(format('select public.edit_comment(%L, %L)', c, 'Anders'), 'NOT_FOUND');
end $$;
reset role;
do $$ begin
  assert not exists (select 1 from public.notifications where data ->> 'preview' = 'Schön'), 'old words left in the bell';
end $$;

-- ---- Collected events ----
update public.feature_flags set enabled = true where key = 'own_events'; -- test 14 switched it off
insert into public.city_events (source, external_id, city_id, title, starts_at, kind, day_only) values
  ('wien_erleben', 'a', 'graz', 'Punschstand am Platz', date_trunc('hour', now()) + interval '1 day', 'market', false),
  ('ticketmaster_graz', 'b', 'graz', 'Punschstand  am Platz!', date_trunc('hour', now()) + interval '1 day', 'market', false),
  ('graz_kalender', 'c', 'graz', 'Nur im Kalender', now() + interval '2 days', 'party', false),
  ('ticketmaster_graz', 'd', 'graz', 'Vorbei', now() - interval '2 days', 'music', false),
  ('ticketmaster_graz', 'e', 'graz', 'Weit weg', now() + interval '30 days', 'music', false),
  ('ticketmaster_graz', 'f', 'graz', 'Läuft noch', now() - interval '7 hours', 'party', false),
  ('ticketmaster_graz', 'g', 'vienna', 'Wien', now() + interval '1 day', 'music', false);
update public.city_events set ends_at = now() + interval '1 hour' where external_id = 'f';
set role authenticated;
do $$ begin
  perform pg_temp.act(1);
  -- Twice the same: once. The calendar that is switched off stays out.
  assert (select string_agg(source || ':' || title, ',' order by starts_at) from public.get_city_events('graz'))
    = 'ticketmaster_graz:Läuft noch,wien_erleben:Punschstand am Platz', (select string_agg(source || ':' || title, ',') from public.get_city_events('graz'));
  begin perform 1 from public.city_events; raise exception 'direct read';
  exception when insufficient_privilege then null; end;
  perform pg_temp.fails('select * from public.admin_event_sources()', 'FORBIDDEN');
  perform pg_temp.fails('select public.admin_set_event_source(''graz_kalender'', true)', 'FORBIDDEN');
  begin perform public.collector_secret_ok('x'); raise exception 'secret check is for the server';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into public.admins (user_id, role) values (pg_temp.u(3), 'admin');
do $$ begin
  assert public.collector_secret_ok((select secret from private.collector));
  assert not public.collector_secret_ok('wrong');
end $$;
set role authenticated;
do $$ begin
  perform pg_temp.act(3);
  perform public.admin_set_event_source('graz_kalender', true);
  assert (select count(*) from public.admin_event_sources()) = 4;
  assert exists (select 1 from public.get_city_events('graz') where title = 'Nur im Kalender');
  -- Members can suggest parties.
  perform pg_temp.act(1);
  perform public.submit_event('graz', 'Kellerparty', now() + interval '1 day', 'Keller', null, 'party');
end $$;
reset role;
delete from public.event_submissions where title = 'Kellerparty';
delete from public.city_events;
