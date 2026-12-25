-- People can correct their own comments. The app marks a corrected one.

alter table public.comments add column edited_at timestamptz;

create function public.edit_comment(p_id uuid, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  fresh text := btrim(coalesce(p_body, ''));
begin
  if char_length(fresh) not between 1 and 300 then raise exception 'INVALID_VALUE'; end if;
  -- A reported comment stays as it was reported.
  update public.comments c set body = fresh, edited_at = now()
  where c.id = p_id and c.user_id = uid and c.moderation_status = 'visible' and c.body <> fresh
    and private.can_view_completion(c.completion_id);
  if not found and not exists (select 1 from public.comments where id = p_id and user_id = uid and body = fresh) then
    raise exception 'NOT_FOUND';
  end if;
  -- The bell must not keep the old words.
  update public.notifications set data = data || jsonb_build_object('preview', left(fresh, 80))
  where type = 'comment' and data ->> 'comment_id' = p_id::text;
end $$;
revoke all on function public.edit_comment(uuid, text) from public, anon;
grant execute on function public.edit_comment(uuid, text) to authenticated;

drop function public.get_comments(uuid);
create function public.get_comments(p_completion_id uuid)
returns table (id uuid, user_id uuid, username text, display_name text, body text,
               created_at timestamptz, is_own boolean, edited boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select cm.id, p.id, p.username, p.display_name, cm.body, cm.created_at, cm.user_id = auth.uid(), cm.edited_at is not null
  from public.comments cm
  join public.profiles p on p.id = cm.user_id
  where cm.completion_id = p_completion_id
    and private.can_view_completion(p_completion_id)
    and (cm.moderation_status = 'visible' or cm.user_id = auth.uid())
    and not private.is_blocked(auth.uid(), cm.user_id)
  order by cm.created_at
$$;
revoke all on function public.get_comments(uuid) from public, anon;
grant execute on function public.get_comments(uuid) to authenticated;
