import { create } from 'zustand';

import type { CityId, CourageLevel } from '@/api/types';

// Choices made during onboarding, kept until the last step sends them.
type OnboardingDraft = {
  courageLevel: CourageLevel | null;
  cityId: CityId | null;
  setCourageLevel: (level: CourageLevel) => void;
  setCityId: (city: CityId) => void;
};

export const useOnboardingStore = create<OnboardingDraft>((set) => ({
  courageLevel: null,
  cityId: null,
  setCourageLevel: (courageLevel) => set({ courageLevel }),
  setCityId: (cityId) => set({ cityId }),
}));
