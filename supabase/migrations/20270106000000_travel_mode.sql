-- Travel mode: quests and events follow the city the phone is in.
-- The phone finds the city itself and only sends its id. The exact position never leaves the phone.

create table public.travel_mode (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  enabled boolean not null default false,
  home_city_id text references public.cities (id),
  updated_at timestamptz not null default now()
);
alter table public.travel_mode enable row level security;
create policy "read own travel mode" on public.travel_mode
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.travel_mode from anon, authenticated;
grant select on public.travel_mode to authenticated;

-- While travelling, profiles.city_id is the current city. Friends must not read it from the table;
-- they get the home city from get_profile.
drop policy "read own, friends and requests" on public.profiles;
create policy "read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

-- Turning it on remembers the home city, turning it off goes back there.
create function public.set_travel_mode(p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  t public.travel_mode;
begin
  perform 1 from public.profiles where id = uid for update;
  select * into t from public.travel_mode where user_id = uid;
  if coalesce(t.enabled, false) = p_enabled then return; end if;
  if p_enabled then
    insert into public.travel_mode (user_id, enabled, home_city_id)
    select uid, true, city_id from public.profiles where id = uid
    on conflict (user_id) do update set enabled = true, home_city_id = excluded.home_city_id, updated_at = now();
  else
    update public.travel_mode set enabled = false, updated_at = now() where user_id = uid;
    update public.profiles set city_id = t.home_city_id
    where id = uid and t.home_city_id is not null and city_id is distinct from t.home_city_id;
  end if;
end;
$$;

-- The phone reports the city it is in. Only works while travel mode is on.
create function public.set_travel_city(p_city_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
begin
  if not exists (select 1 from public.cities where id = p_city_id and active) then
    raise exception 'INVALID_VALUE';
  end if;
  update public.profiles set city_id = p_city_id
  where id = uid and city_id is distinct from p_city_id
    and exists (select 1 from public.travel_mode t where t.user_id = uid and t.enabled);
end;
$$;

revoke execute on function public.set_travel_mode(boolean) from public, anon;
revoke execute on function public.set_travel_city(text) from public, anon;
grant execute on function public.set_travel_mode(boolean) to authenticated;
grant execute on function public.set_travel_city(text) to authenticated;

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
    -- Others see the home city, never where someone is travelling right now.
    'city_id', case when p.id = uid then p.city_id else coalesce(
      (select t.home_city_id from public.travel_mode t where t.user_id = p.id and t.enabled), p.city_id) end,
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
          and (p.id = uid or (c.moderation_status = 'visible' and private.post_is_open(c.created_at)))
          and not c.participant and c.moderation_status <> 'removed'
        order by c.created_at desc
        limit 12
      ) x
    ), '[]'::jsonb)
  );
end;
$$;
