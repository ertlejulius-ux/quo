// The rules of the app lock as plain calculations, without anything from the phone.
// Tested by scripts/test-lock.mjs.
//
// iOS counts the minutes someone spends in the locked apps and tells us when a limit is
// reached. That happens in a small extension, also while the app is closed. So the app only
// plans: which limits to watch, and whether the apps are open right now.

import type { Span } from './block';

const MINUTE = 60_000;
const MIN_WATCH = 15 * MINUTE; // iOS refuses anything shorter
const MAX_STEPS = 23;
export const WARN = 5; // minutes before the end someone gets a notice

export type Credit = { id: string; minutes: number; start: number; end: number };

// One watch for one or more credits. `steps` are the minutes at which iOS reports back.
export type Session = {
  name: string; // no underscore: the package splits its keys there
  shares: { id: string; minutes: number }[]; // what ends first is used first
  from: number;
  end: number;
  minutes: number;
  byClock: boolean; // iOS counts wrong on this phone: use the clock instead
  tries: number;
};

// Closed hours while someone still has time. iOS closes the apps at the start and opens them
// again at the end, also when our app is not running. `reopen`: time is left for afterwards.
export type Wall = { name: string; from: number; to: number; reopen: boolean };

export type LockState = {
  used: Record<string, number>; // minutes per credit, from finished sessions
  session: Session | null;
  upcoming: Session[]; // events that end later
  pause: { name: string; until: number } | null; // opened with the sentence
  walls?: Wall[]; // missing: saved by an older version
};

export type Fired = { activity: string; minutes: number; at: number };

export const emptyLock: LockState = { used: {}, session: null, upcoming: [], pause: null, walls: [] };

export const warnAt = (session: Session) => (session.byClock || session.minutes <= WARN ? null : session.minutes - WARN);

export function steps(session: Session): number[] {
  if (session.byClock) return [];
  const size = Math.max(1, Math.ceil(session.minutes / MAX_STEPS));
  const list: number[] = [];
  for (let m = size; m < session.minutes; m += size) list.push(m);
  const warn = warnAt(session);
  if (warn && !list.includes(warn)) list.push(warn);
  return [...list, session.minutes].sort((a, b) => a - b);
}

// Nobody can use an app for 10 minutes in 3. iOS 26 sometimes reports a limit right at the start.
export const earliest = (session: Session, minutes: number) =>
  session.from + minutes * MINUTE - Math.min(MINUTE, minutes * MINUTE * 0.2);

export const watchEnd = (from: number, end: number) => Math.max(end, from + MIN_WATCH);

function usedIn(session: Session, fired: Fired[], now: number) {
  if (session.byClock) return Math.min(session.minutes, Math.max(0, Math.floor((now - session.from) / MINUTE)));
  return fired
    .filter((f) => f.activity === session.name && f.at >= earliest(session, f.minutes))
    .reduce((most, f) => Math.max(most, Math.min(f.minutes, session.minutes)), 0);
}

// The last limit came too early and will not come again: the apps would stay open.
const broken = (session: Session, fired: Fired[]) =>
  fired.some((f) => f.activity === session.name && f.minutes >= session.minutes && f.at < earliest(session, session.minutes));

const left = (used: LockState['used'], credit: Credit) => Math.max(0, credit.minutes - (used[credit.id] ?? 0));
const same = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

export type Plan = { state: LockState; stop: string[]; start: Session[]; build: Wall[]; open: boolean };

export const HORIZON = 4 * 24 * 60 * MINUTE; // no earned time lasts longer

// Hours that begin or end while someone has time. For the clock nothing opens again on its own.
function wallsFor(sessions: Session[], closed: Span[], now: number): Wall[] {
  return closed.flatMap(({ from, to }) => {
    const reopen = sessions.some((s) => !s.byClock && s.from < to && s.end > to);
    const closes = from > now && sessions.some((s) => s.from < from && s.end > from);
    return reopen || closes ? [{ name: `w${from.toString(36)}x${to.toString(36)}${reopen ? 'o' : 'c'}`, from, to, reopen }] : [];
  });
}

// `fresh`: other apps were chosen, so every watch starts anew with the time that is left.
// `closed`: hours in which nothing is open, from now on and in order (see block.ts).
export function plan(before: LockState, credits: Credit[], fired: Fired[], now: number, fresh = false, closed: Span[] = []): Plan {
  const stop: string[] = [];
  const start: Session[] = [];
  const known = new Set(credits.map((c) => c.id));
  const used = Object.fromEntries(Object.entries(before.used).filter(([id]) => known.has(id)));

  const walls = before.walls ?? [];
  const shut = !!closed[0] && closed[0].from <= now;

  let pause = before.pause;
  if (pause && pause.until <= now) {
    stop.push(pause.name);
    pause = null;
  }

  // An event that ended in the meantime opened the apps on its own.
  const running = [before.session, ...before.upcoming.filter((s) => s.from <= now)].filter((s): s is Session => !!s);
  let upcoming = before.upcoming.filter((s) => s.from > now);

  const active = () => credits.filter((c) => c.start <= now && c.end > now && left(used, c) > 0).sort((a, b) => a.end - b.end);
  const close = (session: Session) => {
    stop.push(session.name);
    let rest = usedIn(session, fired, now);
    for (const share of session.shares) {
      const take = Math.min(rest, share.minutes);
      if (known.has(share.id)) used[share.id] = (used[share.id] ?? 0) + take;
      rest -= take;
    }
  };

  if (pause) {
    [...running, ...upcoming].forEach(close);
    walls.forEach((w) => stop.push(w.name));
    return { state: { used, session: null, upcoming: [], pause, walls: [] }, stop, start, build: [], open: true };
  }

  // Fewer minutes were set in the rules: the watch would still count to the old number.
  const fits = (s: Session) => s.shares.every((x) => {
    const credit = credits.find((c) => c.id === x.id);
    return !!credit && left(used, credit) === x.minutes;
  });

  let session: Session | null = null;
  const [only] = running;
  if (!fresh && running.length === 1 && now < only.end && same(only.shares.map((x) => x.id), active().map((c) => c.id)) && fits(only) && !broken(only, fired)
    && !(only.byClock && shut)
    && usedIn(only, fired, now) < only.minutes) {
    session = only; // nothing changed: never restart the count without a reason
  } else {
    const wrong = running.some((s) => broken(s, fired));
    const tries = Math.max(0, ...running.map((s) => s.tries)) + (wrong ? 1 : 0);
    running.forEach(close);
    const open = active();
    const minutes = open.reduce((sum, c) => sum + left(used, c), 0);
    const byClock = tries >= 2;
    if (minutes > 0 && !(byClock && shut)) {
      const until = Math.min(Math.max(...open.map((c) => c.end)), byClock && closed[0] ? closed[0].from : Infinity);
      session = {
        name: `s${now.toString(36)}`, shares: open.map((c) => ({ id: c.id, minutes: left(used, c) })), from: now, minutes, byClock, tries,
        end: byClock ? Math.min(until, now + minutes * MINUTE) : until,
      };
      start.push(session);
    }
  }

  // Each event that is still running gets its own watch, so the apps open when it ends.
  const later = credits.filter((c) => c.start > now && left(used, c) > 0);
  upcoming.filter((s) => fresh || !later.some((c) => s.shares[0].id === c.id) || !fits(s)).forEach((s) => stop.push(s.name));
  upcoming = later.map((credit) => {
    const there = fresh ? undefined : upcoming.find((s) => s.shares[0].id === credit.id && fits(s));
    if (there) return there;
    const next: Session = {
      name: `f${credit.id.replace(/[^a-zA-Z0-9]/g, '')}x${now.toString(36)}`, shares: [{ id: credit.id, minutes: left(used, credit) }], from: credit.start, end: credit.end,
      minutes: left(used, credit), byClock: false, tries: 0,
    };
    start.push(next);
    return next;
  });

  const wanted = wallsFor([...(session ? [session] : []), ...upcoming], closed, now);
  walls.filter((w) => !wanted.some((x) => x.name === w.name)).forEach((w) => stop.push(w.name));
  const build = wanted.filter((w) => !walls.some((x) => x.name === w.name));
  return { state: { used, session, upcoming, pause: null, walls: wanted }, stop, start, build, open: !!session && !shut };
}

// Minutes left right now, for the screen. Counts in the steps iOS reports.
export function minutesLeft(state: LockState, fired: Fired[], now: number) {
  const s = state.session;
  return s && now < s.end ? Math.max(0, s.minutes - usedIn(s, fired, now)) : 0;
}

export const nextMidnight = (now: number) => {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
};
