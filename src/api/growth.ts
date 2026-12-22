import { supabase } from '@/lib/supabase';

import type {
  Achievement,
  AppNotification,
  Challenge,
  FriendSuggestion,
  InviteInfo,
  LeaderboardEntry,
  LeaderboardScope,
  NotificationPrefs,
  PublicProfile,
  RedeemResult,
  Today,
} from './types';

// Everything that makes the app grow: invites, nudges, leaderboards, badges,
// community challenges and the notification inbox.

// ---------- Quest of the day ----------

export async function rollAlternative(lang: string): Promise<Today> {
  const { data, error } = await supabase.rpc('roll_alternative', { p_lang: lang });
  if (error) throw error;
  return data as Today;
}

// Admins only: opens today again (and this week's boss) for testing.
export async function adminResetMyDay(): Promise<void> {
  const { error } = await supabase.rpc('admin_reset_my_day');
  if (error) throw error;
}

// ---------- Invites ----------

export async function fetchInviteInfo(): Promise<InviteInfo> {
  const { data, error } = await supabase.rpc('get_invite_info');
  if (error) throw error;
  return data as InviteInfo;
}

// Accepts an invite code or a username.
export async function redeemInvite(code: string): Promise<RedeemResult> {
  const { data, error } = await supabase.rpc('redeem_invite', { p_code: code.trim() });
  if (error) throw error;
  return data as RedeemResult;
}

// ---------- Friends ----------

export async function nudgeFriend(userId: string) {
  const { error } = await supabase.rpc('nudge_friend', { p_user_id: userId });
  if (error) throw error;
}

export async function fetchFriendSuggestions(): Promise<FriendSuggestion[]> {
  const { data, error } = await supabase.rpc('get_friend_suggestions');
  if (error) throw error;
  return (data ?? []) as FriendSuggestion[];
}

export async function fetchProfile(userId: string, lang: string): Promise<PublicProfile> {
  const { data, error } = await supabase.rpc('get_profile', { p_user_id: userId, p_lang: lang });
  if (error) throw error;
  return data as PublicProfile;
}

export async function fetchLeaderboard(scope: LeaderboardScope): Promise<LeaderboardEntry[]> {
  const { data, error } = await supabase.rpc('get_leaderboard', { p_scope: scope });
  if (error) throw error;
  return (data ?? []) as LeaderboardEntry[];
}

// ---------- Badges & challenges ----------

export async function fetchAchievements(lang: string, userId?: string): Promise<Achievement[]> {
  const { data, error } = await supabase.rpc('get_achievements', {
    p_lang: lang,
    p_user_id: userId ?? null,
  });
  if (error) throw error;
  return (data ?? []) as Achievement[];
}

export async function fetchChallenges(lang: string): Promise<Challenge[]> {
  const { data, error } = await supabase.rpc('get_challenges', { p_lang: lang });
  if (error) throw error;
  return (data ?? []) as Challenge[];
}

export async function claimChallengeReward(challengeId: string): Promise<number> {
  const { data, error } = await supabase.rpc('claim_challenge_reward', {
    p_challenge_id: challengeId,
  });
  if (error) throw error;
  return data as number;
}

// ---------- Notifications ----------

export const NOTIFICATIONS_PAGE = 30;

export async function fetchNotifications(lang: string, before?: string): Promise<AppNotification[]> {
  const { data, error } = await supabase.rpc('get_notifications', {
    p_lang: lang,
    p_before: before ?? null,
    p_limit: NOTIFICATIONS_PAGE,
  });
  if (error) throw error;
  return (data ?? []) as AppNotification[];
}

// Without ids: marks everything as read.
export async function markNotificationsRead(ids?: string[]) {
  const { error } = await supabase.rpc('mark_notifications_read', { p_ids: ids ?? null });
  if (error) throw error;
}

export async function registerPushToken(token: string, platform: string, language: string) {
  const { error } = await supabase.rpc('register_push_token', {
    p_token: token,
    p_platform: platform,
    p_language: language,
  });
  if (error) throw error;
}

export async function unregisterPushToken(token: string) {
  const { error } = await supabase.rpc('unregister_push_token', { p_token: token });
  if (error) throw error;
}

export async function fetchNotificationPrefs(): Promise<NotificationPrefs> {
  const { data, error } = await supabase.rpc('get_notification_prefs');
  if (error) throw error;
  return data as NotificationPrefs;
}

export async function saveNotificationPrefs(prefs: Partial<NotificationPrefs>): Promise<NotificationPrefs> {
  const { data, error } = await supabase.rpc('set_notification_prefs', { p_prefs: prefs });
  if (error) throw error;
  return data as NotificationPrefs;
}
