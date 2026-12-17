import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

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
import { queryKeys } from '@/lib/queryClient';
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
  return useQuery({ queryKey: queryKeys.duels, queryFn: fetchDuels });
}

// Temporary image link for private photos. Cached for 50 minutes (links live 60).
export function useSignedUrl(bucket: Bucket, path: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.signedUrl(bucket, path ?? ''),
    queryFn: () => getSignedUrl(bucket, path!),
    enabled: !!path,
    staleTime: 50 * 60 * 1000,
    gcTime: 50 * 60 * 1000,
  });
}
