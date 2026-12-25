import { supabase } from '@/lib/supabase';

import { withPartners } from './together';

import type { FeedEmoji, FeedItem } from './types';

// Private groups are made by anyone and joined with a code. City groups come from the team.

export type Group = {
  id: string;
  name: string;
  kind: 'private' | 'city';
  city_id: string | null;
  joined: boolean;
  is_owner: boolean;
  code: string | null;
  members: number;
  posts: number; // open right now
};
export type GroupPerson = { id: string; display_name: string; username: string; avatar_path: string | null; is_owner: boolean };
export type GroupDetail = Group & { people?: GroupPerson[] };

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data as T;
}

export const fetchGroups = async () => (await call<Group[] | null>('get_groups')) ?? [];
export const fetchGroup = (id: string) => call<GroupDetail>('get_group', { p_group_id: id });
export const createGroup = (name: string) => call<Group>('create_group', { p_name: name.trim() });
export const joinGroup = (by: { id?: string; code?: string }) =>
  call<Group>('join_group', { p_group_id: by.id ?? null, p_code: by.code?.trim() ?? null });
export const leaveGroup = (id: string) => call<void>('leave_group', { p_group_id: id });
export const renameGroup = (id: string, name: string) => call<void>('rename_group', { p_group_id: id, p_name: name.trim() });
export const removeFromGroup = (id: string, userId: string) =>
  call<void>('remove_group_member', { p_group_id: id, p_user_id: userId });

export async function fetchGroupFeed(id: string, lang: string, before?: string): Promise<FeedItem[]> {
  const items = await withPartners((await call<FeedItem[] | null>('get_group_feed', { p_group_id: id, p_lang: lang, p_before: before ?? null, p_limit: 20 })) ?? []);
  if (!items.length) return items;
  const { data, error } = await supabase.rpc('feed_emojis', { p_ids: items.map((p) => p.completion_id) });
  if (error) return items;
  const counts = (data ?? []) as FeedEmoji[];
  return items.map((item) => ({ ...item, reactions: counts.filter((r) => r.post === item.completion_id) }));
}
