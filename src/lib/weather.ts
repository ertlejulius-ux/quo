import type { CityId } from '@/api/types';

import { cities } from './cities';

// Is it too nasty outside right now? Asks MET Norway (met.no, CC BY 4.0) for the middle of the
// city. The position of the phone is never sent. No answer means: normal weather.

const HOURS = 6;
const KEEP_MS = 60 * 60_000;
const cache = new Map<CityId, { at: number; bad: boolean }>();

type Step = {
  data: {
    instant: { details: { air_temperature?: number; wind_speed?: number } };
    next_1_hours?: { summary?: { symbol_code?: string }; details?: { precipitation_amount?: number } };
  };
};

export function isBadWeather(steps: Step[]): boolean {
  const next = steps.slice(0, HOURS);
  if (!next.length) return false;
  const wet = next.filter((s) => (s.data.next_1_hours?.details?.precipitation_amount ?? 0) >= 1.5).length;
  const thunder = next.some((s) => s.data.next_1_hours?.summary?.symbol_code?.includes('thunder'));
  const now = next[0].data.instant.details;
  const temperature = now.air_temperature ?? 15;
  return wet >= 3 || thunder || temperature <= -8 || temperature >= 36 || (now.wind_speed ?? 0) >= 17;
}

export async function badWeatherIn(cityId: CityId | null | undefined): Promise<boolean | null> {
  const city = cityId ? cities.get(cityId) : undefined;
  if (!city) return null;
  const known = cache.get(city.id);
  if (known && Date.now() - known.at < KEEP_MS) return known.bad;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const url = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${city.latitude.toFixed(2)}&lon=${city.longitude.toFixed(2)}`;
    const response = await fetch(url, { signal: controller.signal, headers: { 'User-Agent': 'Obliko/1.0' } });
    if (!response.ok) return null;
    const body = (await response.json()) as { properties?: { timeseries?: Step[] } };
    const bad = isBadWeather(body.properties?.timeseries ?? []);
    cache.set(city.id, { at: Date.now(), bad });
    return bad;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
