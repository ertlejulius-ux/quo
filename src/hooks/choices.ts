import { type QueryClient, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { Alert } from 'react-native';

import { type Choices, fetchChoices, fetchPhotoMap, fetchRules, fetchWeekReview, type Rules, saveRules, sendNearbyPosition } from '@/api/choices';
import { fetchGroup, fetchGroupFeed, fetchGroups } from '@/api/groups';
import { errorMessage, getErrorCode } from '@/lib/errors';
import { kept, keep, lastDay, rememberDay } from '@/lib/lastDay';
import { getRoughLocation } from '@/lib/location';
import { queryKeys } from '@/lib/queryClient';
import { msToMidnight, withOwn, withVisits } from '@/lib/visit';
import { badWeatherIn } from '@/lib/weather';
import { capWaiting, useOutbox } from '@/store/outbox';
import { useUserId } from '@/store/session';
import { useSettingsStore } from '@/store/settings';

import { useLanguage, useMyProfile } from './queries';

const NEARBY_EVERY = 15 * 60_000;
let nearbySentAt = 0;

// Only for people who switched on "friends nearby": the server keeps about one kilometre
// for three hours and only ever answers whether a friend is close.
async function shareNearby(client: QueryClient) {
  if (Date.now() - nearbySentAt < NEARBY_EVERY) return;
  try {
    const rules = await client.fetchQuery({ queryKey: queryKeys.rules, queryFn: fetchRules, staleTime: 10 * 60_000 });
    if (!rules.nearby) return;
    const position = await getRoughLocation();
    if (!position) return;
    await sendNearbyPosition(position.latitude, position.longitude);
    nearbySentAt = Date.now();
  } catch {
    // No friend card today then. Everything else still works.
  }
}

const within = <T,>(work: Promise<T>, ms: number) =>
  Promise.race([work, new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), ms))]);

export function useChoices() {
  const lang = useLanguage();
  const client = useQueryClient();
  const user = useUserId();
  const city = useMyProfile().data?.city_id;
  // Quests whose photos are still on the way count already.
  const waiting = useOutbox((s) => s.waiting);
  const own = useSettingsStore((s) => (user ? s.ownQuest[user] : undefined));
  const select = useCallback((data: Choices) => withOwn(withVisits(data, waiting.filter((w) => w.userId === user && !w.failed)), own), [waiting, user, own]);
  return useQuery({
    queryKey: queryKeys.choices(lang),
    enabled: !!city,
    select,
    // Open over midnight: the new day loads by itself.
    refetchInterval: () => msToMidnight() + 2000,
    queryFn: async () => {
      // Weather and position may take a moment. The quests do not wait longer than that.
      const [bad] = await Promise.all([badWeatherIn(city), within(shareNearby(client), 3000)]);
      try {
        const data = await fetchChoices(lang, bad);
        void rememberDay(user, lang, data);
        return data;
      } catch (e) {
        // Opened underground: today's list from before is better than an error page.
        const known = getErrorCode(e) === 'NETWORK' ? await lastDay(user, lang) : null;
        if (known) return known;
        throw e;
      }
    },
  });
}

export function useSetChoices() {
  const lang = useLanguage();
  const client = useQueryClient();
  return (next: Choices) => client.setQueryData(queryKeys.choices(lang), next);
}

export function useRules() {
  return useQuery({ queryKey: queryKeys.rules, queryFn: fetchRules, staleTime: 5 * 60_000 });
}

// Shows the new value at once and takes it back when saving fails. Minutes wait for the
// server: more of them only count from tomorrow.
export function useSaveRules() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveRules,
    onMutate: async (changes: Partial<Rules>) => {
      await client.cancelQueries({ queryKey: queryKeys.rules });
      const before = client.getQueryData<Rules>(queryKeys.rules);
      if (before) client.setQueryData(queryKeys.rules, { ...before, ...changes, minutes: before.minutes });
      return { before };
    },
    onSuccess: (rules, changes) => {
      if (client.isMutating() <= 1) client.setQueryData(queryKeys.rules, rules);
      // Quests whose photos are still on the way earn no more than the rules allow now.
      if (changes.minutes !== undefined) capWaiting(rules.minutes);
    },
    onError: (error, _changes, context) => {
      if (context?.before) client.setQueryData(queryKeys.rules, context.before);
      Alert.alert(errorMessage(error));
    },
    onSettled: () => {
      if (client.isMutating() > 1) return; // the last change reloads
      void client.invalidateQueries({ queryKey: queryKeys.rules });
      return client.invalidateQueries({ queryKey: ['choices'] }); // the lock follows from it
    },
  });
}

export function useGroups() {
  const user = useUserId();
  return useQuery({
    queryKey: queryKeys.groups,
    enabled: !!user,
    // Kept on the phone: a photo taken offline still goes to the right groups.
    queryFn: async () => {
      try {
        const groups = await fetchGroups();
        void keep('groups', user!, groups);
        return groups;
      } catch (e) {
        const known = getErrorCode(e) === 'NETWORK' ? await kept<Awaited<ReturnType<typeof fetchGroups>>>('groups', user!) : null;
        if (known) return known;
        throw e;
      }
    },
  });
}

export function useGroup(id: string) {
  return useQuery({ queryKey: queryKeys.group(id), queryFn: () => fetchGroup(id) });
}

export function useGroupFeed(id: string | null) {
  const lang = useLanguage();
  return useInfiniteQuery({
    queryKey: ['feed', 'group', id, lang],
    enabled: !!id,
    queryFn: ({ pageParam }) => fetchGroupFeed(id!, lang, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.length < 20 ? undefined : last[last.length - 1].created_at),
  });
}

export function usePhotoMap() {
  const lang = useLanguage();
  const user = useUserId();
  return useQuery({ queryKey: queryKeys.photoMap(lang), queryFn: () => fetchPhotoMap(lang), enabled: !!user });
}

export function useWeekReview(week: string | null) {
  const lang = useLanguage();
  const user = useUserId();
  return useQuery({ queryKey: ['weekReview', user, week, lang], queryFn: () => fetchWeekReview(week, lang), enabled: !!user });
}
