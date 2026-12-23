import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import { forgetDay } from '@/lib/lastDay';
import { cancelAllReminders } from '@/lib/notifications';
import { queryClient } from '@/lib/queryClient';
import { savedSession, supabase } from '@/lib/supabase';

import { turnLockOff } from './lock';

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
  // The saved login first: renewing an old one can take half a minute without internet.
  // If the server turns it down later, SIGNED_OUT follows.
  const start = (session: Session | null) => {
    if (session || !useSessionStore.getState().initialized) useSessionStore.setState({ session, initialized: true });
  };
  void savedSession().then((saved) => {
    if (saved) start(saved);
    else supabase.auth.getSession().then(({ data }) => start(data.session), () => start(null));
  });
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'INITIAL_SESSION') return; // read above
    // Nobody can do a quest while signed out, so nothing may stay locked.
    if (event === 'SIGNED_OUT') {
      turnLockOff().catch(() => {});
      // Also when the server signed this phone out: nothing of the account stays behind.
      queryClient.clear();
      forgetDay().catch(() => {});
      cancelAllReminders().catch(() => {});
    }
    useSessionStore.setState({ session, initialized: true });
    // Back online: load again what failed before.
    if (event === 'TOKEN_REFRESHED') {
      void queryClient.invalidateQueries({ predicate: (q) => q.state.status === 'error' });
    }
  });
  return () => data.subscription.unsubscribe();
}

export function useUserId() {
  return useSessionStore((s) => s.session?.user.id ?? null);
}
