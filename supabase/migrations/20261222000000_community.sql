-- Only authenticated, onboarded members can publish. No direct table writes.
create table public.quest_ideas (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references public.profiles on delete cascade,
  city_id text not null references public.cities,
  idea text not null check (length(idea) between 8 and 500),
  created_at timestamptz not null default now()
);
create index idea_author_time on public.quest_ideas(author,created_at);
create table public.friend_stories (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references public.profiles on delete cascade,
  media text unique not null, selfie text unique not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index story_author_time on public.friend_stories(author,expires_at);
alter table public.quest_ideas enable row level security;
alter table public.friend_stories enable row level security;
revoke all on public.quest_ideas,public.friend_stories from public,anon,authenticated;
grant select on public.quest_ideas,public.friend_stories to authenticated;
grant all on public.quest_ideas,public.friend_stories to service_role;
create policy review_ideas on public.quest_ideas for select to authenticated using (private.is_staff());
create function public.submit_quest_idea(p_idea text) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_user(); submitted uuid;
begin
  perform pg_advisory_xact_lock(hashtext(u::text));
  if (select count(*) from public.quest_ideas where author=u and created_at > now()-interval '1 day') >= 5 then raise exception 'LIMIT_REACHED'; end if;
  insert into public.quest_ideas(author,city_id,idea)
    select u,city_id,btrim(p_idea) from public.profiles where id=u and onboarding_completed_at is not null
    returning id into submitted;
  if submitted is null then raise exception 'ONBOARDING_REQUIRED'; end if;
  return submitted;
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('stories','stories',false,26214400,array['image/jpeg','video/mp4','video/quicktime']);
create policy stories_insert on storage.objects for insert to authenticated with check (
  bucket_id='stories' and (storage.foldername(name))[1]=auth.uid()::text and not private.is_banned(auth.uid()));
create policy stories_delete on storage.objects for delete to authenticated using (
  bucket_id='stories' and (storage.foldername(name))[1]=auth.uid()::text);
create function private.story_visible(u uuid,expiry timestamptz) returns boolean language sql stable security definer set search_path='' as $$
  select expiry>now() and not private.is_banned(u) and not private.is_banned(auth.uid())
    and (u=auth.uid() or (private.are_friends(auth.uid(),u) and not private.is_blocked(auth.uid(),u)))
$$;
revoke all on function private.story_visible from public,anon;
grant execute on function private.story_visible to authenticated;
create policy story_list on public.friend_stories for select to authenticated using(private.story_visible(author,expires_at));
create policy story_files on storage.objects for select to authenticated using (
  bucket_id='stories' and ((storage.foldername(name))[1]=auth.uid()::text or exists(
    select 1 from public.friend_stories s where name in (s.media,s.selfie) and private.story_visible(s.author,s.expires_at))));
create function public.publish_story(p_media text,p_selfie text) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid := private.require_user(); result uuid;
begin
  perform pg_advisory_xact_lock(hashtext(u::text));
  if not exists(select from public.profiles where id=u and onboarding_completed_at is not null)
    or p_media=p_selfie or p_media !~ ('^'||u||'/[a-f0-9-]+[.](jpg|mp4|mov)$')
    or p_selfie !~ ('^'||u||'/[a-f0-9-]+[.]jpg$')
    or (select count(*) from storage.objects where bucket_id='stories' and name in (p_media,p_selfie))<>2
    then raise exception 'INVALID_STORY'; end if;
  if (select count(*) from public.friend_stories where author=u and expires_at>now())>=12 then raise exception 'LIMIT_REACHED'; end if;
  insert into public.friend_stories(author,media,selfie) values(u,p_media,p_selfie) returning id into result;
  return result;
end $$;
create function public.story_feed() returns table(id uuid,author uuid,display_name text,media text,selfie text,expires_at timestamptz)
language sql stable security definer set search_path='' as $$
 select s.id,s.author,p.display_name,s.media,s.selfie,s.expires_at from public.friend_stories s join public.profiles p on p.id=s.author
 where private.story_visible(s.author,s.expires_at) order by s.created_at desc limit 200
$$;
create function public.remove_story(p_id uuid) returns void language sql security definer set search_path='' as $$
 delete from public.friend_stories where id=p_id and author=auth.uid()
$$;
revoke all on function public.publish_story,public.story_feed,public.remove_story,public.submit_quest_idea from public,anon;
grant execute on function public.publish_story,public.story_feed,public.remove_story,public.submit_quest_idea to authenticated;

create or replace function private.pick_quest(p_user uuid, p_city text, p_tiers text[], p_exclude uuid[])
returns uuid
language sql
volatile
security definer
set search_path = ''
as $$
  -- Compare completed and assigned tasks in the last six weeks. A neutral prior
  -- protects new users. Keep at least 60% weight for exploration.
  with history as materialized (
    select old.tier, old.duration_minutes <= 20 as short_task, old.latitude is null as anywhere,
           case when c.quest_id = old.id then 1.0 when c.quest_id is not null then -0.5 else -0.15 end score
    from public.daily_assignments a join public.quests old on old.id=a.main_quest_id
    left join public.quest_completions c on c.user_id=a.user_id and c.quest_date=a.quest_date and c.slot in ('main','easy')
    where a.user_id=p_user and a.quest_date between private.today()-42 and private.today()-1
  )
  select q.id
  from public.quests q
  cross join lateral (
    select coalesce(sum(score),0)/(4+count(*)) as affinity from history h
    where h.tier=q.tier and (h.short_task=(q.duration_minutes<=20) or h.anywhere=(q.latitude is null))
  ) pref
  where q.active
    and q.tier = any (p_tiers)
    and (q.city_id is null or q.city_id = p_city)
    and (q.starts_on is null or q.starts_on <= private.today())
    and (q.ends_on is null or q.ends_on >= private.today())
    and not (q.id = any (coalesce(p_exclude, '{}')))
  order by
    exists (
      select 1 from public.quest_completions c
      where c.user_id = p_user and c.quest_id = q.id
        and c.quest_date > private.today() - private.cfg_int('quests.repeat_cooldown_days', 30)
    ),
    -ln(greatest(random(), 1e-9)) / (q.weight * greatest(0.6,1+pref.affinity*1.6))
  limit 1
$$;

-- RLS hides expired stories immediately. The owner's app reclaims objects via
-- the Storage API, then acknowledges only that account's expired rows.
create function public.my_expired_story_files() returns table(id uuid, media text, selfie text)
language sql stable security definer set search_path='' as $$
 select id,media,selfie from public.friend_stories where author=auth.uid() and expires_at<=now() limit 100
$$;
create function public.forget_expired_stories(p_ids uuid[]) returns void
language sql security definer set search_path='' as $$
 delete from public.friend_stories where id=any(p_ids) and author=auth.uid() and expires_at<=now()
$$;
revoke all on function public.my_expired_story_files,public.forget_expired_stories from public,anon;
grant execute on function public.my_expired_story_files,public.forget_expired_stories to authenticated;
