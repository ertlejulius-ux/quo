import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Listing } from '@/api/calendars';
import { times } from '@/lib/events';

// Events someone said they are going to. Stays on this phone, unless they want friends to see it.
export type Plan = { key: string; event: Listing; friends: boolean };

type PlansState = {
  plans: Record<string, Plan[]>; // by account
  put: (userId: string, plan: Plan) => void;
  drop: (userId: string, key: string) => void;
  forgetUser: (userId: string) => void;
};

const over = (p: Plan) => times(p.event).end < Date.now() - 24 * 3600000;

export const usePlansStore = create<PlansState>()(
  persist(
    (set) => ({
      plans: {},
      put: (userId, plan) => set(({ plans }) => ({
        plans: { ...plans, [userId]: [...(plans[userId] ?? []).filter((p) => p.key !== plan.key && !over(p)), plan].sort((a, b) => a.event.time - b.event.time) },
      })),
      drop: (userId, key) => set(({ plans }) => ({ plans: { ...plans, [userId]: (plans[userId] ?? []).filter((p) => p.key !== key) } })),
      forgetUser: (userId) => set(({ plans: { [userId]: _p, ...plans } }) => ({ plans })),
    }),
    { name: 'quo-plans', storage: createJSONStorage(() => AsyncStorage), partialize: (s) => ({ plans: s.plans }) },
  ),
);
