import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

// An invite code from a link (tagesquest://invite/CODE), kept until the user has an
// account and finished onboarding. Then it is redeemed automatically.
type InviteState = {
  pendingCode: string | null;
  setPendingCode: (code: string | null) => void;
};

export const useInviteStore = create<InviteState>()(
  persist(
    (set) => ({
      pendingCode: null,
      setPendingCode: (pendingCode) => set({ pendingCode: pendingCode?.trim().toUpperCase() || null }),
    }),
    { name: 'quo-invite', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
