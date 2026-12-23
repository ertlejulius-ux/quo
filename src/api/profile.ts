import { supabase } from '@/lib/supabase';

import type { CityId, CourageLevel, MyProfile } from './types';

// Loads the signed-in user's own profile (public + private part).
export async function fetchMyProfile(userId: string): Promise<MyProfile> {
  const [profileRes, privateRes] = await Promise.all([
    supabase
      .from('profiles')
      .select(
        'id, username, display_name, avatar_path, city_id, courage_level, language, onboarding_completed_at, created_at',
      )
      .eq('id', userId)
      .single(),
    supabase
      .from('private_profiles')
      .select('birthdate, age_blocked_at')
      .eq('user_id', userId)
      .single(),
  ]);
  if (profileRes.error) throw profileRes.error;
  if (privateRes.error) throw privateRes.error;
  return {
    ...profileRes.data,
    birthdate: privateRes.data.birthdate,
    age_blocked: privateRes.data.age_blocked_at !== null,
  } as MyProfile;
}

// Returns 'ok' or 'underage'. The server decides, not the app.
export async function setBirthdate(birthdate: string): Promise<'ok' | 'underage'> {
  const { data, error } = await supabase.rpc('set_birthdate', { p_birthdate: birthdate });
  if (error) throw error;
  return data as 'ok' | 'underage';
}

export async function isUsernameAvailable(username: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_username_available', { p_username: username });
  if (error) throw error;
  return data as boolean;
}

export async function completeOnboarding(input: {
  username: string;
  displayName: string;
  courageLevel: CourageLevel;
  cityId: CityId;
  language: string;
  acceptTerms: boolean;
}) {
  const { error } = await supabase.rpc('complete_onboarding', {
    p_username: input.username,
    p_display_name: input.displayName,
    p_courage_level: input.courageLevel,
    p_city_id: input.cityId,
    p_language: input.language,
    p_accept_terms: input.acceptTerms,
  });
  if (error) throw error;
}

// Only the columns the database allows us to change.
export async function updateMyProfile(
  userId: string,
  changes: Partial<
    Pick<MyProfile, 'display_name' | 'avatar_path' | 'city_id' | 'courage_level' | 'language'>
  >,
) {
  const { error } = await supabase.from('profiles').update(changes).eq('id', userId);
  if (error) throw error;
}

// Calls the Edge Function that deletes all data and photos (GDPR).
export async function deleteMyAccount(appleCode?: string) {
  const { error } = await supabase.functions.invoke('delete-account', { method: 'POST', body: { appleCode } });
  if (error) throw error;
}
