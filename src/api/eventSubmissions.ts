import { supabase } from '@/lib/supabase';

import type { CityId } from './types';

export type EventKind = 'campus' | 'music' | 'party' | 'film' | 'culture' | 'market' | 'sport';

export type SubmittedEvent = {
  id: string;
  user_id: string;
  city_id: string;
  title: string;
  starts_at: string;
  place: string | null;
  url: string | null;
  kind: EventKind;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
};

// Approved suggestions of a city (and your own, whatever their state), from today on.
export async function fetchSubmittedEvents(city: CityId): Promise<SubmittedEvent[]> {
  const { data, error } = await supabase
    .from('event_submissions')
    .select('*')
    .eq('city_id', city)
    .gte('starts_at', new Date(Date.now() - 6 * 3600_000).toISOString())
    .order('starts_at')
    .limit(200);
  if (error) throw error;
  return (data ?? []) as SubmittedEvent[];
}

export async function submitEvent(input: { city: CityId; title: string; startsAt: Date; place?: string; url?: string; kind: EventKind }) {
  const { error } = await supabase.rpc('submit_event', {
    p_city: input.city, p_title: input.title, p_starts_at: input.startsAt.toISOString(),
    p_place: input.place ?? null, p_url: input.url ?? null, p_kind: input.kind,
  });
  if (error) throw error;
}

// Team only.
export async function fetchPendingEvents(): Promise<SubmittedEvent[]> {
  const { data, error } = await supabase
    .from('event_submissions').select('*').eq('status', 'pending').order('created_at').limit(100);
  if (error) throw error;
  return (data ?? []) as SubmittedEvent[];
}

export async function reviewEvent(id: string, approve: boolean) {
  const { error } = await supabase.rpc('admin_review_event', { p_id: id, p_approve: approve });
  if (error) throw error;
}

export type RecentPhoto = { id: string; day: string; back: string; front: string };

export async function fetchRecentPhotos(days = 7): Promise<RecentPhoto[]> {
  const { data, error } = await supabase.rpc('get_recent_photos', { p_days: days });
  if (error) throw error;
  return (data ?? []) as RecentPhoto[];
}
