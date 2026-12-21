import { create } from 'zustand';

import type { CityId, CourageLevel } from '@/api/types';

// Choices made during onboarding, kept until the last step sends them.
type OnboardingDraft = {
  courageLevel: CourageLevel | null;
  cityId: CityId | null;
  displayName: string;
  username: string;
  avatarUri: string | null;
  inviteCode: string;
  acceptedTerms: boolean;
  // null = not asked yet. The choice is sent after the profile exists.
  sharePlaces: boolean | null;
  setCourageLevel: (level: CourageLevel) => void;
  setCityId: (city: CityId) => void;
  setDisplayName: (value: string) => void;
  setUsername: (value: string) => void;
  setAvatarUri: (value: string | null) => void;
  setInviteCode: (value: string) => void;
  setAcceptedTerms: (value: boolean) => void;
  setSharePlaces: (value: boolean) => void;
};

export const useOnboardingStore = create<OnboardingDraft>((set) => ({
  courageLevel: null,
  cityId: null,
  displayName: '',
  username: '',
  avatarUri: null,
  inviteCode: '',
  acceptedTerms: false,
  sharePlaces: null,
  setCourageLevel: (courageLevel) => set({ courageLevel }),
  setCityId: (cityId) => set({ cityId }),
  setDisplayName: (displayName) => set({ displayName }),
  setUsername: (username) => set({ username }),
  setAvatarUri: (avatarUri) => set({ avatarUri }),
  setInviteCode: (inviteCode) => set({ inviteCode }),
  setAcceptedTerms: (acceptedTerms) => set({ acceptedTerms }),
  setSharePlaces: (sharePlaces) => set({ sharePlaces }),
}));
