import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import { supabase } from '@/lib/supabase';

type SessionState = {
  session: Session | null;
  initialized: boolean; // false until we checked if someone is logged in
};

export const useSessionStore = create<SessionState>(() => ({
  session: null,
  initialized: false,
}));

// Call once at app start: loads the saved login and listens for changes.
export function startSessionListener() {
  supabase.auth.getSession().then(({ data }) => {
    useSessionStore.setState({ session: data.session, initialized: true });
  });
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    useSessionStore.setState({ session, initialized: true });
  });
  return () => data.subscription.unsubscribe();
}

export function useUserId() {
  return useSessionStore((s) => s.session?.user.id ?? null);
}
