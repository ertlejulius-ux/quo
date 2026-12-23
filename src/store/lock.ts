import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { TimeCredit } from '@/api/choices';
import * as phone from '@/lib/lock/phone';
import { type Credit, emptyLock, type LockState, minutesLeft, nextMidnight, plan } from '@/lib/lock/plan';

export const { lockSupported } = phone;

type LockStore = {
  on: boolean;
  allowed: boolean; // Screen Time access. Can be taken away in the iPhone settings.
  open: boolean; // the chosen apps are open right now
  left: number; // minutes left, in the steps iOS reports
  count: phone.AppCount;
  credits: Credit[]; // last known, so the lock also works without internet
  state: LockState;
};

const off = { on: false, allowed: true, open: false, left: 0, credits: [], state: emptyLock };

// The app lock on this phone. Whether someone wants it is also saved in their rules,
// but only this phone knows the apps.
export const useLockStore = create<LockStore>()(
  persist((): LockStore => ({ ...off, count: { apps: 0, groups: 0, sites: 0 } }), {
    name: 'quo-lock',
    storage: createJSONStorage(() => AsyncStorage),
  }),
);

const get = useLockStore.getState;
const set = useLockStore.setState;

// ---------- One thing at a time ----------

const loaded = new Promise<void>((resolve) => {
  if (useLockStore.persist.hasHydrated()) resolve();
  else useLockStore.persist.onFinishHydration(() => resolve());
});
let queue: Promise<unknown> = loaded;
function inTurn(job: () => Promise<void> | void): Promise<void> {
  if (!lockSupported) return Promise.resolve();
  const next = queue.then(job);
  queue = next.catch((e) => { if (__DEV__) console.warn('App lock', e); });
  return next;
}

async function run(fresh = false) {
  if (!get().on) return;
  const allowed = await phone.isAllowed();
  if (!allowed) {
    set({ allowed });
    return;
  }
  const now = Date.now();
  const fired = phone.fired();
  const next = plan(get().state, get().credits, fired, now, fresh);
  next.stop.forEach(phone.unwatch);
  let { session, upcoming } = next.state;
  for (const s of next.start) {
    try {
      await phone.watch(s);
    } catch {
      // Without a watch the time still counts, but by the clock the next time the app opens.
      if (session === s) session = { ...s, byClock: true, end: Math.min(s.end, now + s.minutes * 60_000) };
      else upcoming = upcoming.filter((u) => u !== s);
    }
  }
  const state = { ...next.state, session, upcoming };
  set({ allowed, state, open: next.open, left: minutesLeft(state, fired, now) });
  if (next.open) phone.openApps();
  else phone.closeApps(fresh);
}

// ---------- What the app calls ----------

// After every change of the earned time, and whenever the app opens.
export const syncLock = (time?: TimeCredit[]) => inTurn(() => {
  if (time) {
    set({
      credits: time.flatMap((c) => (c.id ? [{ id: c.id, minutes: c.minutes, start: Date.parse(c.starts_at), end: Date.parse(c.ends_at) }] : [])),
    });
  }
  return run();
});

export const refreshShield = () => inTurn(async () => {
  phone.writeShield((await Notifications.getPermissionsAsync()).granted);
});

export const turnLockOn = () => inTurn(async () => {
  const count = phone.chosenCount();
  if (!phone.total(count)) return;
  phone.writeShield((await Notifications.getPermissionsAsync()).granted);
  phone.release();
  set({ on: true, count, state: { ...emptyLock, used: get().state.used } });
  await run(true);
});

export const turnLockOff = () => inTurn(() => {
  if (!get().on) return;
  set(off);
  phone.release();
});

// The sentence was typed: open until midnight, tomorrow everything is as before.
export const openUntilMidnight = () => inTurn(async () => {
  if (!get().on) return;
  const now = Date.now();
  const pause = { name: `p${now.toString(36)}`, until: nextMidnight(now) };
  await phone.watchPause(pause.name, pause.until);
  set({ state: { ...get().state, pause } });
  await run();
});

export const lockAgain = () => inTurn(async () => {
  const { state } = get();
  if (!state.pause) return;
  phone.unwatch(state.pause.name);
  set({ state: { ...state, pause: null } });
  await run();
});

// Takes over what was ticked in the list. A running time goes on with the new apps.
export const saveChosenApps = () => inTurn(async () => {
  set({ count: phone.keepDraft() });
  await run(true);
});
