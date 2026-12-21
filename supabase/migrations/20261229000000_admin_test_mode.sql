-- Test mode for admins: unlimited rolls and swaps, quests without a location proof,
-- and a reset of the own day so a quest can be done again. Only `admin`, not moderators.

-- 1. Quests without a location proof --------------------------------------------
alter function public.complete_quest(uuid, text, text, double precision, double precision,
                                     double precision, text, uuid[], text) set schema private;
alter function private.complete_quest(uuid, text, text, double precision, double precision,
                                      double precision, text, uuid[], text) rename to complete_quest_base;
revoke execute on function private.complete_quest_base(uuid, text, text, double precision, double precision,
                                                       double precision, text, uuid[], text) from public, anon, authenticated;

create function public.complete_quest(
  p_quest_id uuid,
  p_photo_back_path text,
  p_photo_front_path text,
  p_latitude double precision default null,
  p_longitude double precision default null,
  p_accuracy_m double precision default null,
  p_district_id text default null,
  p_tagged_user_ids uuid[] default null,
  p_lang text default 'de'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  q public.quests;
begin
  -- An admin without a location counts as standing at the quest's place.
  if private.is_admin() and p_latitude is null then
    select * into q from public.quests where id = p_quest_id;
    if q.latitude is not null then
      p_latitude := q.latitude;
      p_longitude := q.longitude;
      p_accuracy_m := 0;
    end if;
  end if;
  return private.complete_quest_base(p_quest_id, p_photo_back_path, p_photo_front_path, p_latitude,
                                     p_longitude, p_accuracy_m, p_district_id, p_tagged_user_ids, p_lang);
end;
$$;

-- 2. Unlimited rolls and swaps ---------------------------------------------------
create or replace function private.max_alt_rolls()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when private.is_admin() then 999
              when private.feature('quest_reroll') then greatest(1, private.cfg_int('quests.rolls_per_day', 3))
              else 1 end
$$;

create or replace function public.get_today(p_lang text default 'de')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  base jsonb := private.get_today_base(p_lang);
  rolls integer;
  open_day boolean := base ->> 'completed_slot' is null;
begin
  select alt_rolls into rolls from public.daily_assignments
  where user_id = uid and quest_date = (base ->> 'date')::date;
  rolls := coalesce(rolls, 0);
  return base || jsonb_build_object(
    'alt_rolls', rolls,
    'alt_rolls_left', case when open_day then greatest(0, private.max_alt_rolls() - rolls) else 0 end,
    'test_mode', private.is_admin()
  ) || case when private.is_admin() and open_day then jsonb_build_object('rerolls_left', 999) else '{}'::jsonb end;
end;
$$;

create or replace function public.roll_alternative(p_lang text default 'de')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  d date := private.today();
  prof public.profiles;
  da public.daily_assignments;
  new_id uuid;
begin
  perform public.get_today(p_lang);
  select * into prof from public.profiles where id = uid;
  select * into da from public.daily_assignments where user_id = uid and quest_date = d for update;
  if exists (select 1 from public.quest_completions
             where user_id = uid and quest_date = d and slot in ('main', 'easy')) then
    raise exception 'ALREADY_COMPLETED';
  end if;
  if da.alt_rolls >= private.max_alt_rolls() then
    raise exception 'NO_REROLLS_LEFT';
  end if;
  new_id := private.pick_quest(uid, prof.city_id, array['easy', 'explore', 'social_light'],
                               array[da.main_quest_id, da.easy_quest_id]);
  if new_id is null then
    raise exception 'NO_QUESTS_AVAILABLE';
  end if;
  update public.daily_assignments set easy_quest_id = new_id, alt_rolls = least(alt_rolls + 1, 32000)
  where user_id = uid and quest_date = d;
  return public.get_today(p_lang);
end;
$$;

create or replace function public.reroll_quest(p_lang text default 'de')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  d date := private.today();
  prof public.profiles;
  da public.daily_assignments;
  new_id uuid;
begin
  if not private.is_admin() then
    perform private.require_feature('quest_reroll');
  end if;
  perform public.get_today(p_lang);
  select * into prof from public.profiles where id = uid;
  select * into da from public.daily_assignments where user_id = uid and quest_date = d for update;
  if exists (select 1 from public.quest_completions
             where user_id = uid and quest_date = d and slot in ('main', 'easy')) then
    raise exception 'ALREADY_COMPLETED';
  end if;
  if not private.is_admin() and da.rerolls >= private.cfg_int('quests.rerolls_per_day', 1) then
    raise exception 'NO_REROLLS_LEFT';
  end if;
  new_id := private.pick_quest(uid, prof.city_id, private.main_tiers(prof.courage_level),
                               array[da.main_quest_id, da.easy_quest_id]);
  if new_id is null then
    raise exception 'NO_QUESTS_AVAILABLE';
  end if;
  update public.daily_assignments set main_quest_id = new_id, rerolls = least(rerolls + 1, 32000)
  where user_id = uid and quest_date = d;
  return public.get_today(p_lang);
end;
$$;

-- 3. Reset the own day ----------------------------------------------------------
-- Deletes the admin's own quests of today (and this week's boss) plus the rolls, so
-- everything can be done again. XP already earned stays.
create function public.admin_reset_my_day()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
begin
  perform private.require_admin();
  delete from public.quest_completions
  where user_id = uid
    and ((quest_date = private.today() and slot in ('main', 'easy'))
         or (week_start = private.week_start(private.today()) and slot = 'boss'));
  update public.daily_assignments set alt_rolls = 0, rerolls = 0
  where user_id = uid and quest_date = private.today();
end;
$$;

revoke all on function public.complete_quest(uuid, text, text, double precision, double precision,
  double precision, text, uuid[], text), public.get_today(text), public.roll_alternative(text),
  public.reroll_quest(text), public.admin_reset_my_day(), private.max_alt_rolls() from public, anon;
grant execute on function public.complete_quest(uuid, text, text, double precision, double precision,
  double precision, text, uuid[], text), public.get_today(text), public.roll_alternative(text),
  public.reroll_quest(text), public.admin_reset_my_day() to authenticated;
