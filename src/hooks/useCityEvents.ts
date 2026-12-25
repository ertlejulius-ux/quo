import { useQueries, useQuery } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import { calendars, fetchCalendar, type Listing } from '@/api/calendars';
import { fetchCityEvents } from '@/api/cityEvents';
import { fetchSubmittedEvents } from '@/api/eventSubmissions';
import type { CityId } from '@/api/types';
import { eventKey, HOUR, stillOn } from '@/lib/events';

// Below two sources a week would often be empty. Such a city gets no events tab.
const MIN_SOURCES = 2;
export const hasEvents = (city: CityId | null | undefined) => !!city && calendars.filter((c) => c.city === city).length >= MIN_SOURCES;

// Everything that is on in a city from now on: what the server collected, the live calendars
// and the approved suggestions.
export function useCityEvents(city: CityId) {
  const focused = useIsFocused();
  const sources = useMemo(() => calendars.filter((c) => c.city === city), [city]);
  const results = useQueries({
    queries: sources.map((source) => ({
      enabled: focused,
      queryKey: ['calendar', city, source.url],
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchCalendar(source, signal),
      staleTime: 30 * 60_000,
      retry: 1,
    })),
  });
  const collected = useQuery({ queryKey: ['cityEvents', city], enabled: focused, queryFn: () => fetchCityEvents(city), staleTime: 30 * 60_000, retry: 1 });
  const submitted = useQuery({ queryKey: ['eventSubmissions', city], enabled: focused, queryFn: () => fetchSubmittedEvents(city), staleTime: 5 * 60_000 });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!focused) return;
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, [focused]);

  const extra: Listing[] = (submitted.data ?? []).filter((e) => e.status === 'approved').map((e) => ({
    title: e.title, time: Date.parse(e.starts_at), url: e.url ?? '', venue: e.place ?? undefined, kind: e.kind,
    source: { city, name: '', url: 'submitted', home: '', kind: e.kind },
  }));
  const seen = new Set<string>();
  const events = [...results.flatMap((r) => r.data ?? []), ...(collected.data ?? []), ...extra]
    .filter((e) => stillOn(e, now))
    .sort((a, b) => a.time - b.time)
    .filter((e) => {
      const key = eventKey(e);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  // Someone wants to go, but the calendar no longer has it. Calendars list the next days
  // completely, what comes later may only be on their next page.
  const isGone = (e: Listing) => {
    const rows = results[sources.findIndex((s) => s.url === e.source.url)]?.data;
    return !!rows?.length && !rows.some((r) => r.saved) && e.time > now && e.time < now + 48 * HOUR && !seen.has(eventKey(e));
  };
  return {
    events,
    isGone,
    now,
    loading: collected.isPending || results.some((r) => r.isPending),
    failed: results.length > 0 && results.every((r) => r.isError) && !collected.data?.length,
    reload: () => Promise.all([...results.map((r) => r.refetch()), collected.refetch(), submitted.refetch()]),
  };
}
