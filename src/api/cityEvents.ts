import { supabase } from '@/lib/supabase';

import type { Listing } from './calendars';
import type { CityId } from './types';

type Row = {
  source: string; source_name: string; source_home: string; title: string; starts_at: string; ends_at: string | null;
  day_only: boolean; place: string | null; url: string | null; kind: NonNullable<Listing['kind']>;
};

// What the server collected from the big sources (supabase/functions/collect-events).
export async function fetchCityEvents(city: CityId): Promise<Listing[]> {
  const { data, error } = await supabase.rpc('get_city_events', { p_city: city });
  if (error) {
    if (error.code === 'PGRST202') return []; // the database does not have it yet
    throw error;
  }
  return ((data ?? []) as Row[]).map((row) => ({
    title: row.title, time: Date.parse(row.starts_at), end: row.ends_at ? Date.parse(row.ends_at) : undefined, dayOnly: row.day_only,
    venue: row.place ?? undefined, url: row.url ?? row.source_home, kind: row.kind,
    // `server:` marks them: the sheet names where they come from.
    source: { city, name: row.source_name, url: `server:${row.source}`, home: row.source_home, kind: 'culture' },
  }));
}

export type EventSource = {
  id: string; city_id: string; name: string; enabled: boolean;
  checked_at: string | null; ok_at: string | null; event_count: number | null; error: string | null;
};

// Team only.
export async function fetchEventSources(): Promise<EventSource[]> {
  const { data, error } = await supabase.rpc('admin_event_sources');
  if (error) {
    if (error.code === 'PGRST202') return [];
    throw error;
  }
  return (data ?? []) as EventSource[];
}

export async function setEventSource(id: string, enabled: boolean) {
  const { error } = await supabase.rpc('admin_set_event_source', { p_id: id, p_enabled: enabled });
  if (error) throw error;
}

export async function collectNow(id: string): Promise<{ events?: number; waiting?: number; error?: string }> {
  const { data, error } = await supabase.functions.invoke('collect-events', { body: { source: id } });
  if (error) throw new Error('COLLECT_FAILED');
  return data as { events?: number; waiting?: number; error?: string };
}
