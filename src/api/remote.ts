import { supabase } from '@/lib/supabase';

import type { Bootstrap } from './types';

// One call at app start: settings, feature switches, banners and text changes
// that the team sets in the admin area. Works also when not logged in.
export async function fetchBootstrap(input: {
  platform: string;
  appVersion: string;
  lang: string;
}): Promise<Bootstrap> {
  const { data, error } = await supabase.rpc('get_app_bootstrap', {
    p_platform: input.platform,
    p_app_version: input.appVersion,
    p_lang: input.lang,
  });
  if (error) throw error;
  return data as Bootstrap;
}
