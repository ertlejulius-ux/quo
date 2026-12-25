import { supabase } from '@/lib/supabase';

import type { Listing } from './calendars';
import type { Choices } from './choices';

// Invitations to events, "I'm out" and quests as a pair.

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data as T;
}
// A database without this update: the part stays empty.
async function list<T>(name: string, args?: Record<string, unknown>): Promise<T[]> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    if (error.code === 'PGRST202') return [];
    throw error;
  }
  return (data ?? []) as T[];
}

export type EventInvite = {
  id: string; mine: boolean; user_id: string; display_name: string; avatar_path: string | null;
  event_key: string; event: Listing; starts_at: string; coming: boolean | null;
};
export const fetchEventInvites = () => list<EventInvite>('get_event_invites');
export const inviteToEvent = (key: string, event: Listing, startsAt: number, friends: string[], group: string | null) =>
  call<number>('invite_to_event', {
    p_key: key,
    p_event: { title: event.title, time: event.time, end: event.end, url: event.url, venue: event.venue, kind: event.kind, dayOnly: event.dayOnly, source: event.source },
    p_starts_at: new Date(startsAt).toISOString(),
    p_friends: friends,
    p_group: group,
  });
export const answerEventInvite = (id: string, coming: boolean) => call<void>('answer_event_invite', { p_id: id, p_coming: coming });

export type OutPerson = {
  user_id: string; is_me: boolean; display_name: string; avatar_path: string | null; until: string;
  district: string | null; latitude: number; longitude: number;
};
export const fetchOutNow = () => list<OutPerson>('get_out_now');
export const goOut = (latitude: number, longitude: number) => call<string>('go_out', { p_latitude: latitude, p_longitude: longitude });
export const stopOut = () => call<void>('stop_out');

export const inviteToQuest = (quest: string, friend: string) => call<void>('invite_to_quest', { p_quest: quest, p_friend: friend });
export const answerQuestInvite = (id: string, coming: boolean, lang: string) =>
  call<Choices>('answer_quest_invite', { p_id: id, p_coming: coming, p_lang: lang });

// The other photo of a pair.
export type Partner = { post: string; partner_post: string; user_id: string; display_name: string; back_path: string; front_path: string; created_at: string };
export async function withPartners<T extends { completion_id: string }>(items: T[]): Promise<(T & { partner?: Partner })[]> {
  if (!items.length) return items;
  // Only an extra: without it the posts are shown one by one.
  const { data, error } = await supabase.rpc('get_pairs', { p_ids: items.map((p) => p.completion_id) });
  if (error) return items;
  const pairs = (data ?? []) as Partner[];
  return items.map((item) => ({ ...item, partner: pairs.find((p) => p.post === item.completion_id) }));
}
