-- Growth numbers and the feature freeze.
\set ON_ERROR_STOP 1

reset role;

-- The freeze migration switched the non-core features off and left the core on.
do $$ begin
  assert not exists (select 1 from public.feature_flags
    where key in ('stories','selfie_replies','emoji_reactions','quest_ideas','daily_puzzle','xp_shop','dach_cities')
      and enabled), 'new features start off';
  assert (select count(*) from public.feature_flags
    where key in ('stories','selfie_replies','emoji_reactions','quest_ideas','daily_puzzle','xp_shop','dach_cities')) = 7,
    'all seven switches exist';
  assert private.share_pct(1, 4) is null, 'a group of four is too small';
  assert private.share_pct(2, 8) = 25.0;
  assert private.share_pct(0, 5) = 0.0;
end $$;

-- Only staff may read the numbers.
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false);
do $$ begin
  begin
    perform public.admin_get_growth();
    assert false, 'carol is no admin';
  exception when others then assert sqlerrm = 'FORBIDDEN', sqlerrm;
  end;
end $$;

set role anon;
do $$ begin
  begin
    perform public.admin_get_growth();
    assert false, 'anon must not read growth numbers';
  exception when insufficient_privilege then null;
  end;
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
do $$
declare g jsonb;
begin
  g := public.admin_get_growth();
  assert g ? 'activation' and g ? 'retention' and g ? 'by_city', 'shape';
  assert (g ->> 'active_7d')::int >= 0;
  -- The test database only has a handful of fresh users, so every ratio
  -- must stay hidden instead of showing a percentage of three people.
  assert g -> 'activation' -> 'pct' = 'null'::jsonb, 'small cohort is hidden';
  assert g -> 'retention' -> 'd1' -> 'pct' = 'null'::jsonb;
  assert g -> 'retention' -> 'd30' -> 'pct' = 'null'::jsonb;
  assert g -> 'quests_per_active' = 'null'::jsonb or (g ->> 'quests_per_active')::numeric >= 0;
  assert g -> 'reports_per_100_posts' = 'null'::jsonb, 'few posts, no rate';
end $$;
reset role;
