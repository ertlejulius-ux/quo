import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Listing } from '@/api/calendars';

// Events you kept with the bookmark (and, from older versions, ones you skipped). Stored only on
// this phone, nothing goes to the server.
export type SavedEvent = { key: string; title: string; url: string; time: number; dayOnly?: boolean; kind: Listing['source']['kind']; place: string };

export const eventKey = (e: Pick<Listing, 'url' | 'time' | 'title'>) => `${e.time}|${e.title}|${e.url}`;

type Store = {
  saved: SavedEvent[];
  skipped: Record<string, number>; // key -> event time, so old entries can be dropped
  save: (e: Listing) => void;
  saveItem: (e: SavedEvent) => void;
  skip: (e: Listing) => void;
  remove: (key: string) => void;
  restart: () => void; // show skipped events again
  prune: () => void;
};

export const useSavedEvents = create<Store>()(persist((set) => ({
  saved: [],
  skipped: {},
  save: (e) => set((s) => {
    const key = eventKey(e);
    if (s.saved.some((x) => x.key === key)) return s;
    const item: SavedEvent = { key, title: e.title, url: e.url, time: e.time, dayOnly: e.dayOnly,
      kind: e.kind ?? e.source.kind, place: e.venue ?? e.source.name };
    return { saved: [...s.saved, item].sort((a, b) => a.time - b.time) };
  }),
  saveItem: (e) => set((s) => s.saved.some((x) => x.key === e.key) ? s
    : { saved: [...s.saved, { key: e.key, title: e.title, url: e.url, time: e.time, dayOnly: e.dayOnly, kind: e.kind, place: e.place }].sort((a, b) => a.time - b.time) }),
  skip: (e) => set((s) => ({ skipped: { ...s.skipped, [eventKey(e)]: e.time } })),
  remove: (key) => set((s) => ({ saved: s.saved.filter((x) => x.key !== key) })),
  restart: () => set({ skipped: {} }),
  prune: () => set((s) => {
    const now = Date.now();
    const day = 24 * 3600 * 1000;
    return {
      saved: s.saved.filter((x) => x.time > now - day),
      skipped: Object.fromEntries(Object.entries(s.skipped).filter(([, time]) => time > now - day)),
    };
  }),
}), { name: 'quo-saved-events-v1', storage: createJSONStorage(() => AsyncStorage) }));
