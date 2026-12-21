-- A single small compressed thumbnail per sender and post, removed along with either.
create table public.selfie_replies (
  completion_id uuid not null references public.quest_completions(id) on delete cascade,
  sender uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  jpeg text not null check (length(jpeg) between 8 and 65536 and left(jpeg,4)='/9j/' and jpeg ~ '^[A-Za-z0-9+/]+=*$'),
  created_at timestamptz not null default now(),
  primary key (completion_id,sender)
);
alter table public.selfie_replies enable row level security;
revoke all on public.selfie_replies from public,anon,authenticated;
grant select,delete,insert(completion_id,jpeg) on public.selfie_replies to authenticated;
create policy send_selfie on public.selfie_replies for insert to authenticated
 with check (sender=auth.uid() and private.can_view_completion(completion_id) and exists (
   select from public.quest_completions c where c.id=completion_id and c.user_id<>auth.uid()
    and not private.is_blocked(c.user_id,auth.uid())));
create policy private_selfie on public.selfie_replies for select to authenticated
 using (sender=auth.uid() or exists (
   select from public.quest_completions c where c.id=completion_id and c.user_id=auth.uid()
    and private.are_friends(sender,auth.uid()) and not private.is_blocked(sender,auth.uid())));
create policy remove_selfie on public.selfie_replies for delete to authenticated
 using (sender=auth.uid() or exists (
   select from public.quest_completions c where c.id=completion_id and c.user_id=auth.uid()));
