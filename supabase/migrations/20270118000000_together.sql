-- Three things to do with friends: invite them to an event, show that you are out,
-- and do a quest as a pair. Nothing here is visible to strangers.

insert into public.feature_flags (key, enabled, description) values
  ('event_invites', true, 'Invite friends or a group to an event.'),
  ('out_now', true, 'Show friends for two hours that you are out.'),
  ('quest_together', true, 'Invite a friend to do the same quest.')
on conflict (key) do nothing;

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'friend_request', 'friend_accepted', 'flame', 'comment', 'duel_challenge', 'duel_accepted',
  'nudge', 'tagged', 'coop_bonus', 'referral_joined', 'referral_reward', 'achievement',
  'challenge_reached', 'broadcast', 'event_invite', 'event_yes', 'quest_invite', 'quest_yes'));

create or replace function public.claim_push_batch(p_limit integer default 500)
returns table (
  notification_id uuid, user_id uuid, type text, data jsonb,
  actor_name text, tokens text[], language text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with picked as (
    select n.id from public.notifications n
    where n.push_sent_at is null and n.created_at > now() - interval '6 hours'
    order by n.created_at
    limit least(greatest(coalesce(p_limit, 500), 1), 1000)
    for update skip locked
  ),
  marked as (
    update public.notifications n set push_sent_at = now()
    from picked where n.id = picked.id
    returning n.id, n.user_id, n.type, n.data, n.actor_id
  )
  select m.id, m.user_id, m.type, m.data, a.display_name,
         array(select t.token from public.push_tokens t where t.user_id = m.user_id),
         coalesce((select t.language from public.push_tokens t where t.user_id = m.user_id
                   order by t.updated_at desc limit 1), p.language)
  from marked m
  join public.profiles p on p.id = m.user_id
  left join public.profiles a on a.id = m.actor_id
  where exists (select 1 from public.push_tokens t where t.user_id = m.user_id)
    and private.flag_on('push_notifications', m.user_id, p.city_id, null, null)
    and coalesce((p.notification_prefs ->> (case
          when m.type in ('flame', 'comment', 'tagged', 'coop_bonus', 'event_invite', 'event_yes', 'quest_invite', 'quest_yes') then 'social'
          when m.type in ('friend_request', 'friend_accepted', 'referral_joined', 'referral_reward') then 'friends'
          when m.type in ('duel_challenge', 'duel_accepted') then 'duels'
          when m.type = 'nudge' then 'nudges'
          else 'news' end))::boolean, true);
end;
$$;

-- ---------- Invitations to events ----------

create table public.event_invites (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  event_key text not null check (char_length(event_key) between 3 and 300),
  event jsonb not null,            -- the event as the sender saw it
  starts_at timestamptz not null,
  coming boolean,                  -- null = no answer yet
  created_at timestamptz not null default now(),
  unique (from_user, to_user, event_key),
  check (from_user <> to_user)
);
create index event_invites_to on public.event_invites (to_user, starts_at);
alter table public.event_invites enable row level security;
revoke all on public.event_invites from public, anon, authenticated;

create function public.invite_to_event(p_key text, p_event jsonb, p_starts_at timestamptz,
  p_friends uuid[] default null, p_group uuid default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  clean jsonb := p_event;
  who uuid;
  new_id uuid;
  sent integer := 0;
begin
  perform private.require_feature('event_invites');
  delete from public.event_invites where starts_at < now() - interval '2 days';
  if p_key is null or char_length(p_key) not between 3 and 300 or p_starts_at is null
     or p_starts_at < now() - interval '1 day' or p_starts_at > now() + interval '60 days'
     or jsonb_typeof(clean) is distinct from 'object' or char_length(clean::text) > 4000
     or jsonb_typeof(clean -> 'title') is distinct from 'string' or char_length(clean ->> 'title') not between 1 and 200
     or jsonb_typeof(clean -> 'source') is distinct from 'object' then
    raise exception 'INVALID_VALUE';
  end if;
  -- Only safe links travel to other people.
  if coalesce(clean ->> 'url', '') !~ '^https://' then clean := jsonb_set(clean, '{url}', '""'); end if;
  if p_group is not null and not private.in_group(uid, p_group) then raise exception 'GROUP_NOT_FOUND'; end if;
  if exists (select 1 from unnest(coalesce(p_friends, '{}')) f(id) where not private.are_friends(uid, f.id)) then
    raise exception 'NOT_FRIENDS';
  end if;
  if (select count(*) from public.event_invites where from_user = uid and created_at > now() - interval '1 day') >= 100 then
    raise exception 'INVITE_LIMIT';
  end if;
  for who in
    select distinct x.id from (
      select unnest(coalesce(p_friends, '{}')) as id
      union all select m.user_id from public.group_members m where m.group_id = p_group) x
    where x.id <> uid and not private.is_blocked(uid, x.id) and not private.is_banned(x.id)
    limit 50
  loop
    insert into public.event_invites (from_user, to_user, event_key, event, starts_at)
    values (uid, who, p_key, clean, p_starts_at)
    on conflict (from_user, to_user, event_key) do nothing returning id into new_id;
    if found then
      sent := sent + 1;
      perform private.notify(who, 'event_invite', uid,
        jsonb_build_object('invite_id', new_id, 'event_title', left(clean ->> 'title', 80), 'path', '/events'));
    end if;
  end loop;
  return sent;
end $$;

-- What is still coming up: invitations to me, and who I asked.
create function public.get_event_invites()
returns table (id uuid, mine boolean, user_id uuid, display_name text, avatar_path text,
               event_key text, event jsonb, starts_at timestamptz, coming boolean)
language sql stable security definer set search_path = '' as $$
  select e.id, e.from_user = me.id, p.id, p.display_name, p.avatar_path, e.event_key, e.event, e.starts_at, e.coming
  from (select private.require_user() as id) me
  join public.event_invites e on me.id in (e.from_user, e.to_user)
  join public.profiles p on p.id = case when e.from_user = me.id then e.to_user else e.from_user end
  where e.starts_at > now() - interval '6 hours'
    and not private.is_blocked(me.id, p.id) and not private.is_banned(p.id)
  order by e.starts_at, e.created_at
$$;

create function public.answer_event_invite(p_id uuid, p_coming boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  e public.event_invites;
begin
  select * into e from public.event_invites where id = p_id and to_user = uid for update;
  if e.id is null or p_coming is null then raise exception 'NOT_FOUND'; end if;
  if e.coming is not distinct from p_coming then return; end if;
  update public.event_invites set coming = p_coming where id = p_id;
  -- Only a yes is worth a message, and only the first time.
  if p_coming and e.coming is null then
    perform private.notify(e.from_user, 'event_yes', uid,
      jsonb_build_object('event_title', left(e.event ->> 'title', 80), 'path', '/events'));
  end if;
end $$;

-- ---------- "I'm out" ----------

create table public.out_now (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  until timestamptz not null,
  -- About one kilometre exact, on purpose.
  latitude numeric(5, 2) not null,
  longitude numeric(5, 2) not null,
  district_id text references public.districts (id)
);
alter table public.out_now enable row level security;
revoke all on public.out_now from public, anon, authenticated;

create function public.go_out(p_latitude double precision, p_longitude double precision)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  lat numeric(5, 2);
  lng numeric(5, 2);
  district text;
  ends timestamptz := now() + interval '2 hours';
begin
  perform private.require_feature('out_now');
  if p_latitude is null or p_longitude is null or p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then
    raise exception 'LOCATION_REQUIRED';
  end if;
  lat := round(p_latitude::numeric, 2);
  lng := round(p_longitude::numeric, 2);
  select d.id into district from public.districts d
  where private.distance_m(p_latitude, p_longitude, d.center_lat, d.center_lng) < 4000
  order by private.distance_m(p_latitude, p_longitude, d.center_lat, d.center_lng) limit 1;
  delete from public.out_now where until < now();
  insert into public.out_now (user_id, until, latitude, longitude, district_id) values (uid, ends, lat, lng, district)
  on conflict (user_id) do update set until = excluded.until, latitude = excluded.latitude,
    longitude = excluded.longitude, district_id = excluded.district_id;
  return ends;
end $$;

create function public.stop_out()
returns void language sql security definer set search_path = '' as $$
  delete from public.out_now where user_id = private.require_user()
$$;

-- Friends who are out right now, and my own entry.
create function public.get_out_now()
returns table (user_id uuid, is_me boolean, display_name text, avatar_path text, until timestamptz,
               district text, latitude double precision, longitude double precision)
language sql stable security definer set search_path = '' as $$
  select p.id, p.id = me.id, p.display_name, p.avatar_path, o.until, d.name, o.latitude::double precision, o.longitude::double precision
  from (select private.require_user() as id) me
  join public.out_now o on o.until > now()
  join public.profiles p on p.id = o.user_id
  left join public.districts d on d.id = o.district_id
  where o.user_id = me.id
     or (private.are_friends(me.id, o.user_id) and not private.is_blocked(me.id, o.user_id) and not private.is_banned(o.user_id))
  order by p.id <> me.id, o.until desc
$$;

-- ---------- A quest as a pair ----------

create table public.quest_invites (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  quest_id uuid not null references public.quests (id) on delete cascade,
  quest_date date not null,
  coming boolean,
  from_completion uuid references public.quest_completions (id) on delete set null,
  to_completion uuid references public.quest_completions (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (from_user, to_user, quest_id, quest_date),
  check (from_user <> to_user)
);
create index quest_invites_to on public.quest_invites (to_user, quest_date);
create index quest_invites_from_post on public.quest_invites (from_completion);
create index quest_invites_to_post on public.quest_invites (to_completion);
alter table public.quest_invites enable row level security;
revoke all on public.quest_invites from public, anon, authenticated;

create function public.invite_to_quest(p_quest uuid, p_friend uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  c public.daily_choices := private.choices_of(uid);
  q public.quests;
  mine uuid;
  new_id uuid;
begin
  perform private.require_feature('quest_together');
  if p_friend is null or p_friend = uid or not private.are_friends(uid, p_friend)
     or private.is_blocked(uid, p_friend) or private.is_banned(p_friend) then
    raise exception 'NOT_FRIENDS';
  end if;
  select * into q from public.quests where id = p_quest;
  select x.id into mine from public.quest_completions x where x.user_id = uid and x.quest_date = c.quest_date and x.quest_id = p_quest;
  if q.id is null or (mine is null
     and not (q.id = any (array[c.city_quest_id, c.own_quest_id, c.brave_quest_id, c.friends_quest_id] || c.home_quest_ids || c.offered))) then
    raise exception 'QUEST_NOT_ASSIGNED';
  end if;
  -- A place only works for someone who lives in the same city.
  if q.latitude is not null and (select city_id from public.profiles where id = p_friend) is distinct from
     coalesce(q.city_id, c.city_id) then
    raise exception 'OTHER_CITY';
  end if;
  -- One partner for each quest.
  if exists (select 1 from public.quest_invites i where i.quest_date = c.quest_date and i.quest_id = p_quest
             and uid in (i.from_user, i.to_user) and i.coming is not false
             and p_friend not in (i.from_user, i.to_user)) then
    raise exception 'ALREADY_PAIRED';
  end if;
  if exists (select 1 from public.quest_invites i where i.quest_date = c.quest_date and i.quest_id = p_quest
             and uid in (i.from_user, i.to_user) and p_friend in (i.from_user, i.to_user) and i.coming is false) then
    raise exception 'INVITE_DECLINED';
  end if;
  if exists (select 1 from public.quest_invites i where i.quest_date = c.quest_date and i.quest_id = p_quest
             and uid in (i.from_user, i.to_user) and p_friend in (i.from_user, i.to_user)) then
    return;
  end if;
  insert into public.quest_invites (from_user, to_user, quest_id, quest_date, from_completion)
  values (uid, p_friend, p_quest, c.quest_date, mine) returning id into new_id;
  perform private.notify(p_friend, 'quest_invite', uid,
    jsonb_build_object('invite_id', new_id, 'quest_title', private.completion_or_quest_title(p_quest), 'path', '/'));
end $$;

create function private.completion_or_quest_title(p_quest uuid)
returns text language sql stable security definer set search_path = '' as $$
  select title from public.quest_translations where quest_id = p_quest order by language <> 'de' limit 1
$$;

create function public.answer_quest_invite(p_id uuid, p_coming boolean, p_lang text default 'de')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  c public.daily_choices := private.choices_of(uid);
  i public.quest_invites;
  mine uuid;
begin
  select * into i from public.quest_invites where id = p_id and to_user = uid and quest_date = c.quest_date for update;
  if i.id is null or p_coming is null then raise exception 'NOT_FOUND'; end if;
  if p_coming then
    if not private.are_friends(uid, i.from_user) or private.is_blocked(uid, i.from_user) then raise exception 'NOT_FRIENDS'; end if;
    if exists (select 1 from public.quest_invites x where x.id <> i.id and x.quest_date = i.quest_date
               and x.quest_id = i.quest_id and x.coming and uid in (x.from_user, x.to_user)) then
      raise exception 'ALREADY_PAIRED';
    end if;
    -- The quest is now one of mine for today.
    update public.daily_choices set offered = offered || i.quest_id
    where user_id = uid and quest_date = c.quest_date and not (i.quest_id = any (offered));
    select x.id into mine from public.quest_completions x where x.user_id = uid and x.quest_date = i.quest_date and x.quest_id = i.quest_id;
  end if;
  update public.quest_invites set coming = p_coming, to_completion = coalesce(mine, to_completion) where id = p_id;
  if p_coming and i.coming is null then
    perform private.notify(i.from_user, 'quest_yes', uid,
      jsonb_build_object('quest_title', private.completion_or_quest_title(i.quest_id), 'path', '/'));
  end if;
  return private.choices_json(uid, p_lang);
end $$;

-- A finished quest belongs to its pair.
create function private.link_pair()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.quest_invites set from_completion = new.id
  where from_user = new.user_id and quest_id = new.quest_id and quest_date = new.quest_date;
  -- Doing it without answering is a yes.
  update public.quest_invites set to_completion = new.id, coming = true
  where to_user = new.user_id and quest_id = new.quest_id and quest_date = new.quest_date and coming is not false;
  return new;
end $$;
create trigger completions_pair after insert on public.quest_completions
  for each row execute function private.link_pair();

-- The other photo of a pair, for posts the caller can see both of.
create function public.get_pairs(p_ids uuid[])
returns table (post uuid, partner_post uuid, user_id uuid, display_name text, back_path text, front_path text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select distinct on (x.post) x.post, c.id, p.id, p.display_name, c.photo_back_path, c.photo_front_path, c.created_at
  from (select i.from_completion as post, i.to_completion as other from public.quest_invites i where i.coming
        union all
        select i.to_completion, i.from_completion from public.quest_invites i where i.coming) x
  join public.quest_completions c on c.id = x.other
  join public.profiles p on p.id = c.user_id
  where x.post = any (p_ids[1:100])
    and private.can_view_completion(x.post) and private.can_view_completion(c.id)
    and not private.is_blocked(private.require_user(), c.user_id)
  order by x.post, c.created_at
$$;

-- Today's cards say with whom, and open invitations are listed.
create or replace function private.choices_json(p_user uuid, p_lang text)
returns jsonb
language sql security definer set search_path = ''
as $$
  with b as (select private.choices_json_base(p_user, p_lang) as day),
  cards as (
    select x.card, x.n from b, jsonb_array_elements(b.day -> 'cards') with ordinality x(card, n)
    union all
    select jsonb_build_object('kind', 'mine', 'done', true, 'quest', private.quest_json(c.quest_id, p_lang) || jsonb_build_object(
        'id', c.id, 'title', private.completion_title(c.id, p_lang), 'indoor', false, 'needs_company', false, 'interests', '[]'::jsonb)),
      1000 + row_number() over (order by c.created_at)
    from public.quest_completions c
    where c.user_id = p_user and c.quest_date = private.today() and c.slot = 'own'
  ),
  pairs as (
    select i.quest_id, min(p.display_name) as name
    from public.quest_invites i
    join public.profiles p on p.id = case when i.from_user = p_user then i.to_user else i.from_user end
    where i.quest_date = private.today() and i.coming and p_user in (i.from_user, i.to_user)
      and not private.is_blocked(p_user, p.id) and not private.is_banned(p.id)
    group by i.quest_id
  ),
  extra as (
    select private.card_json(p_user, 'together', pairs.quest_id, p_lang) || jsonb_build_object('with', pairs.name) as card, 2000 as n
    from pairs
    where not exists (select 1 from cards where cards.card #>> '{quest,id}' = pairs.quest_id::text)
  )
  select b.day || jsonb_build_object(
    'rolls_left', private.rolls_left(p_user),
    'cards', coalesce((
      select jsonb_agg(jsonb_set(x.card, '{quest,question}', coalesce(to_jsonb(private.question_for((x.card #>> '{quest,id}')::uuid, p_lang)), 'null'))
        || coalesce((select jsonb_build_object('with', pairs.name) from pairs where pairs.quest_id::text = x.card #>> '{quest,id}'), '{}')
        order by x.n)
      from (select * from cards union all select * from extra) x), '[]'),
    'invites', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'name', p.display_name, 'title', private.quest_json(i.quest_id, p_lang) ->> 'title') order by i.created_at)
      from public.quest_invites i join public.profiles p on p.id = i.from_user
      where i.to_user = p_user and i.quest_date = private.today() and i.coming is null
        and private.are_friends(p_user, i.from_user) and not private.is_blocked(p_user, i.from_user)), '[]'))
  from b
$$;

revoke all on function private.completion_or_quest_title(uuid), private.link_pair() from public, anon, authenticated;
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('invite_to_event', 'get_event_invites', 'answer_event_invite',
      'go_out', 'stop_out', 'get_out_now', 'invite_to_quest', 'answer_quest_invite', 'get_pairs')
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
