import { supabase } from '@/lib/supabase';

import type {
  BlockedUser,
  Comment,
  Duel,
  FeedItem,
  Friend,
  FriendshipStatus,
  ReportReason,
  ReportTarget,
  UserSearchResult,
} from './types';

// ---------- Friends ----------

export async function fetchFriends(): Promise<Friend[]> {
  const { data, error } = await supabase.rpc('get_friends');
  if (error) throw error;
  return (data ?? []) as Friend[];
}

export async function searchUsers(query: string): Promise<UserSearchResult[]> {
  const { data, error } = await supabase.rpc('search_users', { p_query: query });
  if (error) throw error;
  return (data ?? []) as UserSearchResult[];
}

export async function sendFriendRequest(userId: string): Promise<FriendshipStatus> {
  const { data, error } = await supabase.rpc('send_friend_request', { p_user_id: userId });
  if (error) throw error;
  return data as FriendshipStatus;
}

export async function respondFriendRequest(requestId: string, accept: boolean) {
  const { error } = await supabase.rpc('respond_friend_request', {
    p_request_id: requestId,
    p_accept: accept,
  });
  if (error) throw error;
}

export async function removeFriend(userId: string) {
  const { error } = await supabase.rpc('remove_friend', { p_user_id: userId });
  if (error) throw error;
}

export async function blockUser(userId: string) {
  const { error } = await supabase.rpc('block_user', { p_user_id: userId });
  if (error) throw error;
}

export async function unblockUser(userId: string) {
  const { error } = await supabase.rpc('unblock_user', { p_user_id: userId });
  if (error) throw error;
}

export async function fetchBlockedUsers(): Promise<BlockedUser[]> {
  const { data, error } = await supabase.rpc('get_blocked_users');
  if (error) throw error;
  return (data ?? []) as BlockedUser[];
}

// ---------- Feed, reactions, comments ----------

export async function fetchFeed(lang: string, before?: string): Promise<FeedItem[]> {
  const { data, error } = await supabase.rpc('get_feed', {
    p_lang: lang,
    p_before: before ?? null,
    p_limit: 20,
  });
  if (error) throw error;
  return (data ?? []) as FeedItem[];
}

export async function setFlame(completionId: string, userId: string, on: boolean) {
  if (on) {
    const { error } = await supabase
      .from('reactions')
      .upsert(
        { completion_id: completionId, user_id: userId, kind: 'flame' },
        { onConflict: 'completion_id,user_id,kind', ignoreDuplicates: true },
      );
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from('reactions')
      .delete()
      .match({ completion_id: completionId, user_id: userId, kind: 'flame' });
    if (error) throw error;
  }
}

export async function fetchComments(completionId: string): Promise<Comment[]> {
  const { data, error } = await supabase.rpc('get_comments', { p_completion_id: completionId });
  if (error) throw error;
  return (data ?? []) as Comment[];
}

export async function addComment(completionId: string, userId: string, body: string) {
  const { error } = await supabase
    .from('comments')
    .insert({ completion_id: completionId, user_id: userId, body: body.trim() });
  if (error) throw error;
}

export async function deleteComment(commentId: string) {
  const { error } = await supabase.from('comments').delete().eq('id', commentId);
  if (error) throw error;
}

// ---------- Reports ----------

export async function report(targetType: ReportTarget, targetId: string, reason: ReportReason) {
  const { error } = await supabase.rpc('report_content', {
    p_target_type: targetType,
    p_target_id: targetId,
    p_reason: reason,
  });
  if (error) throw error;
}

// ---------- Duels ----------

export async function fetchDuels(): Promise<Duel[]> {
  const { data, error } = await supabase.rpc('get_duels');
  if (error) throw error;
  return (data ?? []) as Duel[];
}

export async function challengeDuel(opponentId: string) {
  const { error } = await supabase.rpc('challenge_duel', { p_opponent_id: opponentId });
  if (error) throw error;
}

export async function respondDuel(duelId: string, accept: boolean) {
  const { error } = await supabase.rpc('respond_duel', { p_duel_id: duelId, p_accept: accept });
  if (error) throw error;
}
