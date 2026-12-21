import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { useUserId } from './session';

export const inks = [
  { de: 'Waldgrün', en: 'Forest', color: '#13513C', light: '#92BBAA', xp: 0 },
  { de: 'Bordeaux', en: 'Bordeaux', color: '#801C37', light: '#F3A0B1', xp: 50 },
  { de: 'Royalblau', en: 'Royal blue', color: '#17328C', light: '#A8BBFF', xp: 150 },
  { de: 'Violett', en: 'Violet', color: '#6230C3', light: '#C6A7FF', xp: 350 },
  { de: 'Petrol', en: 'Petrol', color: '#0C5563', light: '#8FCAD4', xp: 0 },
  { de: 'Ocker', en: 'Ochre', color: '#8A4B12', light: '#E9B98A', xp: 0 },
  { de: 'Graphit', en: 'Graphite', color: '#2F3437', light: '#C9CED1', xp: 0 },
];
export const stamps = [
  { de: 'Haken', en: 'Check', xp: 0 },
  { de: 'Stern', en: 'Star', xp: 25 },
  { de: 'Blitz', en: 'Bolt', xp: 100 },
  { de: 'Kompass', en: 'Compass', xp: 250 },
  { de: 'Krone', en: 'Crown', xp: 500 },
];
const defaults = { ink: 0, stamp: 0, stories: true, compact: false, week: true, muted: true, quick: '❤️' };
type Options = typeof defaults;
type Store = { profiles: Record<string, Options>; edit: (id: string, patch: Partial<Options>) => void };
const useStyles = create<Store>()(persist(set => ({
  profiles: {},
  edit: (id, patch) => set(s => ({
    profiles: { ...s.profiles, [id]: { ...defaults, ...s.profiles[id], ...patch } },
  })),
}), { name: 'quo-style-v1', storage: createJSONStorage(() => AsyncStorage) }));

export function usePersonal<K extends keyof Options>(key: K) {
  const id = useUserId();
  return useStyles(s => (id && s.profiles[id] ? s.profiles[id][key] : undefined) ?? defaults[key]);
}
export function useEditStyle() {
  const id = useUserId();
  const edit = useStyles(s => s.edit);
  return (patch: Partial<Options>) => { if (id) edit(id, patch); };
}
