-- The alternative to today's quest is rolled at random (a slot-machine style
-- reel in the app). The server picks; the app only animates the result.

alter table public.daily_assignments add column alt_rolls smallint not null default 0;

insert into public.app_config (key, value, description) values
  ('quests.rolls_per_day', '3', 'How often a user may roll the alternative quest per day.')
on conflict (key) do nothing;

-- get_today stays as it is, but is wrapped to report the roll state as well.
alter function public.get_today(text) set schema private;
alter function private.get_today(text) rename to get_today_base;
revoke execute on function private.get_today_base(text) from public, anon, authenticated;

create function public.get_today(p_lang text default 'de')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_user();
  base jsonb := private.get_today_base(p_lang);
  rolls integer;
  max_rolls integer;
begin
  select alt_rolls into rolls from public.daily_assignments
  where user_id = uid and quest_date = (base ->> 'date')::date;
  rolls := coalesce(rolls, 0);
  max_rolls := case when private.feature('quest_reroll')
                    then greatest(1, private.cfg_int('quests.rolls_per_day', 3)) else 1 end;
  return base || jsonb_build_object(
    'alt_rolls', rolls,
    'alt_rolls_left', case when base ->> 'completed_slot' is null
                           then greatest(0, max_rolls - rolls) else 0 end
  );
end;
$$;

-- Rolls a new random alternative for today. The result stays for the day.
create function public.roll_alternative(p_lang text default 'de')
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
  max_rolls integer;
begin
  perform public.get_today(p_lang); -- makes sure today's assignment exists
  select * into prof from public.profiles where id = uid;
  select * into da from public.daily_assignments where user_id = uid and quest_date = d for update;

  if exists (select 1 from public.quest_completions
             where user_id = uid and quest_date = d and slot in ('main', 'easy')) then
    raise exception 'ALREADY_COMPLETED';
  end if;
  max_rolls := case when private.feature('quest_reroll')
                    then greatest(1, private.cfg_int('quests.rolls_per_day', 3)) else 1 end;
  if da.alt_rolls >= max_rolls then
    raise exception 'NO_REROLLS_LEFT';
  end if;

  new_id := private.pick_quest(uid, prof.city_id, array['easy', 'explore', 'social_light'],
                               array[da.main_quest_id, da.easy_quest_id]);
  if new_id is null then
    raise exception 'NO_QUESTS_AVAILABLE';
  end if;

  update public.daily_assignments set easy_quest_id = new_id, alt_rolls = alt_rolls + 1
  where user_id = uid and quest_date = d;
  return public.get_today(p_lang);
end;
$$;

revoke all on function public.get_today(text), public.roll_alternative(text) from public, anon;
grant execute on function public.get_today(text), public.roll_alternative(text) to authenticated;
