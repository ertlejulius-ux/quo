import { create } from 'zustand';

// The map as it was right before a quest was sent, as cell keys.
// The result screen compares it with the map afterwards to show the new cells.
// Lives only in memory and is never sent anywhere.
type RevealState = {
  before: Set<string> | null;
  setBefore: (keys: Set<string> | null) => void;
};

export const useRevealStore = create<RevealState>((set) => ({
  before: null,
  setBefore: (before) => set({ before }),
}));
