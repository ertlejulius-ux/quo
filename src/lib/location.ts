import * as Location from 'expo-location';

import { AppError } from './errors';

const WAIT_MS = 12_000; // underground there may never be an answer

export type CheckInLocation = { latitude: number; longitude: number; accuracy: number | null };

// Gets the current position ONCE for the check-in. We never track the user.
// required = the quest has a place, so we can't continue without location.
export async function getCheckInLocation(required: boolean): Promise<CheckInLocation | null> {
  const permission = required
    ? await Location.requestForegroundPermissionsAsync()
    : await Location.getForegroundPermissionsAsync();
  if (!permission.granted) {
    if (required) throw new AppError('LOCATION_DENIED');
    return null;
  }
  // "Precise location" off: only a few kilometres exact, that never passes. Say what to change.
  if (required && (permission.ios?.accuracy === 'reduced' || permission.android?.accuracy === 'coarse')) {
    throw new AppError('LOCATION_REDUCED');
  }

  try {
    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), WAIT_MS)),
    ]) ?? (await Location.getLastKnownPositionAsync({ maxAge: 2 * 60_000, requiredAccuracy: 100 }));
    if (!position) throw new AppError('LOCATION_UNAVAILABLE');
    // Android tells us when a fake-GPS app is used.
    if (position.mocked) throw new AppError('MOCK_LOCATION');
    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy ?? null,
    };
  } catch (e) {
    if (e instanceof AppError) throw e;
    // Location services off, no signal, timeout: the permission itself is fine.
    if (required) throw new AppError('LOCATION_UNAVAILABLE');
    return null;
  }
}

// Which city are we in? Rough is enough, and a position from the last minutes too.
export async function getRoughLocation(): Promise<{ latitude: number; longitude: number } | null> {
  if (!(await Location.getForegroundPermissionsAsync()).granted) return null;
  const position =
    (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000, requiredAccuracy: 5000 })) ??
    (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
  return { latitude: position.coords.latitude, longitude: position.coords.longitude };
}

export async function requestLocationPermission(): Promise<boolean> {
  return (await Location.requestForegroundPermissionsAsync()).granted;
}
