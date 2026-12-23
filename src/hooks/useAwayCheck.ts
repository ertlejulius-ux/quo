import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { errorMessage, getErrorCode } from '@/lib/errors';
import { distanceMeters } from '@/lib/geo';
import { homesNow, metersToGo } from '@/lib/home';
import { type CheckInLocation, getCheckInLocation } from '@/lib/location';
import { useConfig } from '@/store/remote';
import { useUserId } from '@/store/session';
import { useSettingsStore } from '@/store/settings';

type Place = { latitude: number; longitude: number; radius: number } | null;
export type AwayState =
  | { status: 'checking' }
  | { status: 'ok'; location: CheckInLocation | null; at: number }
  | { status: 'blocked'; reason: 'denied' | 'near' | 'far' | 'other'; message: string };

// Looks once where the phone is: far enough from home and, for a few quests, at the right place.
// It runs while the camera is already open. `needed` off: an admin testing. `skip`: a quest at
// home, where the position is nobody's business.
export function useAwayCheck({ needed, place, skip }: { needed: boolean; place: Place; skip?: boolean }) {
  const { t } = useTranslation();
  const userId = useUserId();
  const minAccuracy = useConfig<number>('location.min_accuracy_m', 100);
  const maxBonus = useConfig<number>('location.max_accuracy_bonus_m', 50);
  const [state, setState] = useState<AwayState>({ status: 'checking' });
  const [run, setRun] = useState(0);

  useEffect(() => {
    let gone = false;
    const done = (next: AwayState) => { if (!gone) setState(next); };
    (skip ? Promise.resolve(null) : getCheckInLocation(needed)).then((here) => {
      if (!needed || !here) return done({ status: 'ok', location: here, at: Date.now() });
      if (here.accuracy !== null && here.accuracy > minAccuracy) {
        return done({ status: 'blocked', reason: 'other', message: t('errors.LOCATION_INACCURATE') });
      }
      const missing = metersToGo(homesNow(userId), here, useSettingsStore.getState().homeMeters);
      if (missing) return done({ status: 'blocked', reason: 'near', message: t('home.near', { meters: missing }) });
      if (place) {
        const far = distanceMeters(here.latitude, here.longitude, place.latitude, place.longitude)
          - place.radius - Math.min(here.accuracy ?? 0, maxBonus);
        if (far > 0) return done({ status: 'blocked', reason: 'far', message: t('proof.tooFar', { meters: Math.round(far) }) });
      }
      done({ status: 'ok', location: here, at: Date.now() });
    }).catch((e) => {
      if (!needed) return done({ status: 'ok', location: null, at: Date.now() });
      const code = getErrorCode(e);
      done({ status: 'blocked', reason: code === 'LOCATION_DENIED' || code === 'LOCATION_REDUCED' ? 'denied' : 'other', message: errorMessage(e) });
    });
    return () => { gone = true; };
    // One look per attempt. New settings or a new home count from the next one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  const again = useCallback(() => { setState({ status: 'checking' }); setRun((n) => n + 1); }, []);
  return { state, again };
}
