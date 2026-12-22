import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';
import { getConfig } from '@/store/remote';
import { useUserId } from '@/store/session';

import type { QuestTier } from './types';

// Places on the map. Friends only see a place when its owner chose to share,
// and only after a delay. The server decides; the app only displays.

export type FriendPlace = {
  completion_id: string;
  user_id: string;
  display_name: string;
  avatar_path: string | null;
  latitude: number;
  longitude: number;
  quest_date: string;
  tier: QuestTier;
};

export type PlaceSharing = { enabled: boolean; decided: boolean };

export async function fetchFriendsMap(): Promise<FriendPlace[]> {
  const { data, error } = await supabase.rpc('get_friends_map');
  if (error) throw error;
  return (data ?? []) as FriendPlace[];
}

export async function fetchPlaceSharing(): Promise<PlaceSharing> {
  const { data, error } = await supabase.rpc('get_place_sharing');
  if (error) throw error;
  return data as PlaceSharing;
}

export async function setPlaceSharing(enabled: boolean) {
  const { error } = await supabase.rpc('set_place_sharing', { p_enabled: enabled });
  if (error) throw error;
}

// Hours before a place shows up for friends (admins can change it).
export function shareDelayHours() {
  return getConfig<number>('map.share_delay_hours', 24);
}

// Hours friends can see a post (the server enforces it).
export function feedHours() {
  return getConfig<number>('feed.visible_hours', 24);
}

export function usePlaceSharing() {
  const user = useUserId();
  return useQuery({ queryKey: ['placeSharing', user], queryFn: fetchPlaceSharing, enabled: !!user });
}

export function useFriendsMap() {
  const user = useUserId();
  return useQuery({ queryKey: ['friendsMap', user], queryFn: fetchFriendsMap, enabled: !!user });
}
