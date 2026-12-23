import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import {
  fetchFriendSuggestions,
  fetchInviteInfo,
  fetchNotifications,
  fetchProfile,
  NOTIFICATIONS_PAGE,
} from '@/api/growth';
import { fetchMyProfile } from '@/api/profile';
import { fetchMyMap, fetchProgress } from '@/api/quests';
import {
  fetchBlockedUsers,
  fetchComments,
  fetchFeed,
  fetchFriends,
  searchUsers,
} from '@/api/social';
import { getSignedUrl, type Bucket } from '@/api/storage';
import { AppError, getErrorCode } from '@/lib/errors';
import { keep, kept } from '@/lib/lastDay';
import { queryKeys } from '@/lib/queryClient';
import { allowRenewal } from '@/lib/supabase';
import { useFlag } from '@/store/remote';
import { useUserId } from '@/store/session';

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new AppError('NETWORK')), ms); });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

// One hook per kind of server data. Screens only use these hooks.

export function useMyProfile() {
  const userId = useUserId();
  return useQuery({
    queryKey: queryKeys.myProfile,
    queryFn: () => {
      allowRenewal();
      return withTimeout(fetchMyProfile(userId!), 8000).then(
        (profile) => { void keep('profile', userId!, profile); return profile; },
        // No internet: the profile from last time, so quests still work.
        async (e) => {
          const known = getErrorCode(e) === 'NETWORK' ? await kept<Awaited<ReturnType<typeof fetchMyProfile>>>('profile', userId!) : null;
          if (known) return known;
          throw e;
        });
    },
    enabled: !!userId,
    // The whole app waits for this one. Offline it says so instead of trying on and on.
    retry: (failures, error) => failures < 1 && getErrorCode(error) !== 'NETWORK',
  });
}

export function useLanguage() {
  const { i18n } = useTranslation();
  return i18n.language;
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

