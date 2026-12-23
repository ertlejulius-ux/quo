import { useUserId } from '@/store/session';
import { type HomePosition, useSettingsStore } from '@/store/settings';

import { distanceMeters } from './geo';

// Home is saved on this phone only. The server just hears "away" or not.
export function useHome() {
  const userId = useUserId();
  const home = useSettingsStore((s) => (userId ? s.homes[userId] : undefined)) ?? null;
  const meters = useSettingsStore((s) => s.homeMeters);
  const setHome = useSettingsStore((s) => s.setHome);
  return { home, meters, save: (next: HomePosition | null) => { if (userId) setHome(userId, next); } };
}

// The places someone has to be away from right now. Empty: no home saved yet.
export function homesNow(userId: string | null, now = Date.now()): HomePosition[] {
  const { homes, oldHomes } = useSettingsStore.getState();
  const home = userId ? homes[userId] : undefined;
  const old = userId ? oldHomes[userId] : undefined;
  if (!home) return [];
  return old && old.until > now ? [home, old] : [home];
}

// Metres that are still missing until someone counts as away. 0 = away.
export function metersToGo(homes: HomePosition[], here: { latitude: number; longitude: number; accuracy: number | null }, meters: number) {
  if (!homes.length) return meters;
  return Math.max(...homes.map((home) => {
    const distance = distanceMeters(home.latitude, home.longitude, here.latitude, here.longitude);
    return Math.max(0, Math.round(meters - distance - Math.min(here.accuracy ?? 0, 50)));
  }));
}
