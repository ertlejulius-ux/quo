\set ON_ERROR_STOP 1
-- The importer can stage, but only admins can publish.
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000005',false);
do $$ begin
  begin
    perform public.stage_city_events('[]');
    assert false;
  exception when insufficient_privilege then null; end;
  begin
    perform public.admin_outings();
    assert false;
  exception when others then assert sqlerrm='FORBIDDEN',sqlerrm; end;
end $$;
reset role;
set role service_role;
do $$
declare
  data jsonb := jsonb_build_array(jsonb_build_object('external_id','ticketmaster:Test1','city_id','vienna',
    'title','Sample','place','Sample venue','source_url','https://example.com/',
    'starts_at',now()+interval '2 hours','ends_at',now()+interval '4 hours'));
begin
  assert public.stage_city_events(data)=1;
  assert public.stage_city_events(data)=1;
end $$;
reset role;
do $$
declare
  qid uuid;
  guest uuid := '10000000-0000-0000-0000-000000000005';
  admin_id uuid;
begin
  select user_id into strict admin_id from public.admins where role='admin' limit 1;
  perform set_config('request.jwt.claim.sub',admin_id::text,false);
  select quest_id into strict qid from private.outings where external_id='ticketmaster:Test1';
  assert (public.admin_outings()->qid::text->>'published')::boolean=false;
  perform public.admin_publish_outing(qid,true);
  perform set_config('request.jwt.claim.sub',guest::text,false);
  assert exists(select from jsonb_array_elements(public.get_outings()) x where x->'quest'->>'id'=qid::text and not (x->>'open')::boolean);
  begin
    perform public.complete_outing(qid,guest||'/rear.jpg',guest||'/selfie.jpg',null,null,null,null,null,'de',true,null);
    assert false;
  exception when others then assert sqlerrm='QUEST_NOT_ASSIGNED',sqlerrm; end;
  perform public.stage_city_events('[{"external_id":"ticketmaster:Test1","status":"cancelled"}]');
  assert not exists(select from jsonb_array_elements(public.get_outings()) x where x->'quest'->>'id'=qid::text);
  perform set_config('request.jwt.claim.sub',admin_id::text,false);
  qid := public.admin_save_outing('{"kind":"campus","tier":"explore","slug":"test-club","city_id":"vienna",
    "partner":"Test Club","duration_minutes":20,"active":true,"translations":{"de":{"title":"Campus Test"}}}');
  assert not (select active from public.quests where id=qid);
  assert (select published from private.outings where quest_id=qid);
  update public.feature_flags set enabled=false where key in ('together','memories','campus','weekend','city_events');
  perform set_config('request.jwt.claim.sub',guest::text,false);
  assert public.get_outings()='[]'::jsonb;
  begin
    perform public.my_participations();
    assert false;
  exception when others then assert sqlerrm='FEATURE_DISABLED',sqlerrm; end;
  begin
    perform public.get_memories(private.today());
    assert false;
  exception when others then assert sqlerrm='FEATURE_DISABLED',sqlerrm; end;
  update public.feature_flags set enabled=true where key in ('together','memories','campus','weekend','city_events');
end $$;
