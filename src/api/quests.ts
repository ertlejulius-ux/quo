import { supabase } from '@/lib/supabase';

import type { CompletionResult, MapData, Progress, Today } from './types';

export async function fetchToday(lang: string): Promise<Today> {
  const { data, error } = await supabase.rpc('get_today', { p_lang: lang });
  if (error) throw error;
  return data as Today;
}

export async function fetchProgress(): Promise<Progress> {
  const { data, error } = await supabase.rpc('get_my_progress');
  if (error) throw error;
  return data as Progress;
}

export async function fetchMyMap(): Promise<MapData> {
  const { data, error } = await supabase.rpc('get_my_map');
  if (error) throw error;
  return data as MapData;
}

export async function completeQuest(input: {
  questId: string;
  photoBackPath: string;
  photoFrontPath: string;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  districtId: string | null;
}): Promise<CompletionResult> {
  const { data, error } = await supabase.rpc('complete_quest', {
    p_quest_id: input.questId,
    p_photo_back_path: input.photoBackPath,
    p_photo_front_path: input.photoFrontPath,
    p_latitude: input.latitude,
    p_longitude: input.longitude,
    p_accuracy_m: input.accuracy,
    p_district_id: input.districtId,
  });
  if (error) throw error;
  return data as CompletionResult;
}
