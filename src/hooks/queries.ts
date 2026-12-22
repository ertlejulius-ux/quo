import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import {
  fetchAchievements,
  fetchChallenges,
  fetchFriendSuggestions,
  fetchInviteInfo,
  fetchLeaderboard,
  fetchNotificationPrefs,
  fetchNotifications,
  fetchProfile,
  NOTIFICATIONS_PAGE,
} from '@/api/growth';
import { fetchMyProfile } from '@/api/profile';
import { fetchMyMap, fetchProgress, fetchToday } from '@/api/quests';
import {
  fetchBlockedUsers,
  fetchComments,
  fetchDuels,
  fetchFeed,
  fetchFriends,
  searchUsers,
} from '@/api/social';
import { getSignedUrl, type Bucket } from '@/api/storage';
import type { LeaderboardScope } from '@/api/types';
import { queryKeys } from '@/lib/queryClient';
import { useFlag } from '@/store/remote';
import { useUserId } from '@/store/session';

// One hook per kind of server data. Screens only use these hooks.

export function useMyProfile() {
  const userId = useUserId();
  return useQuery({
    queryKey: queryKeys.myProfile,
    queryFn: () => fetchMyProfile(userId!),
    enabled: !!userId,
  });
}

export function useLanguage() {
  const { i18n } = useTranslation();
  return i18n.language;
}

export function useToday(enabled = true) {
  const lang = useLanguage();
  return useQuery({ queryKey: queryKeys.today(lang), queryFn: () => fetchToday(lang), enabled });
}

export function useProgress() {
  return useQuery({ queryKey: queryKeys.progress, queryFn: fetchProgress });
}

export function useMyMap() {
  return useQuery({ queryKey: queryKeys.map, queryFn: fetchMyMap });
}

export function useFriends() {
  return useQuery({ queryKey: queryKeys.friends, queryFn: fetchFriends });
}

export function useBlockedUsers() {
  return useQuery({ queryKey: queryKeys.blocked, queryFn: fetchBlockedUsers });
}

export function useUserSearch(query: string) {
  const trimmed = query.trim().toLowerCase();
  return useQuery({
    queryKey: queryKeys.search(trimmed),
    queryFn: () => searchUsers(trimmed),
    enabled: trimmed.length >= 2,
  });
}

export function useFeed() {
  const lang = useLanguage();
  return useInfiniteQuery({
    queryKey: queryKeys.feed(lang),
    queryFn: ({ pageParam }) => fetchFeed(lang, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.length < 20 ? undefined : lastPage[lastPage.length - 1].created_at,
  });
}

export function useComments(completionId: string) {
  return useQuery({
    queryKey: queryKeys.comments(completionId),
    queryFn: () => fetchComments(completionId),
  });
}

export function useDuels() {
  const enabled = useFlag('duels');
  return useQuery({ queryKey: queryKeys.duels, queryFn: fetchDuels, enabled });
}

// Temporary image link for private photos. Cached for 50 minutes (links live 60).
// A friend's photo passes the time its post closes, so its link never outlives the post.
export function useSignedUrl(bucket: Bucket, path: string | null | undefined, closesAt?: number) {
  return useQuery({
    queryKey: queryKeys.signedUrl(bucket, path ?? ''),
    queryFn: () => {
      const left = closesAt === undefined ? Infinity : Math.floor((closesAt - Date.now()) / 1000);
      return getSignedUrl(bucket, path!, Math.max(1, Math.min(60 * 60, left)));
    },
    enabled: !!path,
    staleTime: 50 * 60 * 1000,
    gcTime: 50 * 60 * 1000,
  });
}

// ---------- Growth ----------

export function useInviteInfo() {
  const enabled = useFlag('invites');
  return useQuery({ queryKey: queryKeys.invite, queryFn: fetchInviteInfo, enabled });
}

export function useFriendSuggestions() {
  const enabled = useFlag('friend_suggestions');
  return useQuery({ queryKey: queryKeys.suggestions, queryFn: fetchFriendSuggestions, enabled });
}

export function useProfile(userId: string) {
  const lang = useLanguage();
  return useQuery({
    queryKey: queryKeys.profile(userId, lang),
    queryFn: () => fetchProfile(userId, lang),
  });
}

export function useLeaderboard(scope: LeaderboardScope) {
  const enabled = useFlag('leaderboard');
  return useQuery({
    queryKey: queryKeys.leaderboard(scope),
    queryFn: () => fetchLeaderboard(scope),
    enabled,
  });
}

export function useAchievements(userId?: string) {
  const lang = useLanguage();
  const enabled = useFlag('achievements');
  return useQuery({
    queryKey: queryKeys.achievements(lang, userId ?? 'me'),
    queryFn: () => fetchAchievements(lang, userId),
    enabled,
  });
}

export function useChallenges() {
  const lang = useLanguage();
  const enabled = useFlag('community_challenges');
  return useQuery({
    queryKey: queryKeys.challenges(lang),
    queryFn: () => fetchChallenges(lang),
    enabled,
  });
}

export function useNotifications() {
  const lang = useLanguage();
  return useInfiniteQuery({
    queryKey: queryKeys.notifications(lang),
    queryFn: ({ pageParam }) => fetchNotifications(lang, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.length < NOTIFICATIONS_PAGE ? undefined : lastPage[lastPage.length - 1].created_at,
  });
}

export function useNotificationPrefs() {
  return useQuery({ queryKey: queryKeys.notificationPrefs, queryFn: fetchNotificationPrefs });
}
