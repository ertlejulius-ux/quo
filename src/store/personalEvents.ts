import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

// Your own plans ("Kino mit Lena"). They stay on this phone and nobody else sees them.
export type PersonalEvent = { id: string; title: string; time: number; place?: string; url?: string };

type Store = {
  items: PersonalEvent[];
  add: (e: Omit<PersonalEvent, 'id'>) => void;
  remove: (id: string) => void;
  prune: () => void;
};

export const usePersonalEvents = create<Store>()(persist((set) => ({
  items: [],
  add: (e) => set((s) => ({
    items: [...s.items, { ...e, id: `${Date.now()}-${Math.round(Math.random() * 1e6)}` }].sort((a, b) => a.time - b.time),
  })),
  remove: (id) => set((s) => ({ items: s.items.filter((x) => x.id !== id) })),
  prune: () => set((s) => ({ items: s.items.filter((x) => x.time > Date.now() - 24 * 3600_000) })),
}), { name: 'quo-personal-events-v1', storage: createJSONStorage(() => AsyncStorage) }));
