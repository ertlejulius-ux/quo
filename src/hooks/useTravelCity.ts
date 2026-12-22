import { usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { refreshAfterCityChange, setTravelCity, useTravelMode } from '@/api/travel';
import { cityAt } from '@/lib/cities';
import { getRoughLocation } from '@/lib/location';

import { useMyProfile } from './queries';

const PAUSE_MS = 10 * 60_000;

// While travel mode is on: look up the city when the app opens or comes back.
// The position stays on the phone, only the city is saved.
export function useTravelCity() {
  const enabled = useTravelMode().data === true;
  const city = useMyProfile().data?.city_id;
  const pathname = usePathname();
  // Never swap the quest while someone is doing it.
  const state = useRef({ city, busy: false });
  const checkedAt = useRef(0);

  useEffect(() => {
    state.current = { city, busy: pathname.startsWith('/quest') };
  }, [city, pathname]);

  const ready = enabled && !!city;
  useEffect(() => {
    if (!ready) return;
    checkedAt.current = 0;
    async function check() {
      if (state.current.busy || Date.now() - checkedAt.current < PAUSE_MS) return;
      checkedAt.current = Date.now();
      try {
        const position = await getRoughLocation();
        if (!position || state.current.busy) return;
        const next = cityAt(position.latitude, position.longitude, state.current.city);
        if (!next || next === state.current.city) return;
        await setTravelCity(next);
        await refreshAfterCityChange();
      } catch {
        checkedAt.current = 0; // no signal or offline: try again next time
      }
    }
    check();
    const sub = AppState.addEventListener('change', (status) => {
      if (status === 'active') check();
    });
    return () => sub.remove();
  }, [ready]);
}
