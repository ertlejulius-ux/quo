import { useUserId } from '@/store/session';
import { useSettingsStore } from '@/store/settings';

import { AppError } from './errors';
import { distanceMeters } from './geo';
import { getCheckInLocation } from './location';

// Home is saved on this phone only. The server just hears "away" or not.
export const HOME_RADIUS_M = 300;

export function useHome() {
  const userId = useUserId();
  const home = useSettingsStore((s) => (userId ? s.homes[userId] : undefined)) ?? null;
  const setHome = useSettingsStore((s) => s.setHome);
  return {
    home,
    // Takes the current position as home.
    saveHere: async () => {
      if (!userId) return;
      const here = await getCheckInLocation(true);
      if (!here) throw new AppError('LOCATION_UNAVAILABLE');
      if (here.accuracy !== null && here.accuracy > 200) throw new AppError('LOCATION_INACCURATE');
      setHome(userId, { latitude: here.latitude, longitude: here.longitude });
    },
    forget: () => { if (userId) setHome(userId, null); },
  };
}

// Metres that are still missing until someone counts as away. 0 = away.
export function metersToGo(
  home: { latitude: number; longitude: number } | null,
  here: { latitude: number; longitude: number; accuracy: number | null },
) {
  if (!home) return 0;
  const distance = distanceMeters(home.latitude, home.longitude, here.latitude, here.longitude);
  return Math.max(0, Math.round(HOME_RADIUS_M - distance - Math.min(here.accuracy ?? 0, 50)));
}
