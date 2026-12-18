-- Extra assignments stay out of the random pool. Only successful submissions
-- replace today's main quest, under the same lock as a normal completion.
insert into public.feature_flags(key, enabled, description) values
  ('together', true, 'One phone, private confirmation codes for friends'),
  ('city_events', true, 'Selected local events'),
  ('campus', true, 'Campus trails and club visits'),
  ('weekend', true, 'Friday to Sunday adventures'),
  ('memories', true, 'Personal monthly photo journal');

create table private.outings (
  quest_id uuid primary key references public.quests(id) on delete cascade,
  kind text not null check (kind in ('city_events','campus','weekend')),
  place text not null,
  source_url text check (source_url ~ '^https://'),
  starts_at timestamptz,
  ends_at timestamptz,
  partner text,
  published boolean not null default true,
  external_id text unique,
  check (ends_at is null or ends_at > starts_at)
);
alter table private.outings enable row level security;

-- A private participant receipt counts for progress, but has no photo and
-- must never be treated as a second post or as a grant to the host's storage.
alter table public.quest_completions
  add column participant boolean not null default false,
  alter column photo_back_path drop not null,
  alter column photo_front_path drop not null,
  add constraint completion_proof_pair check (
    (participant and photo_back_path is null and photo_front_path is null)
    or (not participant and photo_back_path is not null and photo_front_path is not null)
  );

create table private.participations (
  id uuid primary key default gen_random_uuid(),
  proof uuid not null references public.quest_completions(id) on delete cascade,
  guest uuid not null references public.profiles(id) on delete cascade,
  pin text default upper(left(replace(gen_random_uuid()::text, '-', ''), 6)),
  expires_at timestamptz not null default now() + interval '24 hours',
  attempts integer not null default 0,
  state text not null default 'pending' check (state in ('pending','accepted','declined')),
  unique (proof, guest)
);
create index participation_guest on private.participations(guest, expires_at);
alter table private.participations enable row level security;
revoke all on private.outings, private.participations from public, anon, authenticated;

create function private.available_outings()
returns setof private.outings
language sql stable security definer set search_path = '' as $$
  select o.* from private.outings o
  join public.quests q on q.id=o.quest_id
  join public.profiles p on p.id=auth.uid()
  where p.onboarding_completed_at is not null and (q.city_id is null or q.city_id=p.city_id)
    and o.published and private.feature(o.kind)
    and (q.starts_on is null or q.starts_on<=private.today())
    and (q.ends_on is null or q.ends_on>=private.today())
    and (o.kind <> 'weekend' or extract(isodow from private.today()) >= 5)
    and (o.kind='city_events' or o.starts_at is null or o.starts_at<=now())
    and (o.starts_at is null or o.starts_at < now() + interval '30 days')
    and (o.ends_at is null or o.ends_at > now())
$$;
revoke all on function private.available_outings() from public, anon, authenticated;

-- Multi-day listings have daily opening hours in Vienna, including Christmas Eve.
create function private.outing_open(o private.outings)
returns boolean language sql stable set search_path = '' as $$
  select coalesce(o.starts_at<=now(),true) and coalesce(o.ends_at>now(),true)
    and (o.kind<>'city_events' or o.starts_at is null or o.ends_at is null
      or o.ends_at-o.starts_at<interval '24 hours'
      or ((now() at time zone 'Europe/Vienna')::time >= (o.starts_at at time zone 'Europe/Vienna')::time
         and (now() at time zone 'Europe/Vienna')::time <
           case when private.today()='2026-12-24' and o.source_url='https://www.wien.gv.at/freizeit/weihnachtsmaerkte'
             then time '18:30' else (o.ends_at at time zone 'Europe/Vienna')::time end))
$$;
revoke all on function private.outing_open(private.outings) from public,anon,authenticated;

create function public.get_outings(p_lang text default 'de')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_user();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'kind',o.kind, 'place',o.place, 'url',o.source_url, 'partner',o.partner,
      'start',o.starts_at, 'end',o.ends_at, 'open',private.outing_open(o),
      'done',exists(select 1 from public.quest_completions c where c.user_id=uid
         and c.quest_id=o.quest_id and (o.kind<>'weekend' or c.week_start=private.week_start(private.today()))),
      'quest',private.quest_json(o.quest_id,p_lang) || private.quest_extras(o.quest_id,private.today(),'main',(select city_id from public.profiles where id=uid))
    ) order by o.kind, o.starts_at, q.slug)
    from private.available_outings() o join public.quests q on q.id=o.quest_id
  ),'[]'::jsonb);
end $$;

create function public.get_memories(p_month date, p_lang text default 'de')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  first_day date := date_trunc('month',p_month)::date;
begin
  perform private.require_feature('memories');
  return coalesce((select jsonb_agg(jsonb_build_object(
    'id',c.id,'day',c.quest_date,'xp',c.xp_awarded,'back',c.photo_back_path,
    'front',c.photo_front_path,'title',private.quest_json(c.quest_id,p_lang)->>'title'
  ) order by c.created_at desc)
  from public.quest_completions c where c.user_id=uid and c.moderation_status='visible'
    and c.quest_date>=first_day and c.quest_date<first_day+interval '1 month'), '[]'::jsonb);
end $$;

create function public.complete_outing(
  p_quest_id uuid, p_photo_back_path text, p_photo_front_path text,
  p_latitude double precision, p_longitude double precision, p_accuracy_m double precision,
  p_district_id text, p_tagged_user_ids uuid[], p_lang text, p_outing boolean, p_guests uuid[]
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  d date := private.today();
  result jsonb;
  outing private.outings;
  guest_id uuid;
begin
  perform 1 from public.profiles where id=uid and onboarding_completed_at is not null for update;
  if not found then raise exception 'FORBIDDEN'; end if;
  if p_outing then
    select * into outing from private.available_outings() where quest_id=p_quest_id;
    if not found or not private.outing_open(outing) then raise exception 'QUEST_NOT_ASSIGNED'; end if;
    if exists(select from public.quest_completions where user_id=uid and quest_id=p_quest_id
      and (outing.kind <> 'weekend' or week_start=private.week_start(d))) then
      raise exception 'ALREADY_COMPLETED';
    end if;
    perform public.get_today(p_lang);
    update public.daily_assignments set main_quest_id=p_quest_id where user_id=uid and quest_date=d;
  end if;
  if cardinality(p_guests)>0 then
    perform private.require_feature('together');
    if cardinality(p_guests)>least(3,private.cfg_int('coop.max_tags',3)) or cardinality(p_tagged_user_ids)>0 then
      raise exception 'TOO_MANY_TAGS';
    end if;
  end if;
  result := public.complete_quest(p_quest_id,p_photo_back_path,p_photo_front_path,
    p_latitude,p_longitude,p_accuracy_m,p_district_id,p_tagged_user_ids,p_lang);
  if cardinality(p_guests)>0 then
    if result->>'slot'='boss' then raise exception 'INVALID_SLOT'; end if;
    for guest_id in select distinct unnest(p_guests) loop
      if guest_id is null or guest_id=uid or not private.are_friends(uid,guest_id)
        or private.is_blocked(uid,guest_id) or private.is_banned(guest_id)
        or not exists(select from public.profiles p where p.id=guest_id
          and private.flag_on('together',p.id,p.city_id,null,null)) then
        raise exception 'NOT_FRIENDS';
      end if;
      insert into private.participations(proof,guest) values ((result->>'completion_id')::uuid,guest_id);
    end loop;
    result := result || jsonb_build_object('together',true);
  end if;
  return result;
end $$;

create function public.my_participations(p_lang text default 'de')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_user();
begin
  perform private.require_feature('together');
  return coalesce((select jsonb_agg(jsonb_build_object(
    'id',i.id,'proof',i.proof,'host',c.user_id=uid,'name',p.display_name,
    'code',case when c.user_id=uid then i.pin end,'expires',i.expires_at,
    'day',c.quest_date,'title',private.quest_json(c.quest_id,p_lang)->>'title',
    'xp',case when exists(select from public.quest_completions own where own.user_id=i.guest
      and own.quest_date=c.quest_date and own.slot<>'boss') then 0 else c.xp_awarded end
  ) order by i.expires_at)
    from private.participations i join public.quest_completions c on c.id=i.proof
    join public.profiles p on p.id=case when c.user_id=uid then i.guest else c.user_id end
    where uid in (i.guest,c.user_id) and i.expires_at>now() and i.state='pending'
      and i.attempts<5 and c.moderation_status='visible' and not private.is_banned(p.id)
      and private.are_friends(i.guest,c.user_id) and not private.is_blocked(i.guest,c.user_id)
  ),'[]'::jsonb);
end $$;

-- Credit a friend's original Vienna day, never a second daily slot. If they
-- already played today, restoring yesterday may also free a consumed freeze.
create function private.credit_participant(c public.quest_completions, p_lang text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  me public.profiles;
  tier public.quest_tiers;
  day date := c.quest_date;
  latest date;
  run integer;
  used integer := 0;
  receipt uuid;
  milestone jsonb;
  ref public.referrals;
begin
  select * into me from public.profiles where id=uid for update;
  if exists(select from public.quest_completions where user_id=uid and quest_date=day and slot<>'boss') then
    return 0;
  end if;
  select t.* into tier from public.quest_tiers t join public.quests q on q.tier=t.id where q.id=c.quest_id;
  if day=private.today() then
    perform public.get_today(p_lang);
    update public.daily_assignments set
      main_quest_id=case when c.slot='main' then c.quest_id else main_quest_id end,
      easy_quest_id=case when c.slot='easy' then c.quest_id else easy_quest_id end
    where user_id=uid and quest_date=day;
  end if;
  insert into public.quest_completions
    (user_id,quest_id,slot,quest_date,week_start,xp_awarded,participant,created_at)
  values (uid,c.quest_id,c.slot,day,c.week_start,c.xp_awarded,true,c.created_at)
  returning id into receipt;
  insert into public.xp_events(user_id,amount,source,completion_id,created_at)
    values (uid,c.xp_awarded,'quest',receipt,c.created_at);

  latest := greatest(day,me.last_completed_on);
  if me.last_completed_on > day then
    delete from public.streak_frozen_days where user_id=uid and streak_frozen_days.day=c.quest_date;
    if found then perform private.add_freezes(uid,1); end if;
    -- The preceding streak may already have reset. Count actual days back
    -- to the first gap, skipping every recorded freeze.
    with covered as (
      select quest_date as d, true as played from public.quest_completions
        where user_id=uid group by quest_date
      union all
      select z.day,false from public.streak_frozen_days z where z.user_id=uid
    ), numbered as (
      select d,played,row_number() over(order by d desc)::integer as n from covered
    ) select count(*) into run from numbered where d=latest-(n-1) and played;
  elsif me.last_completed_on=day then
    run := me.current_streak;
  elsif me.current_streak>0 and day-me.last_completed_on-1 <= me.streak_freezes then
    used := day-me.last_completed_on-1;
    run := me.current_streak+1;
  else
    run := 1;
  end if;

  update public.profiles set
    xp_total=xp_total+c.xp_awarded, last_completed_on=latest, current_streak=run,
    longest_streak=greatest(longest_streak,run), streak_freezes=streak_freezes-used,
    stat_courage=stat_courage+tier.stat_courage, stat_social=stat_social+tier.stat_social,
    stat_explorer=stat_explorer+tier.stat_explorer, stat_curiosity=stat_curiosity+tier.stat_curiosity
  where id=uid;
  for milestone in select value from jsonb_each(private.cfg('streak.milestones','{}'))
    where key ~ '^[0-9]+$' and key::int>me.longest_streak and key::int<=run loop
    perform private.add_xp(uid,(milestone->>'xp')::int,'milestone',receipt,'group streak');
    perform private.add_freezes(uid,(milestone->>'freezes')::int);
  end loop;
  select * into ref from public.referrals where invitee_id=uid and rewarded_at is null for update;
  if found then
    update public.referrals set rewarded_at=now() where invitee_id=uid;
    perform private.add_xp(uid,private.cfg_int('referral.invitee_xp',50),'referral',receipt,'invited');
    if (select count(*) from public.referrals r where r.inviter_id=ref.inviter_id
        and r.rewarded_at>=date_trunc('month',now()))<=private.cfg_int('referral.max_rewarded_per_month',20) then
      perform private.add_xp(ref.inviter_id,private.cfg_int('referral.inviter_xp',50),'referral',null,'invite');
      perform private.add_freezes(ref.inviter_id,private.cfg_int('referral.inviter_freezes',1));
      perform private.notify(ref.inviter_id,'referral_reward',uid,
        jsonb_build_object('xp',private.cfg_int('referral.inviter_xp',50)));
      perform private.check_achievements(ref.inviter_id,'de');
    end if;
  end if;
  perform private.check_achievements(uid,p_lang);
  return c.xp_awarded;
end $$;
revoke all on function private.credit_participant(public.quest_completions,text) from public, anon, authenticated;

create function public.answer_participation(p_id uuid,p_accept boolean,p_code text,p_lang text default 'de')
returns integer language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  invitation private.participations;
  host public.quest_completions;
  credit integer;
begin
  perform private.require_feature('together');
  select * into invitation from private.participations where id=p_id and guest=uid for update;
  if not found or invitation.expires_at<=now() or invitation.attempts>=5 then raise exception 'REQUEST_NOT_FOUND'; end if;
  if invitation.state='accepted' and p_accept then return 0; end if;
  if invitation.state<>'pending' then raise exception 'REQUEST_NOT_FOUND'; end if;
  if p_accept is not true then
    update private.participations set state='declined',pin=null where id=p_id;
    return 0;
  end if;
  select * into host from public.quest_completions where id=invitation.proof for share;
  if not found or host.moderation_status<>'visible' or private.is_banned(host.user_id)
    or private.is_blocked(host.user_id,uid) or not private.are_friends(host.user_id,uid)
    or not exists(select from public.profiles where id=uid and onboarding_completed_at is not null)
    then raise exception 'REQUEST_NOT_FOUND'; end if;
  if upper(trim(p_code)) is distinct from invitation.pin then
    -- Returning a status instead of raising commits the failed attempt.
    update private.participations set attempts=attempts+1 where id=p_id;
    return -1;
  end if;
  credit := private.credit_participant(host,p_lang);
  update private.participations set state='accepted',pin=null where id=p_id;
  insert into public.completion_tags(completion_id,tagged_user_id) values (host.id,uid)
    on conflict do nothing;
  return credit;
end $$;

revoke all on function public.get_outings(text),public.get_memories(date,text),
  public.complete_outing(uuid,text,text,double precision,double precision,double precision,text,uuid[],text,boolean,uuid[]),
  public.my_participations(text),public.answer_participation(uuid,boolean,text,text) from public,anon;
grant execute on function public.get_outings(text),public.get_memories(date,text),
  public.complete_outing(uuid,text,text,double precision,double precision,double precision,text,uuid[],text,boolean,uuid[]),
  public.my_participations(text),public.answer_participation(uuid,boolean,text,text) to authenticated;


create or replace function private.can_view_completion(p_completion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.quest_completions c
    where c.id = p_completion_id and not c.participant
      and (c.user_id = auth.uid()
           or (c.moderation_status = 'visible' and private.are_friends(auth.uid(), c.user_id)))
  )
$$;

create or replace function public.get_feed(p_lang text default 'de', p_before timestamptz default null,
                                p_limit integer default 20)
returns table (
  completion_id uuid,
  user_id uuid,
  username text,
  display_name text,
  avatar_path text,
  quest_title text,
  tier text,
  xp_awarded integer,
  location_verified boolean,
  photo_back_path text,
  photo_front_path text,
  created_at timestamptz,
  flame_count integer,
  i_reacted boolean,
  comment_count integer,
  is_own boolean,
  tagged_users jsonb,
  streak integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, p.id, p.username, p.display_name, p.avatar_path,
         private.quest_json(c.quest_id, p_lang) ->> 'title',
         q.tier, c.xp_awarded, c.location_verified,
         c.photo_back_path, c.photo_front_path, c.created_at,
         (select count(*)::integer from public.reactions r where r.completion_id = c.id),
         exists (select 1 from public.reactions r
                 where r.completion_id = c.id and r.user_id = auth.uid()),
         (select count(*)::integer from public.comments cm
          where cm.completion_id = c.id and cm.moderation_status = 'visible'
            and not private.is_blocked(auth.uid(), cm.user_id)),
         c.user_id = auth.uid(),
         coalesce((select jsonb_agg(jsonb_build_object('id', tp.id, 'display_name', tp.display_name))
                   from public.completion_tags t join public.profiles tp on tp.id = t.tagged_user_id
                   where t.completion_id = c.id and not private.is_blocked(auth.uid(), tp.id)),
                  '[]'::jsonb),
         private.effective_streak(p.current_streak, p.last_completed_on, p.streak_freezes)
  from public.quest_completions c
  join public.profiles p on p.id = c.user_id
  join public.quests q on q.id = c.quest_id
  where (c.user_id = auth.uid()
         or (c.moderation_status = 'visible' and private.are_friends(auth.uid(), c.user_id)))
    and not c.participant and c.moderation_status <> 'removed'
    and not private.is_banned(c.user_id)
    and (p_before is null or c.created_at < p_before)
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;

create or replace function public.get_profile(p_user_id uuid, p_lang text default 'de')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  p public.profiles;
  rel text;
  f public.friendships;
  base jsonb;
begin
  select * into p from public.profiles where id = p_user_id and onboarding_completed_at is not null;
  if not found or (p_user_id <> uid and private.is_blocked(uid, p_user_id)) then
    raise exception 'USER_NOT_FOUND';
  end if;

  select * into f from public.friendships
  where least(requester_id, addressee_id) = least(uid, p_user_id)
    and greatest(requester_id, addressee_id) = greatest(uid, p_user_id);
  rel := case
    when p_user_id = uid then 'self'
    when f.status = 'accepted' then 'friends'
    when f.requester_id = uid then 'request_sent'
    when f.id is not null then 'request_received'
    else null end;

  base := jsonb_build_object(
    'id', p.id,
    'username', p.username,
    'display_name', p.display_name,
    'avatar_path', case when rel is not null then p.avatar_path end,
    'city_id', p.city_id,
    'relationship', rel,
    'friendship_id', f.id,
    'member_since', p.created_at,
    'mutual_friends', (
      select count(*) from public.friendships a
      join public.friendships b
        on b.status = 'accepted'
       and (case when a.requester_id = uid then a.addressee_id else a.requester_id end)
           in (b.requester_id, b.addressee_id)
       and p_user_id in (b.requester_id, b.addressee_id)
      where a.status = 'accepted' and uid in (a.requester_id, a.addressee_id)
        and p_user_id not in (a.requester_id, a.addressee_id)
    )
  );

  if rel not in ('self', 'friends') or rel is null then
    return base;
  end if;

  return base || jsonb_build_object(
    'level', public.level_for_xp(p.xp_total),
    'xp_total', p.xp_total,
    'current_streak', private.effective_streak(p.current_streak, p.last_completed_on, p.streak_freezes),
    'longest_streak', p.longest_streak,
    'stats', jsonb_build_object('courage', p.stat_courage, 'curiosity', p.stat_curiosity,
                                'social', p.stat_social, 'explorer', p.stat_explorer),
    'quests_count', (select count(*) from public.quest_completions where user_id = p.id),
    'districts_count', (select count(distinct district_id) from public.completion_places
                        where user_id = p.id and district_id is not null),
    'week_xp', private.week_xp(p.id, private.week_start(private.today())),
    'achievements', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'icon', a.icon,
                                          'title', private.tr(a.title, p_lang),
                                          'unlocked_at', ua.unlocked_at)
                       order by ua.unlocked_at desc)
      from public.user_achievements ua join public.achievements a on a.id = ua.achievement_id
      where ua.user_id = p.id
    ), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(x order by x.created_at desc) from (
        select c.id as completion_id, c.created_at, q.tier,
               private.quest_json(c.quest_id, p_lang) ->> 'title' as quest_title,
               c.photo_back_path, c.photo_front_path
        from public.quest_completions c join public.quests q on q.id = c.quest_id
        where c.user_id = p.id
          and (c.moderation_status = 'visible' or p.id = uid)
          and not c.participant and c.moderation_status <> 'removed'
        order by c.created_at desc
        limit 12
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

-- Editorial entries. No affiliation is implied by a public directory link.
do $$
declare item record; qid uuid;
begin
  for item in select * from (values
    ('weekend-water','weekend',null,'',null,null,null,45,
      'Am Wasser entlang','Folge einem Bach, Kanal oder Fluss bis zur nächsten Brücke. Fotografiere eine Spiegelung vom sicheren Ufer aus.',
      'Along the water','Follow a stream, canal or river to the next bridge. Photograph a reflection from the bank.'),
    ('weekend-turns','weekend',null,'',null,null,null,35,
      'Drei Abzweigungen','Biegt abwechselnd in drei unbekannte Straßen ein. Allein unterwegs? Nimm dreimal die zweite Abzweigung. Fotografiere euren Fund.',
      'Three turns','Take turns choosing three unfamiliar streets. On your own? Take the second turn three times. Photograph a discovery.'),
    ('wu-1','campus','vienna','WU · Campus','https://www.wu.ac.at/en/programs/student-clubs',null,null,15,
      'Ecken und Kanten','Geh am Learning Center entlang. Finde einen Winkel, aus dem das Gebäude fast zu kippen scheint.',
      'Angles on campus','Walk around the Learning Center. Find an angle that makes the building look like it is leaning.'),
    ('wu-2','campus','vienna','WU · Student Clubs','https://www.wu.ac.at/en/programs/student-clubs',null,null,20,
      'Was macht ein Finance Club?','Finde am Campus einen Aushang für einen Clubabend. Welches Thema interessiert dich? Fotografiere ein Detail ohne Kontaktdaten.',
      'What does a finance club do?','Find a campus poster for a club night. Which topic interests you? Capture a detail without contact information.'),
    ('wu-3','campus','vienna','WU · Campus','https://www.wu.ac.at/en/programs/student-clubs',null,null,20,
      'Eine Idee für die Pause','Such dir einen Club aus und überlege, was du beim ersten Treffen fragen würdest. Fotografiere deine Frage auf Papier.',
      'An idea for your break','Pick a club and write down a question for your first meeting. Photograph your note.'),
    ('graz-3','campus','graz','Uni Graz · Campus','https://www.uni-graz.at/de/studium/studierendenvereine/',null,null,20,
      'Raus aus dem Hörsaal','Finde auf dem Weg zwischen zwei Unigebäuden ein Detail, das du bisher immer übersehen hast.',
      'Beyond the lecture hall','On your way between two campus buildings, find a detail you usually walk past.'),
    ('graz-1','campus','graz','Uni Graz · Campus','https://www.uni-graz.at/de/studium/studierendenvereine/',null,null,15,
      'Zwischen zwei Vorlesungen','Such am Campus einen ruhigen Platz für die nächste Pause. Zeig den Blick von dort.',
      'Between lectures','Find a quiet spot on campus for your next break. Show the view from there.'),
    ('graz-2','campus','graz','Graz · Finance Club Graz','https://www.financeclubgraz.at/',null,null,20,
      'Eine Frage für den Clubabend','Such dir einen Vortrag beim Finance Club Graz aus. Überleg dir eine Frage und fotografiere sie auf einem Zettel am Campus.',
      'One question for the club','Pick a talk at Finance Club Graz. Think of one question and photograph your handwritten note on campus.'),
    ('vienna-advent-26','city_events','vienna','Rathausplatz · Wiener Christkindlmarkt','https://www.wien.gv.at/freizeit/weihnachtsmaerkte','2026-11-13 10:00+01','2026-12-26 22:00+01',20,
      'Ein Licht im Advent','Finde am Rathausplatz ein besonderes Lichtmotiv. Der Markt öffnet um 10 Uhr und schließt um 22 Uhr, am 24.12. um 18:30 Uhr.',
      'A winter light','Frame an unusual light at Rathausplatz. Market hours are 10:00 to 22:00, closing at 18:30 on 24 December.'),
    ('graz-ice-26','city_events','graz','Landhaushof · Eiskrippe','https://www.graztourismus.at/de/veranstaltungen/veranstaltungskalender/eiskrippe_evt_2360','2026-11-28 08:00+01','2027-01-06 21:00+01',15,
      'Spuren im Eis','Finde ein Detail im Eis oder im Innenhof. Der Hof öffnet von 8 bis 21 Uhr. Wie lange das Eis hält, hängt vom Wetter ab.',
      'Traces of ice','Find a detail in the ice or courtyard. Open 08:00–21:00. The ice depends on the weather.'),
    ('vienna-ice-27','city_events','vienna','Rathausplatz · Wiener Eistraum','https://www.wien.gv.at/veranstaltungen/eistraum','2027-01-22 10:00+01','2027-03-07 22:00+01',15,
      'Eis vor dem Rathaus','Finde zwischen 10 und 22 Uhr vom öffentlichen Platz aus einen Blick auf die Eisbahn. Du brauchst kein Ticket.',
      'Ice at City Hall','Find a view of the rink from the public square between 10:00 and 22:00. No ticket needed.')
  ) as entries(slug,kind,city,place,url,starts,ends,minutes,title_de,body_de,title_en,body_en) loop
    insert into public.quests(slug,tier,xp,city_id,duration_minutes,active)
      values('outing-'||item.slug,'explore',25,item.city,item.minutes,false) returning id into qid;
    insert into public.quest_translations(quest_id,language,title,description) values
      (qid,'de',item.title_de,item.body_de),(qid,'en',item.title_en,item.body_en);
    insert into private.outings(quest_id,kind,place,source_url,starts_at,ends_at)
      values(qid,item.kind,item.place,item.url,item.starts::timestamptz,item.ends::timestamptz);
  end loop;
end $$;

-- The existing quest editor also manages curated entries. In the regular
-- pool active means eligible for random assignment. Outings have a separate
-- publication switch and stay out of that pool.
create function public.admin_outings()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_object_agg(o.quest_id,to_jsonb(o)) from private.outings o),'{}');
end $$;

create function public.admin_save_outing(p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  qid uuid;
  kind text := p->>'kind';
  start_time timestamptz := (p->>'starts_at')::timestamptz;
  end_time timestamptz := (p->>'ends_at')::timestamptz;
begin
  perform private.require_admin();
  if kind is null or kind not in ('city_events','campus','weekend')
     or p->>'tier' not in ('explore','social_light','brave')
     or (kind='city_events' and (start_time is null or end_time is null or nullif(p->>'city_id','') is null))
     or end_time<=start_time or (nullif(p->>'source_url','') is not null and p->>'source_url' !~ '^https://')
     or (p->>'duration_minutes')::int is null then raise exception 'INVALID_VALUE'; end if;
  if p->>'id' is null and exists(select from public.quests where slug=p->>'slug') then raise exception 'INVALID_SLUG'; end if;
  qid := public.admin_upsert_quest(p || jsonb_build_object('active',false));
  insert into private.outings(quest_id,kind,place,partner,source_url,starts_at,ends_at,published)
  values(qid,kind,coalesce(p->>'place',''),nullif(p->>'partner',''),nullif(p->>'source_url',''),
      start_time,end_time,coalesce((p->>'active')::boolean,false))
  on conflict (quest_id) do update set kind=excluded.kind,place=excluded.place,partner=excluded.partner,
    source_url=excluded.source_url,starts_at=excluded.starts_at,ends_at=excluded.ends_at,published=excluded.published;
  perform private.audit('save_outing',qid::text,p);
  return qid;
end $$;

create function public.admin_publish_outing(p_id uuid,p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update private.outings set published=p_active where quest_id=p_id;
  if not found then raise exception 'QUEST_NOT_FOUND'; end if;
  perform private.audit('publish_outing',p_id::text,jsonb_build_object('active',p_active));
end $$;
revoke all on function public.admin_outings(),public.admin_save_outing(jsonb),
  public.admin_publish_outing(uuid,boolean) from public,anon;
grant execute on function public.admin_outings(),public.admin_save_outing(jsonb),
  public.admin_publish_outing(uuid,boolean) to authenticated;

-- Import only factual metadata. Review and add a real, free-to-do prompt
-- in the quest editor before publication. Provider changes reopen review.
create function public.stage_city_events(p_items jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  qid uuid;
  total integer := 0;
  event_key text;
  begin_at timestamptz;
  finish_at timestamptz;
begin
  for item in select value from jsonb_array_elements(p_items) loop
    event_key := item->>'external_id';
    if event_key is null or event_key !~ '^ticketmaster:[A-Za-z0-9_-]+$' then raise exception 'INVALID_VALUE'; end if;
    perform pg_advisory_xact_lock(hashtextextended(event_key,0));
    select quest_id into qid from private.outings where external_id=event_key;
    if item->>'status'='cancelled' then
      update private.outings set published=false where quest_id=qid;
      continue;
    end if;
    begin_at := (item->>'starts_at')::timestamptz;
    finish_at := (item->>'ends_at')::timestamptz;
    if begin_at is null or finish_at is null or finish_at<=begin_at or item->>'city_id' not in ('vienna','graz')
      or coalesce(item->>'source_url','') !~ '^https://' then raise exception 'INVALID_VALUE'; end if;
    if qid is null then
      insert into public.quests(slug,tier,xp,city_id,duration_minutes,active)
      values('event-'||md5(event_key),'explore',25,item->>'city_id',20,false) returning id into qid;
      insert into public.quest_translations(quest_id,language,title,description) values
        (qid,'de',left(item->>'title',80),'Finde vor dem Veranstaltungsort ein besonderes Detail. Bleib im öffentlichen Bereich.'),
        (qid,'en',left(item->>'title',80),'Find an unusual detail outside the venue. Stay in the public area.');
      insert into private.outings(quest_id,kind,place,source_url,starts_at,ends_at,published,external_id)
      values(qid,'city_events',item->>'place',item->>'source_url',begin_at,finish_at,false,event_key);
    else
      update private.outings set starts_at=begin_at,ends_at=finish_at,place=item->>'place',
        source_url=item->>'source_url',published=false
      where quest_id=qid and (starts_at, ends_at, place, source_url)
        is distinct from (begin_at, finish_at, item->>'place', item->>'source_url');
    end if;
    total := total+1;
  end loop;
  return total;
end $$;
revoke all on function public.stage_city_events(jsonb) from public,anon,authenticated;
grant execute on function public.stage_city_events(jsonb) to service_role;
