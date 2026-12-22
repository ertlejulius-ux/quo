import { useQuery } from '@tanstack/react-query';

import { queryClient, queryKeys } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';
import { useUserId } from '@/store/session';

import type { CityId } from './types';

// Travel mode: quests and events follow the city the phone is in.

export async function fetchTravelMode(): Promise<boolean> {
  const { data, error } = await supabase.from('travel_mode').select('enabled').maybeSingle();
  if (error) throw error;
  return data?.enabled ?? false;
}

export async function setTravelMode(enabled: boolean) {
  const { error } = await supabase.rpc('set_travel_mode', { p_enabled: enabled });
  if (error) throw error;
}

export async function setTravelCity(city: CityId) {
  const { error } = await supabase.rpc('set_travel_city', { p_city_id: city });
  if (error) throw error;
}

export function useTravelMode() {
  const user = useUserId();
  return useQuery({ queryKey: ['travelMode', user], queryFn: fetchTravelMode, enabled: !!user });
}

// Everything that depends on the city.
export async function refreshAfterCityChange() {
  await queryClient.invalidateQueries({ queryKey: queryKeys.myProfile });
  await Promise.all(['map', 'outings', 'challenges', 'today', 'progress'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
}
