import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';

import { screenTime } from '@/lib/lock/phone';
import { lockSupported, refreshShield, syncLock, useLockStore } from '@/store/lock';

import { useChoices } from './choices';

export type LockStatus = 'off' | 'lost' | 'paused' | 'open' | 'closed';

export function useLock() {
  return useLockStore(useShallow((s) => ({
    on: s.on,
    left: s.left,
    count: s.count,
    status: (!s.on ? 'off' : !s.allowed ? 'lost' : s.state.pause ? 'paused' : s.open ? 'open' : 'closed') as LockStatus,
  })));
}

// Keeps the locked apps in line with the time someone has earned. Runs while the app is open;
// in between, the extension on the phone does the work.
export function useLockSync() {
  const { i18n } = useTranslation();
  const time = useChoices().data?.time;
  const on = useLockStore((s) => s.on);

  useEffect(() => { if (on) void syncLock(time).catch(() => {}); }, [on, time]);
  useEffect(() => { if (on) void refreshShield().catch(() => {}); }, [on, i18n.language]);
  useEffect(() => {
    if (!lockSupported || !on) return;
    const again = () => { void syncLock().catch(() => {}); };
    const active = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      again();
      void refreshShield().catch(() => {}); // notifications may be allowed by now
    });
    const reported = screenTime().onDeviceActivityMonitorEvent(again);
    return () => { active.remove(); reported.remove(); };
  }, [on]);
}
