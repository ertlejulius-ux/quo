import { create } from 'zustand';

import type { CityId } from '@/api/types';

// Choices made during onboarding, kept until the last step sends them.
type OnboardingDraft = {
  cityId: CityId | null;
  displayName: string;
  username: string;
  inviteCode: string;
  acceptedTerms: boolean;
  // null = not asked yet. The choice is sent after the profile exists.
  sharePlaces: boolean | null;
  setCityId: (city: CityId) => void;
  setDisplayName: (value: string) => void;
  setUsername: (value: string) => void;
  setInviteCode: (value: string) => void;
  setAcceptedTerms: (value: boolean) => void;
  setSharePlaces: (value: boolean) => void;
};

export const useOnboardingStore = create<OnboardingDraft>((set) => ({
  cityId: null,
  displayName: '',
  username: '',
  inviteCode: '',
  acceptedTerms: false,
  sharePlaces: null,
  setCityId: (cityId) => set({ cityId }),
  setDisplayName: (displayName) => set({ displayName }),
  setUsername: (username) => set({ username }),
  setInviteCode: (inviteCode) => set({ inviteCode }),
  setAcceptedTerms: (acceptedTerms) => set({ acceptedTerms }),
  setSharePlaces: (sharePlaces) => set({ sharePlaces }),
}));
