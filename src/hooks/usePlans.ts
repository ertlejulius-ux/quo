import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import type { Listing } from '@/api/calendars';
import { eventKey, times } from '@/lib/events';
import { supabase } from '@/lib/supabase';
import { usePlansStore, type Plan } from '@/store/plans';
import { useUserId } from '@/store/session';

export type Goer = { key: string; user_id: string; display_name: string; avatar_path: string | null };

const NONE: Plan[] = [];
export function useMyPlans() {
  const userId = useUserId();
  return usePlansStore((s) => (userId ? s.plans[userId] : undefined)) ?? NONE;
}

// Where someone is going, and which friends go where.
export function usePlans() {
  const userId = useUserId();
  const mine = useMyPlans();
  const put = usePlansStore((s) => s.put);
  const drop = usePlansStore((s) => s.drop);
  const friends = useQuery({
    queryKey: ['friendPlans', userId],
    enabled: !!userId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_friend_plans');
      if (error) throw error;
      return (data ?? []) as Goer[];
    },
  });
  const byKey = useMemo(() => {
    const map = new Map<string, Goer[]>();
    for (const goer of friends.data ?? []) map.set(goer.key, [...(map.get(goer.key) ?? []), goer]);
    return map;
  }, [friends.data]);

  async function call(name: string, args: Record<string, unknown>) {
    const { error } = await supabase.rpc(name, args);
    if (error) throw error;
  }

  return {
    mine,
    friends: byKey,
    planOf: (event: Listing) => mine.find((p) => p.key === eventKey(event)),
    friendsAt: (event: Listing) => byKey.get(eventKey(event)) ?? [],
    reload: friends.refetch,
    join: (event: Listing) => userId && put(userId, { key: eventKey(event), event, friends: false }),
    // What friends can see goes first: if that fails, nothing has changed.
    leave: async (plan: Plan) => {
      if (plan.friends) await call('unshare_event_plan', { p_key: plan.key });
      if (userId) drop(userId, plan.key);
    },
    share: async (plan: Plan, on: boolean) => {
      if (on) await call('share_event_plan', { p_key: plan.key, p_starts_at: new Date(times(plan.event).start).toISOString() });
      else await call('unshare_event_plan', { p_key: plan.key });
      if (userId) put(userId, { ...plan, friends: on });
    },
  };
}
