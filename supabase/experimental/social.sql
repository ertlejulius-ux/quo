-- Offline-only feature code. Deliberately outside migrations, edge functions
-- and the mobile bundle. Only the owner of the test DB can exercise it.
create schema quo_lab;
revoke all on schema quo_lab from public, anon, authenticated, service_role;
alter default privileges in schema quo_lab revoke execute on functions from public;

create table quo_lab.circles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade,
  name text not null check(length(trim(name)) between 1 and 60),
  kind text not null check(kind in ('crew','club','university')),
  weekly_target integer not null default 1 check(weekly_target>0),
  verified boolean not null default false
);
create table quo_lab.members (
  circle uuid references quo_lab.circles on delete cascade,
  member uuid references public.profiles on delete cascade,
  accepted boolean not null default false,
  primary key(circle,member)
);
create function quo_lab.join_circle(p_circle uuid)
returns void language plpgsql set search_path='' as $$
declare
  actor uuid := private.require_user();
  team quo_lab.circles;
begin
  select * into strict team from quo_lab.circles where id=p_circle for update;
  if private.is_blocked(team.owner_id,actor) or
     (team.kind='crew' and team.owner_id<>actor and not private.are_friends(team.owner_id,actor))
     or (team.kind<>'crew' and not team.verified) then raise exception 'FORBIDDEN'; end if;
  if team.kind='crew' and (select count(*) from quo_lab.members where circle=p_circle and accepted)>=8
     then raise exception 'FULL'; end if;
  update quo_lab.members set accepted=true where circle=p_circle and member=actor;
  if not found then raise exception 'INVITE_REQUIRED'; end if;
end $$;

-- Only proofs with two confirmed members count. A shared proof from four
-- members still counts once. No streak penalty until Sunday has passed.
create view quo_lab.crew_weeks as
with weeks as (
  select g.id, g.weekly_target, c.week_start, count(distinct c.id) as completed
  from quo_lab.circles g join quo_lab.members a on a.circle=g.id and a.accepted
  join public.quest_completions c on c.user_id=a.member and c.moderation_status='visible'
  join private.participations i on i.proof=c.id and i.state='accepted'
  join quo_lab.members b on b.circle=g.id and b.accepted and b.member=i.guest
  where g.kind='crew' and private.are_friends(a.member,b.member) and not private.is_blocked(a.member,b.member)
  group by g.id,c.week_start
)
select *,completed>=weekly_target as reached from weeks;

create function quo_lab.crew_streak(p_circle uuid)
returns integer language sql stable set search_path='' as $$
  with wins as (
    select week_start, row_number() over(order by week_start desc)::int as num,
      max(week_start) over() as last_win
    from quo_lab.crew_weeks where id=p_circle and reached
  )
  select count(*)::int from wins where last_win>=private.week_start(private.today())-7
    and week_start=last_win-7*(num-1)
$$;

-- Compare campuses per participating member, suppress tiny cohorts.
create function quo_lab.campus_standings(p_week date)
returns table(campus text,score numeric) language sql stable set search_path='' as $$
  select g.name, round(count(c.id)::numeric/count(distinct m.member),2)
  from quo_lab.circles g join quo_lab.members m on m.circle=g.id and m.accepted
  join public.quest_completions c on c.user_id=m.member and c.week_start=private.week_start(p_week)
  where g.kind='university' and g.verified and c.moderation_status='visible'
  group by g.id having count(distinct m.member)>=5 order by 2 desc,1
$$;

-- Plans, Tonight, Exchange and invitation-only group challenges use the same
-- invitation and response model. Each participant can revise one vote.
create table quo_lab.plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade,
  kind text not null check(kind in ('plans','tonight','exchange','group_task')),
  choices text[] not null check(cardinality(choices) between 1 and 8),
  template uuid references public.quests,
  starts_at timestamptz not null default now(),
  closes_at timestamptz not null,
  check(closes_at>starts_at),
  check(kind not in ('exchange','group_task') or template is not null),
  check(kind<>'tonight' or closes_at<=starts_at+interval '12 hours')
);
create table quo_lab.responses (
  plan uuid references quo_lab.plans on delete cascade,
  member uuid references public.profiles on delete cascade,
  vote integer,
  primary key(plan,member)
);
create function quo_lab.respond(p_plan uuid,p_choice integer)
returns void language plpgsql set search_path='' as $$
declare actor uuid := private.require_user();
begin
  update quo_lab.responses r set vote=p_choice from quo_lab.plans p
  where r.plan=p.id and p.id=p_plan and r.member=actor
    and p_choice between 0 and cardinality(p.choices) -- zero declines
    and now()>=p.starts_at and now()<p.closes_at
    and private.are_friends(p.owner_id,actor) and not private.is_blocked(p.owner_id,actor)
    and (p.template is null or exists(select from public.quests q where q.id=p.template and q.active));
  if not found then raise exception 'INVALID_RESPONSE'; end if;
end $$;
create view quo_lab.plan_results as
select p.id, p.choices[r.vote] as choice,count(*) as votes
from quo_lab.plans p join quo_lab.responses r on r.plan=p.id
where r.vote>0 and private.are_friends(p.owner_id,r.member) and not private.is_blocked(p.owner_id,r.member)
group by p.id,r.vote;

-- Trails and Passport. Only personal discoveries are aggregated.
create table quo_lab.trail_stops (
  trail uuid not null, step integer not null check(step>0), quest uuid references public.quests not null,
  primary key(trail,step)
);
create function quo_lab.next_stop(p_trail uuid)
returns uuid language plpgsql stable set search_path='' as $$
declare
  checkpoint quo_lab.trail_stops;
  last_at timestamptz := '-infinity';
begin
  for checkpoint in select * from quo_lab.trail_stops where trail=p_trail order by step loop
    select min(created_at) into last_at from public.quest_completions where user_id=auth.uid()
      and quest_id=checkpoint.quest and created_at>last_at and moderation_status='visible';
    if last_at is null then return checkpoint.quest; end if;
  end loop;
  return null;
end $$;
create view quo_lab.passport as
select p.district_id, min(c.quest_date) as first_visit, count(*) as visits
from public.completion_places p join public.quest_completions c on c.id=p.completion_id
where p.user_id=auth.uid() and p.district_id is not null and c.moderation_status='visible'
group by p.district_id;

-- Time capsules & Reunion store references, never a copy of the photo.
create table quo_lab.capsules (
  proof uuid references public.quest_completions on delete cascade,
  guest uuid references public.profiles on delete cascade,
  message text check(length(message)<=400),
  opens_at timestamptz not null,
  primary key(proof,guest)
);
create view quo_lab.open_capsules as
select a.proof, a.message, a.opens_at from quo_lab.capsules a
join public.quest_completions c on c.id=a.proof
where a.guest=auth.uid() and a.opens_at<=now() and c.moderation_status='visible'
  and private.are_friends(c.user_id,a.guest) and not private.is_blocked(c.user_id,a.guest);
create view quo_lab.reunions as
select c.id, c.quest_id, c.quest_date from private.participations i
join public.quest_completions c on c.id=i.proof where i.state='accepted'
  and auth.uid() in (i.guest,c.user_id) and c.moderation_status='visible'
  and private.are_friends(c.user_id,i.guest) and not private.is_blocked(c.user_id,i.guest)
  and (c.quest_date+interval '1 year')::date=private.today();

-- Local partner campaigns and club check-ins. One short-lived token per
-- attendee, bound to the approved campaign. The same ticket cannot be replayed.
create table quo_lab.campaigns (
  id uuid primary key default gen_random_uuid(),
  partner text not null, city text not null references public.cities,
  club uuid references quo_lab.circles on delete cascade,
  approved boolean not null default false,
  quest uuid not null references public.quests,
  starts_at timestamptz not null, ends_at timestamptz not null check(ends_at>starts_at)
);
create table quo_lab.tickets (
  token uuid primary key default gen_random_uuid(),
  campaign uuid not null references quo_lab.campaigns on delete cascade,
  attendee uuid not null references public.profiles on delete cascade,
  expires_at timestamptz not null default now()+interval '2 minutes',
  checked_in timestamptz,
  unique(campaign,attendee)
);
create function quo_lab.check_in(p_token uuid)
returns boolean language plpgsql set search_path='' as $$
begin
  update quo_lab.tickets t set checked_in=now() from quo_lab.campaigns c
  where t.token=p_token and t.campaign=c.id and t.attendee=private.require_user()
    and t.expires_at>now() and t.checked_in is null and c.approved
    and now()>=c.starts_at and now()<c.ends_at
    and (c.club is null or exists(select from quo_lab.members m join quo_lab.circles g on g.id=m.circle
         where m.circle=c.club and m.member=t.attendee and g.verified and m.accepted));
  return found;
end $$;

revoke all on all tables in schema quo_lab from public,anon,authenticated,service_role;
revoke all on all functions in schema quo_lab from public,anon,authenticated,service_role;
