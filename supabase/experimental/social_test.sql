-- Run only after the normal tests plus experimental/social.sql on a fresh test DB.
do $$
declare
  host uuid := '10000000-0000-0000-0000-000000000001';
  guest uuid := '10000000-0000-0000-0000-000000000002';
  team uuid;
  poll uuid;
  token_id uuid;
  route uuid := gen_random_uuid();
  event_id uuid;
  task uuid;
begin
  assert not has_schema_privilege('authenticated','quo_lab','USAGE');
  assert not has_schema_privilege('anon','quo_lab','USAGE');
  assert not has_schema_privilege('service_role','quo_lab','USAGE');
  assert not has_function_privilege('authenticated','quo_lab.respond(uuid,integer)','EXECUTE');
  insert into quo_lab.circles(owner_id,name,kind) values(host,'Friday','crew') returning id into team;
  insert into quo_lab.members(circle,member,accepted) values(team,host,true),(team,guest,false);
  perform set_config('request.jwt.claim.sub',guest::text,false);
  perform quo_lab.join_circle(team);
  assert (select reached from quo_lab.crew_weeks where id=team);
  assert quo_lab.crew_streak(team)=1;
  insert into quo_lab.plans(owner_id,kind,choices,closes_at)
  values(host,'tonight',array['Park','Museum'],now()+interval '1 hour') returning id into poll;
  insert into quo_lab.responses(plan,member) values(poll,guest);
  perform quo_lab.respond(poll,2);
  assert (select choice from quo_lab.plan_results where id=poll)='Museum';
  select id into task from public.quests where active limit 1;
  insert into quo_lab.trail_stops values(route,1,task);
  assert quo_lab.next_stop(route)=task;
  insert into quo_lab.campaigns(partner,city,approved,quest,starts_at,ends_at)
  values('Test','vienna',true,task,now(),now()+interval '1 hour') returning id into event_id;
  insert into quo_lab.tickets(campaign,attendee) values(event_id,guest) returning token into token_id;
  assert quo_lab.check_in(token_id);
  assert not quo_lab.check_in(token_id);
end $$;
