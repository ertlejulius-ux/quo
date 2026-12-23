import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { TimeCredit } from '@/api/choices';
import * as phone from '@/lib/lock/phone';
import { type Block, changeTimes, closedUntil, nextChange, noBlock, spans, type Times } from '@/lib/lock/block';
import { type Credit, emptyLock, HORIZON, type LockState, minutesLeft, nextMidnight, plan } from '@/lib/lock/plan';

export const { lockSupported } = phone;

type LockStore = {
  owner?: string; // whose lock this is
  clock?: { offset: number; at: number }; // time zone and time of the last look
  on: boolean;
  allowed: boolean; // Screen Time access. Can be taken away in the iPhone settings.
  open: boolean; // the chosen apps are open right now
  left: number; // minutes left, in the steps iOS reports
  count: phone.AppCount;
  credits: Credit[]; // last known, so the lock also works without internet
  state: LockState;
  block: Block; // fixed hours and "closed completely"
  shutUntil: number | null; // closed by that right now, until when
  change: number | null; // when that changes next
};

const off = { on: false, allowed: true, open: false, left: 0, credits: [], state: emptyLock, shutUntil: null, change: null };

// The app lock on this phone. Whether someone wants it is also saved in their rules,
// but only this phone knows the apps.
export const useLockStore = create<LockStore>()(
  persist((): LockStore => ({ ...off, count: { apps: 0, groups: 0, sites: 0 }, block: noBlock }), {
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
  const { block, state: before, clock } = get();
  const closed = spans(block, now, now + HORIZON);
  // Another time zone or the clock put back: the watches run on the old time, start them anew.
  const offset = new Date(now).getTimezoneOffset();
  if (clock && (clock.offset !== offset || now < clock.at - 5 * 60_000)) fresh = true;
  // A wall the phone took away (time used up) is built again when there is new time.
  const there = new Set(phone.activities());
  const next = plan({ ...before, walls: (before.walls ?? []).filter((w) => there.has(w.name)) }, get().credits, fired, now, fresh, closed);
  next.stop.forEach(phone.unwatch);
  let { session, upcoming, walls = [] } = next.state;
  for (const s of next.start) {
    if (s.after && !(session?.name === s.after && !session.byClock)) {
      upcoming = upcoming.filter((u) => u !== s);
      continue;
    }
    try {
      await phone.watch(s);
    } catch {
      // Without a watch the time still counts, but by the clock the next time the app opens.
      if (session === s) session = { ...s, byClock: true, end: Math.min(s.end, now + s.minutes * 60_000) };
      else upcoming = upcoming.filter((u) => u !== s);
    }
  }
  for (const w of next.build) {
    try {
      await phone.buildWall(w);
    } catch {
      walls = walls.filter((x) => x !== w); // tried again the next time the app opens
    }
  }
  const state = { ...next.state, session, upcoming, walls };
  phone.arm(state, closed);
  set({
    allowed, state, open: next.open, left: minutesLeft(state, fired, now), clock: { offset, at: now },
    shutUntil: state.pause ? null : closedUntil(block, now), change: nextChange(block, now),
  });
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
  // What was used stays used, also when the lock is switched on again today.
  const now = Date.now();
  const { state, credits, block } = get();
  const { used } = plan({ ...state, pause: { name: 'off', until: now + 1 } }, credits, phone.fired(), now).state;
  set({ ...off, credits, state: { ...emptyLock, used }, block: { ...block, until: null } });
  phone.release();
});

// Another account on this phone starts without the apps and hours of the one before.
export const ownLock = (userId: string) => inTurn(() => {
  const { owner } = get();
  if (owner === userId) return;
  if (owner) {
    set({ ...off, count: { apps: 0, groups: 0, sites: 0 }, block: noBlock });
    phone.release();
    phone.forgetApps();
  }
  set({ owner: userId });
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

// ---------- Closed no matter how much time is left ----------

export const closeCompletely = (until: number) => inTurn(async () => {
  if (!get().on) return;
  const { state, block } = get();
  if (state.pause) phone.unwatch(state.pause.name);
  set({ block: { ...block, until }, state: { ...state, pause: null } });
  await run();
});

// Only after the sentence.
export const endClosed = () => inTurn(async () => {
  set({ block: { ...get().block, until: null } });
  await run();
});

export const setTimes = (times: Times | null) => inTurn(async () => {
  set({ block: changeTimes(get().block, times, Date.now()) });
  await run();
});
