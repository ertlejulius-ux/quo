-- Tests for the growth features and the admin control center.
-- Runs after 01_flow_test.sql on the same throwaway database.
\set ON_ERROR_STOP 1

-- Four new users: carol, dave, erin (Vienna) and frank (admin)
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'carol@test.local'),
  ('00000000-0000-0000-0000-0000000000d1', 'dave@test.local'),
  ('00000000-0000-0000-0000-0000000000e1', 'erin@test.local'),
  ('00000000-0000-0000-0000-0000000000f1', 'frank@test.local');

update public.feature_flags set enabled = true where key = 'achievements';
insert into public.admins (user_id, role) values ('00000000-0000-0000-0000-0000000000f1', 'admin');

-- Proof photos "uploaded" for everybody
insert into storage.objects (bucket_id, name)
select 'proofs', u || '/' || f || '.jpg'
from unnest(array['00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1',
                  '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f1']) as u,
     unnest(array['b1', 'f1', 'b2', 'f2']) as f;

do $$ begin
  assert (select count(*) from public.profiles
          where id::text like '00000000-0000-0000-0000-0000000000_1' and invite_code ~ '^[0-9A-FXZ]{7}$') = 4,
    'every new user has an invite code';
end $$;

-- ---------- Before login: bootstrap works, everything else not ----------
set role anon;
do $$
declare b jsonb;
begin
  b := public.get_app_bootstrap('ios', '0.9.0', 'de');
  assert (b ->> 'force_update')::boolean, 'old version must update';
  assert not (public.get_app_bootstrap('ios', '1.0.0', 'de') ->> 'force_update')::boolean;
  assert not (public.get_app_bootstrap('ios', '1.0.0', 'de') ->> 'update_available')::boolean;
  assert (b -> 'config' -> 'coop.bonus_xp')::int = 15, 'config is sent';
  assert (b -> 'flags' ->> 'phone_login')::boolean = false, 'flags are sent';
  assert (b -> 'flags' ->> 'invites')::boolean, 'invites on';
  assert (b -> 'maintenance' ->> 'enabled')::boolean = false;
  assert b ->> 'staff_role' is null;
  begin
    perform public.admin_get_dashboard();
    assert false, 'anon must not see the dashboard';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set role authenticated;

-- ---------- Onboarding of the four ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false);
do $$ begin
  perform public.set_birthdate(date '2000-02-02');
  perform public.complete_onboarding('carol', 'Carol', 1::smallint, 'vienna', 'de', true);
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', false);
do $$ begin
  perform public.set_birthdate(date '2000-02-02');
  perform public.complete_onboarding('erin', 'Erin', 1::smallint, 'vienna', 'de', true);
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
do $$ begin
  perform public.set_birthdate(date '1995-02-02');
  perform public.complete_onboarding('frank', 'Frank', 1::smallint, 'vienna', 'de', true);
end $$;

-- ---------- Non-staff can't use admin functions ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false);
do $$ begin
  begin
    perform public.admin_get_dashboard();
    assert false, 'carol is no admin';
  exception when others then assert sqlerrm = 'FORBIDDEN', sqlerrm;
  end;
  begin
    perform public.admin_set_config('coop.bonus_xp', '99');
    assert false, 'carol is no admin';
  exception when others then assert sqlerrm = 'FORBIDDEN', sqlerrm;
  end;
  assert (select count(*) from public.app_config) = 0, 'config table not readable for users';
  assert (select count(*) from public.admin_audit_log) = 0;
end $$;

-- ---------- Admin changes things live ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
do $$
declare
  b jsonb;
  ann uuid;
begin
  perform public.admin_set_config('coop.bonus_xp', '20');
  perform public.admin_set_translation('de', 'today.allDone', 'Stark! Morgen geht''s weiter.');
  ann := public.admin_upsert_announcement(jsonb_build_object(
    'title', jsonb_build_object('de', 'Doppelte XP', 'en', 'Double XP'),
    'body', jsonb_build_object('de', 'Nur dieses Wochenende.'),
    'style', 'event', 'city_id', 'vienna'));
  perform public.admin_upsert_flag('leaderboard', true, 0, null, null, null, 'test: 0 %');

  b := public.get_app_bootstrap('android', '1.0.0', 'en');
  assert b ->> 'staff_role' = 'admin';
  assert (b -> 'config' -> 'coop.bonus_xp')::int = 20, 'new config value';
  assert b -> 'announcements' -> 0 ->> 'title' = 'Double XP', 'announcement in english';
  assert b -> 'announcements' -> 0 ->> 'body' = 'Nur dieses Wochenende.', 'falls back to german';
  assert (public.get_app_bootstrap('android', '1.0.0', 'de') -> 'translations' ->> 'today.allDone')
         like 'Stark!%', 'text override';
  assert (b -> 'flags' ->> 'leaderboard')::boolean = false, '0 % rollout is off';

  perform public.admin_upsert_flag('leaderboard', true, 100, null, null, null, null);
  assert (public.get_app_bootstrap('android', '1.0.0', 'en') -> 'flags' ->> 'leaderboard')::boolean;

  -- Platform-limited flag
  perform public.admin_upsert_flag('share_cards', true, 100, null, array['ios'], null, null);
  assert (public.get_app_bootstrap('ios', '1.0.0', 'en') -> 'flags' ->> 'share_cards')::boolean;
  assert not (public.get_app_bootstrap('android', '1.0.0', 'en') -> 'flags' ->> 'share_cards')::boolean;
  perform public.admin_upsert_flag('share_cards', true, 100, null, null, null, null);

  -- Maintenance: blocks users, not admins
  perform public.admin_set_config('app.maintenance', '{"enabled": true, "message": {"de": "Pause"}}');
  assert not (public.get_app_bootstrap('ios', '1.0.0', 'de') -> 'maintenance' ->> 'enabled')::boolean,
    'admins are let through';
  assert (select count(*) from public.admin_audit_log) >= 6, 'changes are logged';
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false);
do $$
declare b jsonb;
begin
  b := public.get_app_bootstrap('ios', '1.0.0', 'de');
  assert (b -> 'maintenance' ->> 'enabled')::boolean, 'users see maintenance';
  assert b -> 'maintenance' ->> 'message' = 'Pause';
  assert jsonb_array_length(b -> 'announcements') = 1, 'carol (vienna) sees the banner';
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
select public.admin_set_config('app.maintenance', '{"enabled": false}');

-- ---------- Invite: dave joins with carol's code ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d1', false);
do $$
declare
  code text;
  r jsonb;
begin
  perform public.set_birthdate(date '2001-03-03');
  perform public.complete_onboarding('dave', 'Dave', 2::smallint, 'vienna', 'de', true);
  code := (select invite_code from public.profiles where id = auth.uid());
  begin
    perform public.redeem_invite(code);
    assert false, 'own code';
  exception when others then assert sqlerrm = 'INVALID_INVITE_CODE', sqlerrm;
  end;
  begin
    perform public.redeem_invite('nope123');
    assert false, 'unknown code';
  exception when others then assert sqlerrm = 'INVALID_INVITE_CODE', sqlerrm;
  end;
  -- A username only asks, the secret code makes friends at once.
  r := public.redeem_invite('@Carol');
  assert r ->> 'display_name' = 'Carol' and r ->> 'status' = 'request_sent', r::text;
  assert (select status from public.get_friends() where username = 'carol') = 'request_sent';
  perform public.remove_friend((select user_id from public.get_friends() where username = 'carol'));
end $$;
reset role;
select set_config('t.carol', (select invite_code from public.profiles where username = 'carol'), false);
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d1', false);
do $$
declare r jsonb;
begin
  r := public.redeem_invite(current_setting('t.carol'));
  assert r ->> 'display_name' = 'Carol' and r ->> 'status' = 'friends';
  assert (r ->> 'reward_xp')::int = 50;
  begin
    perform public.redeem_invite(current_setting('t.carol'));
    assert false, 'only once';
  exception when others then assert sqlerrm = 'INVITE_ALREADY_USED', sqlerrm;
  end;
  assert (select status from public.get_friends() where username = 'carol') = 'friends',
    'invite makes you friends';
  assert not (public.get_invite_info() ->> 'can_redeem')::boolean;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false);
do $$ begin
  assert (select n.type from public.notifications n order by created_at desc limit 1) = 'referral_joined';
  assert (public.get_invite_info() ->> 'invited')::int = 1;
  assert (public.get_invite_info() ->> 'rewarded')::int = 0, 'reward only after the first quest';
end $$;

-- ---------- Dave's first quest: invite reward + badge + tag carol ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d1', false);
do $$
declare r jsonb;
begin
  begin
    perform public.complete_quest((public.get_today('de') -> 'easy' ->> 'id')::uuid,
      '00000000-0000-0000-0000-0000000000d1/b1.jpg', '00000000-0000-0000-0000-0000000000d1/f1.jpg',
      null, null, null, null, array['00000000-0000-0000-0000-0000000000e1']::uuid[]);
    assert false, 'can only tag friends';
  exception when others then assert sqlerrm = 'NOT_FRIENDS', sqlerrm;
  end;

  r := public.complete_quest((public.get_today('de') -> 'easy' ->> 'id')::uuid,
      '00000000-0000-0000-0000-0000000000d1/b1.jpg', '00000000-0000-0000-0000-0000000000d1/f1.jpg',
      null, null, null, null, array['00000000-0000-0000-0000-0000000000c1']::uuid[], 'en');
  assert (r ->> 'xp_awarded')::int = 10;
  assert (r ->> 'referral_xp')::int = 50, 'invitee bonus';
  assert (r ->> 'coop_xp')::int = 0, 'carol has not tagged dave yet';
  assert jsonb_array_length(r -> 'achievements') = 1, 'first badge: ' || (r -> 'achievements')::text;
  assert r -> 'achievements' -> 0 ->> 'title' = 'First step', 'badge in english';
  assert (r ->> 'xp_total')::int = 10 + 50 + 10, 'quest + invite + badge: ' || (r ->> 'xp_total');
  assert (r ->> 'bonus_xp')::int = 60;
  assert r ->> 'quest_title' is not null;
  assert r ->> 'invite_code' is not null;
end $$;

-- ---------- Carol: reward arrived, tags dave back -> co-op bonus ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false);
do $$
declare
  r jsonb;
  types text[];
begin
  types := array(select type from public.notifications order by created_at);
  assert 'referral_reward' = any (types), 'inviter is told: ' || types::text;
  assert 'tagged' = any (types), 'carol was tagged';
  assert (select xp_total from public.profiles where id = auth.uid()) >= 50, 'inviter xp';
  assert (select streak_freezes from public.profiles where id = auth.uid()) = 1, 'inviter freeze';
  assert exists (select 1 from public.user_achievements where achievement_id = 'invites_1'),
    'inviter badge';

  r := public.complete_quest((public.get_today('de') -> 'easy' ->> 'id')::uuid,
      '00000000-0000-0000-0000-0000000000c1/b1.jpg', '00000000-0000-0000-0000-0000000000c1/f1.jpg',
      null, null, null, null, array['00000000-0000-0000-0000-0000000000d1']::uuid[]);
  assert (r ->> 'coop_xp')::int = 20, 'co-op bonus from config: ' || (r ->> 'coop_xp');
  assert r -> 'coop_partners' -> 0 ->> 'display_name' = 'Dave';
  assert (select count(*) from public.coop_bonuses) = 1;
  -- Feed shows the tag
  assert (select tagged_users -> 0 ->> 'display_name' from public.get_feed('de')
          where is_own) = 'Dave', 'tag in feed';
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d1', false);
do $$ begin
  assert exists (select 1 from public.notifications where type = 'coop_bonus'), 'dave hears about the bonus';
  assert exists (select 1 from public.xp_events where source = 'coop' and amount = 20);
  assert exists (select 1 from public.user_achievements where achievement_id = 'coop_1'), 'dave co-op badge';
end $$;

-- ---------- Streak freezes and milestones (erin) ----------
reset role;
update public.profiles
set current_streak = 6, longest_streak = 6, last_completed_on = (now() at time zone 'Europe/Vienna')::date - 3,
    streak_freezes = 2
where id = '00000000-0000-0000-0000-0000000000e1';
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', false);
do $$
declare r jsonb;
begin
  assert (public.get_my_progress() ->> 'current_streak')::int = 6, 'two freezes keep the streak alive';
  assert (public.get_my_progress() -> 'next_milestone' ->> 'days')::int = 7;
  r := public.complete_quest((public.get_today('de') -> 'easy' ->> 'id')::uuid,
      '00000000-0000-0000-0000-0000000000e1/b1.jpg', '00000000-0000-0000-0000-0000000000e1/f1.jpg');
  assert (r ->> 'freeze_used')::int = 2, 'both freezes used';
  assert (r ->> 'streak')::int = 7, 'streak continues';
  assert (r -> 'milestone' ->> 'days')::int = 7, 'milestone reached';
  assert (r -> 'milestone' ->> 'xp')::int = 25;
  assert (r ->> 'streak_freezes')::int = 1, 'milestone gives a new freeze';
end $$;

-- The two days the freezes covered are remembered and shown in the week line.
do $$
declare w jsonb; d date := (now() at time zone 'Europe/Vienna')::date;
begin
  assert (select count(*) from public.streak_frozen_days
          where user_id = '00000000-0000-0000-0000-0000000000e1') = 2, 'two frozen days recorded';
  assert exists (select 1 from public.streak_frozen_days
                 where user_id = '00000000-0000-0000-0000-0000000000e1' and day = d - 1), 'yesterday frozen';
  assert not exists (select 1 from public.streak_frozen_days
                     where user_id = '00000000-0000-0000-0000-0000000000e1' and day = d), 'today is not frozen';
  w := public.get_my_progress() -> 'week';
  assert jsonb_array_length(w) = 7;
  assert (public.get_my_progress() ->> 'today')::date = d, 'progress carries the Vienna day';
  assert (select (x ->> 'joined')::boolean from jsonb_array_elements(w) as x where (x ->> 'date')::date = d), 'today is after joining';
  assert (select bool_and(w_day ? 'frozen' and w_day ? 'joined') from jsonb_array_elements(w) as w_day),
    'week days carry frozen and joined';
  assert (select count(*) from jsonb_array_elements(w) as w_day where (w_day ->> 'done')::boolean and (w_day ->> 'frozen')::boolean) = 0,
    'a day is never done and frozen at the same time';
end $$;

-- ---------- Reroll, quest of the day, XP boost (frank) ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
do $$
declare
  t1 jsonb;
  t2 jsonb;
  tram uuid := (select (q ->> 'id')::uuid from jsonb_array_elements(public.admin_list_quests('de')) q
                where q ->> 'slug' = 'explore-tram-end');
  r jsonb;
begin
  t1 := public.get_today('de');
  -- frank is an admin: test mode swaps without limit (the limit for others: 12_admin_test_mode)
  assert (t1 ->> 'rerolls_left')::int = 999;
  t2 := public.reroll_quest('de');
  assert t2 -> 'main' ->> 'id' <> t1 -> 'main' ->> 'id', 'new main quest';
  perform public.reroll_quest('de');

  -- Quest of the day for Vienna, also for people who already have today's quest
  perform public.admin_schedule_quest((now() at time zone 'Europe/Vienna')::date, 'main', tram,
                                      'vienna', 'Tram day', true);
  t1 := public.get_today('de');
  assert (t1 -> 'main' ->> 'id')::uuid = tram, 'scheduled quest applied';
  assert (t1 -> 'main' ->> 'featured')::boolean, 'marked as featured';

  -- Double XP
  perform public.admin_upsert_boost(jsonb_build_object(
    'name', jsonb_build_object('de', 'Doppelte XP'), 'multiplier', 2,
    'starts_at', now() - interval '1 hour', 'ends_at', now() + interval '1 day'));
  t1 := public.get_today('de');
  assert (t1 -> 'boost' ->> 'multiplier')::numeric = 2, 'boost shown';
  assert (t1 -> 'main' ->> 'boosted_xp')::int = 50;

  r := public.complete_quest(tram, '00000000-0000-0000-0000-0000000000f1/b1.jpg',
                             '00000000-0000-0000-0000-0000000000f1/f1.jpg');
  assert (r ->> 'xp_awarded')::int = 50, 'boost doubles the xp: ' || (r ->> 'xp_awarded');
  assert (r ->> 'base_xp')::int = 25;
end $$;

-- ---------- Nudges, suggestions, profiles, leaderboard ----------
-- erin <-> dave become friends; carol then sees erin as suggestion.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', false);
select public.send_friend_request('00000000-0000-0000-0000-0000000000d1');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d1', false);
select public.respond_friend_request((select friendship_id from public.get_friends() where username = 'erin'), true);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false);
do $$
declare p jsonb;
begin
  assert (select username from public.get_friend_suggestions()) = 'erin', 'friend of a friend';
  assert (select mutual_count from public.get_friend_suggestions()) = 1;

  p := public.get_profile('00000000-0000-0000-0000-0000000000d1', 'de');
  assert p ->> 'relationship' = 'friends';
  assert (p ->> 'level') is not null, 'friends see stats';
  assert jsonb_array_length(p -> 'recent') = 1;
  assert jsonb_array_length(p -> 'achievements') >= 1;

  p := public.get_profile('00000000-0000-0000-0000-0000000000e1', 'de');
  assert p ->> 'relationship' is null;
  assert not (p ? 'level'), 'strangers see only the name';
  assert (p ->> 'mutual_friends')::int = 1;

  assert (select count(*) from public.get_leaderboard('week')) = 2, 'me + dave';
  assert (select rank from public.get_leaderboard('week') where is_me) is not null;
  assert (select count(*) from public.get_leaderboard('all')) = 2;
end $$;

-- frank and erin are friends; erin completed today, so frank can't nudge her.
-- dave nudges frank after they become friends.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d1', false);
select public.send_friend_request('00000000-0000-0000-0000-0000000000f1');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
select public.respond_friend_request((select friendship_id from public.get_friends() where username = 'dave'), true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', false);
select public.send_friend_request('00000000-0000-0000-0000-0000000000c1');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false);
select public.respond_friend_request((select friendship_id from public.get_friends() where username = 'erin'), true);

-- A user who has not done a quest today: reset frank's completion.
reset role;
delete from public.quest_completions where user_id = '00000000-0000-0000-0000-0000000000f1';
update public.profiles set last_completed_on = null where id = '00000000-0000-0000-0000-0000000000f1';
set role authenticated;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d1', false);
do $$ begin
  begin
    perform public.nudge_friend('00000000-0000-0000-0000-0000000000c1');
    assert false, 'carol already did her quest';
  exception when others then assert sqlerrm = 'ALREADY_COMPLETED', sqlerrm;
  end;
  perform public.nudge_friend('00000000-0000-0000-0000-0000000000f1');
  assert (select nudged_today from public.get_friends() where username = 'frank');
  begin
    perform public.nudge_friend('00000000-0000-0000-0000-0000000000f1');
    assert false, 'only once a day';
  exception when others then assert sqlerrm = 'ALREADY_NUDGED', sqlerrm;
  end;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
do $$
declare n jsonb;
begin
  n := public.get_notifications('de');
  assert n -> 0 ->> 'type' = 'nudge', 'frank got nudged: ' || (n -> 0 ->> 'type');
  assert n -> 0 -> 'actor' ->> 'display_name' = 'Dave';
  assert (public.get_my_progress() ->> 'unread_notifications')::int >= 1;
  perform public.mark_notifications_read();
  assert (public.get_my_progress() ->> 'unread_notifications')::int = 0;
end $$;

-- ---------- Community challenge ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
select public.admin_upsert_challenge(jsonb_build_object(
  'title', jsonb_build_object('de', 'Wien: 3 Quests heute', 'en', 'Vienna: 3 quests today'),
  'city_id', 'vienna', 'target', 3, 'reward_xp', 30,
  'starts_at', now() - interval '1 day', 'ends_at', now() + interval '1 day'));

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false);
do $$
declare
  c jsonb;
  xp_before int := (select xp_total from public.profiles where id = auth.uid());
begin
  c := public.get_challenges('en') -> 0;
  assert c ->> 'title' = 'Vienna: 3 quests today';
  assert (c ->> 'progress')::int >= 3, 'progress ' || (c ->> 'progress');
  assert (c ->> 'my_count')::int = 1;
  assert public.claim_challenge_reward((c ->> 'id')::uuid) = 30;
  assert (select xp_total from public.profiles where id = auth.uid()) = xp_before + 30;
  begin
    perform public.claim_challenge_reward((c ->> 'id')::uuid);
    assert false, 'only once';
  exception when others then assert sqlerrm = 'ALREADY_CLAIMED', sqlerrm;
  end;
end $$;

-- ---------- Moderation, roles, bans ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d1', false);
select public.report_content('completion',
  (select completion_id from public.get_feed('de') where username = 'carol'), 'spam');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
do $$
declare
  r jsonb;
  d jsonb;
begin
  d := public.admin_get_dashboard();
  -- (01_flow_test left one report about a post whose author deleted the account)
  assert (d ->> 'open_reports')::int = 2, 'dashboard counts the reports';
  assert (d ->> 'users_total')::int >= 5;
  assert jsonb_array_length(d -> 'daily') = 14;

  r := (select x from jsonb_array_elements(public.admin_list_reports('open')) x
        where x -> 'preview' ->> 'username' = 'carol');
  assert r is not null, 'report about carol listed';
  assert r -> 'preview' ->> 'moderation_status' = 'under_review';
  assert (select count(*) from jsonb_array_elements(public.admin_list_reports('open')) x
          where x -> 'preview' = 'null'::jsonb or x -> 'preview' is null) = 1,
    'report about deleted content has no preview';

  perform public.admin_resolve_reports('completion', (r ->> 'target_id')::uuid, 'dismiss');
  assert jsonb_array_length(public.admin_list_reports('open')) = 1;

  -- dave becomes moderator
  perform public.admin_set_role('00000000-0000-0000-0000-0000000000d1', 'moderator');
  perform public.admin_adjust_xp('00000000-0000-0000-0000-0000000000e1', 100, 'event prize');
  assert public.admin_grant_freezes('00000000-0000-0000-0000-0000000000e1', 10) = 3, 'capped at max';
  assert (public.admin_get_user('00000000-0000-0000-0000-0000000000e1') -> 'xp_log' -> 0 ->> 'source') = 'admin';
  assert jsonb_array_length(public.admin_search_users('er')) >= 1;

  perform public.admin_ban_user('00000000-0000-0000-0000-0000000000e1', 1, 'test', false);
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false);
do $$ begin
  assert exists (select 1 from public.get_feed('de') where is_own), 'dismissed post is back';
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d1', false);
do $$ begin
  assert jsonb_array_length(public.admin_list_reports('dismissed')) = 1, 'moderator sees reports';
  begin
    perform public.admin_set_config('coop.bonus_xp', '1');
    assert false, 'moderator can not change config';
  exception when others then assert sqlerrm = 'FORBIDDEN', sqlerrm;
  end;
  begin
    perform public.admin_ban_user('00000000-0000-0000-0000-0000000000f1', null, 'revenge', false);
    assert false, 'moderator can not ban admins';
  exception when others then assert sqlerrm = 'FORBIDDEN', sqlerrm;
  end;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', false);
do $$ begin
  assert (public.get_app_bootstrap('ios', '1.0.0', 'de') ->> 'banned')::boolean;
  begin
    perform public.get_today('de');
    assert false, 'banned';
  exception when others then assert sqlerrm = 'BANNED', sqlerrm;
  end;
  begin
    insert into public.comments (completion_id, user_id, body)
    values ((select id from public.quest_completions where user_id = auth.uid() limit 1), auth.uid(), 'hi');
    assert false, 'banned users can not comment';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
select public.admin_unban_user('00000000-0000-0000-0000-0000000000e1');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', false);
select public.get_today('de') is not null as unbanned;

-- ---------- Quests, badges, broadcast ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
do $$
declare
  qid uuid;
  n int;
begin
  qid := public.admin_upsert_quest(jsonb_build_object(
    'slug', 'vie-christmas-market', 'tier', 'explore', 'city_id', 'vienna',
    'latitude', 48.2108, 'longitude', 16.3608, 'radius_m', 200,
    'starts_on', '2026-11-20', 'ends_on', '2026-12-24', 'weight', 30,
    'translations', jsonb_build_object(
      'de', jsonb_build_object('title', 'Punsch am Rathausplatz', 'description', 'Trink einen Punsch.'),
      'en', jsonb_build_object('title', 'Punch at Rathausplatz', 'description', 'Have a punch.'))));
  assert (select count(*) from jsonb_array_elements(public.admin_list_quests('en')) q
          where q ->> 'title' = 'Punch at Rathausplatz') = 1;
  -- Same slug updates the quest instead of creating a second one
  assert public.admin_upsert_quest(jsonb_build_object(
    'slug', 'vie-christmas-market', 'tier', 'explore', 'xp', 30,
    'translations', jsonb_build_object('de', jsonb_build_object('title', 'Punsch!')))) = qid;
  assert (select (q ->> 'xp')::int from jsonb_array_elements(public.admin_list_quests('de')) q
          where (q ->> 'id')::uuid = qid) = 30;
  perform public.admin_set_quest_active(qid, false);
  assert not (select (q ->> 'active')::boolean from jsonb_array_elements(public.admin_list_quests('de')) q
              where (q ->> 'id')::uuid = qid);

  perform public.admin_upsert_achievement(jsonb_build_object(
    'id', 'xp_1000', 'icon', 'sparkles', 'kind', 'xp', 'threshold', 1000, 'reward_xp', 0,
    'title', jsonb_build_object('de', '1000 XP', 'en', '1000 XP')));
  assert jsonb_array_length(public.get_achievements('de')) = 21;

  perform public.admin_update_tier('easy', 12, '{"courage": 1}', true);
  assert (select (q ->> 'xp')::int from jsonb_array_elements(public.admin_list_quests('de')) q
          where q ->> 'slug' = 'easy-new-street') = 12;

  n := public.admin_send_broadcast('{"de": "Neue Quests!", "en": "New quests!"}', '{"de": "Schau rein."}',
                                   'vienna', 'tagesquest://');
  assert n >= 4, 'broadcast recipients ' || n;
  assert (public.get_notifications('en') -> 0 -> 'data' ->> 'title') = 'New quests!';
end $$;

-- ---------- Push queue: only the Edge Function (service role) may take it ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false);
do $$ begin
  begin
    perform public.register_push_token('not-a-token', 'ios');
    assert false, 'invalid token';
  exception when others then assert sqlerrm = 'INVALID_TOKEN', sqlerrm;
  end;
  perform public.register_push_token('ExponentPushToken[carol-phone]', 'ios', 'de');
  perform public.set_notification_prefs('{"news": false, "evil": true}');
  assert not (public.get_notification_prefs() ->> 'news')::boolean;
  assert not (public.get_notification_prefs() ? 'evil'), 'unknown keys are ignored';
  begin
    perform public.claim_push_batch(10);
    assert false, 'users can not read the push queue';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
select set_config('request.jwt.claim.sub', '', false);
set role service_role;
do $$
declare
  n int;
  broadcast_pushes int;
begin
  select count(*), count(*) filter (where type = 'broadcast') into n, broadcast_pushes
  from public.claim_push_batch(500);
  assert n >= 1, 'carol has pushes';
  assert broadcast_pushes = 0, 'carol switched off news';
  assert (select count(*) from public.claim_push_batch(500)) = 0, 'each push is taken only once';
end $$;
reset role;

-- Deleting an account removes the new data too
delete from auth.users where id = '00000000-0000-0000-0000-0000000000d1';
do $$ begin
  assert (select count(*) from public.referrals where invitee_id = '00000000-0000-0000-0000-0000000000d1') = 0;
  assert (select count(*) from public.admins where user_id = '00000000-0000-0000-0000-0000000000d1') = 0;
  assert (select count(*) from public.coop_bonuses) = 0;
end $$;

select 'GROWTH + ADMIN TESTS PASSED' as result;
