import { router, usePathname } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';

import { useUserId } from '@/store/session';
import { useSettingsStore } from '@/store/settings';

// Opens the short tour once per account, when Today is on screen for the first time.
export function useTour() {
  const userId = useUserId();
  const pathname = usePathname();
  const seenBy = useSettingsStore((s) => s.tourSeenBy);
  const loaded = useSyncExternalStore(
    useSettingsStore.persist.onFinishHydration,
    useSettingsStore.persist.hasHydrated,
    () => false,
  );

  const due = loaded && !!userId && seenBy !== userId && pathname === '/';
  useEffect(() => {
    if (!due) return;
    // Wait until the switch from the sign-up to the tabs is finished.
    const timer = setTimeout(() => router.push('/tour'), 500);
    return () => clearTimeout(timer);
  }, [due]);
}
