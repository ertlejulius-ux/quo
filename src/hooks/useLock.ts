import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';

import { screenTime } from '@/lib/lock/phone';
import { lockSupported, refreshShield, syncLock, useLockStore } from '@/store/lock';

import { useChoices } from './choices';

export type LockStatus = 'off' | 'lost' | 'paused' | 'shut' | 'open' | 'closed'; // shut: fixed hours or closed completely

export function useLock() {
  return useLockStore(useShallow((s) => ({
    on: s.on,
    left: s.left,
    count: s.count,
    until: s.shutUntil,
    complete: !!s.block.until && !!s.shutUntil && s.block.until > Date.now(), // not only the fixed hours
    times: s.block.times,
    status: (!s.on ? 'off' : !s.allowed ? 'lost' : s.state.pause ? 'paused' : s.shutUntil ? 'shut' : s.open ? 'open' : 'closed') as LockStatus,
  })));
}

// Keeps the locked apps in line with the time someone has earned. Runs while the app is open;
// in between, the extension on the phone does the work.
export function useLockSync() {
  const { i18n } = useTranslation();
  const time = useChoices().data?.time;
  const on = useLockStore((s) => s.on);
  const change = useLockStore((s) => s.change);

  useEffect(() => { if (on) void syncLock(time).catch(() => {}); }, [on, time]);
  // Closed hours begin or end while the app is open.
  useEffect(() => {
    const wait = change ? change - Date.now() : -1;
    if (!on || wait < 0 || wait > 24 * 3600_000) return;
    const timer = setTimeout(() => { void syncLock().catch(() => {}); }, wait + 500);
    return () => clearTimeout(timer);
  }, [on, change]);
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
