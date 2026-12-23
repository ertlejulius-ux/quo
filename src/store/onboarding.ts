import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Interest } from '@/api/choices';
import type { CityId } from '@/api/types';

// Answers of the sign-up until the last step sends them. Saved on the phone, so nobody
// has to start over after closing the app.
type Draft = { cityId: CityId | null; interests: Interest[]; displayName: string; username: string };
type OnboardingDraft = Draft & { set: (next: Partial<Draft>) => void; reset: () => void };

const empty: Draft = { cityId: null, interests: [], displayName: '', username: '' };

export const useOnboardingStore = create<OnboardingDraft>()(
  persist(
    (set) => ({ ...empty, set: (next) => set(next), reset: () => set(empty) }),
    {
      name: 'quo-signup',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ cityId, interests, displayName, username }) => ({ cityId, interests, displayName, username }),
    },
  ),
);
