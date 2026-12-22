-- Posts are open to friends for 24 hours; new scope switches.
\set ON_ERROR_STOP 1
reset role;

insert into auth.users (id, email) values
  ('e0000000-0000-0000-0000-000000000001', 'f1@test.local'),
  ('e0000000-0000-0000-0000-000000000002', 'f2@test.local');
set role authenticated;
do $$
declare u uuid;
begin
  foreach u in array array['e0000000-0000-0000-0000-000000000001','e0000000-0000-0000-0000-000000000002']::uuid[] loop
    perform set_config('request.jwt.claim.sub', u::text, false);
    perform public.set_birthdate(date '2000-01-01');
    perform public.complete_onboarding('scope_' || right(u::text, 1), 'Scope ' || right(u::text, 1), 2::smallint, 'vienna', 'de', true);
  end loop;
end $$;
reset role;
insert into public.friendships (requester_id, addressee_id, status, responded_at)
values ('e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 'accepted', now());
-- Person 2: one post from an hour ago, one from 25 hours ago.
insert into public.quest_completions (id, user_id, quest_id, slot, quest_date, week_start, photo_back_path, photo_front_path, xp_awarded, created_at)
select ('e1000000-0000-0000-0000-00000000000' || n)::uuid, 'e0000000-0000-0000-0000-000000000002',
       (select id from public.quests order by id limit 1), 'main', current_date - n,
       date_trunc('week', current_date - n)::date, 'b' || n, 'f' || n, 10,
       now() - case n when 1 then interval '1 hour' else interval '25 hours' end
from generate_series(1, 2) n;

set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-0000-0000-000000000001', false);
do $$
declare
  fresh uuid := 'e1000000-0000-0000-0000-000000000001';
  old uuid := 'e1000000-0000-0000-0000-000000000002';
begin
  assert (select array_agg(completion_id) from public.get_feed('de')) = array[fresh], 'friend sees only the fresh post';
  assert private.can_view_proof('b1') and private.can_view_proof('f1'), 'fresh photos open';
  assert not private.can_view_proof('b2') and not private.can_view_proof('f2'), 'old photos closed for friends';
  assert (select count(*) from public.quest_completions where user_id = 'e0000000-0000-0000-0000-000000000002') = 1, 'table access follows';
  assert jsonb_array_length(public.get_profile('e0000000-0000-0000-0000-000000000002', 'de') -> 'recent') = 1, 'profile follows';
  assert public.get_completion(fresh, 'de') ->> 'back' = 'b1';
  assert not (public.get_completion(fresh, 'de') ->> 'is_own')::boolean;
  begin
    perform public.get_completion(old, 'de');
    assert false, 'old post must be closed';
  exception when others then assert sqlerrm = 'NOT_FOUND', sqlerrm;
  end;
  begin
    insert into public.comments (completion_id, user_id, body) values (old, 'e0000000-0000-0000-0000-000000000001', 'hi');
    assert false, 'no comments on closed posts';
  exception when insufficient_privilege then null;
  end;
  assert public.get_my_photos() = '[]'::jsonb, 'only own photos in the diary';
end $$;

select set_config('request.jwt.claim.sub', 'e0000000-0000-0000-0000-000000000002', false);
do $$
declare
  photos jsonb := public.get_my_photos();
begin
  assert jsonb_array_length(photos) = 2, 'the owner keeps everything';
  assert photos -> 0 ->> 'back' = 'b1', 'newest first';
  assert jsonb_array_length(public.get_my_photos((photos -> 0 ->> 'created_at')::timestamptz)) = 1, 'next page';
  assert public.get_completion('e1000000-0000-0000-0000-000000000002', 'de') ->> 'back' = 'b2', 'own old post opens';
  assert jsonb_array_length(public.get_profile('e0000000-0000-0000-0000-000000000002', 'de') -> 'recent') = 2;
end $$;

-- The switches also hold on the server.
reset role;
update public.feature_flags set enabled = false where key in ('duels', 'own_events');
set role authenticated;
do $$ begin
  begin
    perform public.challenge_duel('e0000000-0000-0000-0000-000000000001');
    assert false, 'duels are off';
  exception when others then assert sqlerrm = 'FEATURE_DISABLED', sqlerrm;
  end;
  begin
    perform public.submit_event('vienna', 'Lesung', now() + interval '1 day', null, null, 'music');
    assert false, 'suggestions are off';
  exception when others then assert sqlerrm = 'FEATURE_DISABLED', sqlerrm;
  end;
end $$;
reset role;
\echo FINAL SCOPE TESTS PASSED
