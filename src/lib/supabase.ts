import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type Session } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { env } from './env';

// The name supabase-js would choose by itself. Written out so that savedSession() finds it.
const storageKey = `sb-${new URL(env.supabaseUrl).hostname.split('.')[0]}-auth-token`;

// The one Supabase client of the app. It uses the public "anon" key only;
// all protection comes from Row Level Security in the database.
export const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
  auth: {
    storage: AsyncStorage, // keeps the user logged in after closing the app
    autoRefreshToken: true,
    persistSession: true,
    storageKey,
    detectSessionInUrl: false,
    flowType: 'pkce', // safer login flow for Google (code instead of token in the URL)
  },
});

// Without internet an old login cannot be renewed, and supabase-js then says that nobody is
// signed in. It keeps the login on the phone, though, and renews it later.
export async function savedSession(): Promise<Session | null> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(storageKey)) ?? 'null') as Session | null;
    return saved?.refresh_token && saved.user?.id ? saved : null;
  } catch {
    return null;
  }
}

// After a failed try supabase-js refuses to renew the login for a minute. Someone who is back
// online and taps "try again" should not have to wait for that.
export function allowRenewal() {
  (supabase.auth as unknown as { lastRefreshFailure: unknown }).lastRefreshFailure = null;
}

// Only refresh the login token while the app is in the foreground.
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    allowRenewal();
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
