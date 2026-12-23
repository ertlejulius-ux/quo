// When the apps stay closed no matter how much time someone has: fixed hours on chosen
// weekdays, and "closed completely" until a day. Plain calculations on the phone's own clock.
// Tested by scripts/test-lock.mjs.

const DAY_MINUTES = 1440;
const WEEK = 7 * DAY_MINUTES;
const STEP = 15;

export type Times = { from: number; to: number; days: number[] }; // minutes since midnight; 1 is Monday, the day it starts
export type Block = {
  until: number | null; // closed completely until then
  times: Times | null;
  old: { times: Times; until: number }[]; // softer hours count from tomorrow: until midnight the old ones stay
};
export type Span = { from: number; to: number };

export const noBlock: Block = { until: null, times: null, old: [] };

const midnight = (now: number, days: number) => {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
};

// The hours of one plan between two moments. An end before the start is on the next day.
function hours(times: Times, start: number, end: number): Span[] {
  const list: Span[] = [];
  for (let i = -1; midnight(start, i) < end; i++) {
    const day = new Date(midnight(start, i));
    // The same start and end means nothing, not a whole day: nobody locks themselves out for good.
    if (times.from === times.to || !times.days.includes(day.getDay() || 7)) continue;
    const at = (minutes: number, plus: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + plus, 0, minutes).getTime();
    list.push({ from: at(times.from, 0), to: at(times.to, times.to <= times.from ? 1 : 0) });
  }
  return list;
}

// Everything that is closed between two moments, in order. What touches is one piece.
export function spans(block: Block, start: number, end: number): Span[] {
  const all = [
    ...(block.until ? [{ from: 0, to: block.until }] : []),
    ...(block.times ? hours(block.times, start, end) : []),
    ...block.old.flatMap((o) => hours(o.times, start, end).map((s) => ({ from: s.from, to: Math.min(s.to, o.until) }))),
  ].filter((s) => s.from < s.to && s.to > start && s.from < end).sort((a, b) => a.from - b.from);
  const list: Span[] = [];
  for (const s of all) {
    const last = list.at(-1);
    if (last && s.from <= last.to) last.to = Math.max(last.to, s.to);
    else list.push({ ...s });
  }
  return list;
}

// Closed right now: until when? Looks nine days ahead, so pieces that touch count as one.
export function closedUntil(block: Block, now: number): number | null {
  const [first] = spans(block, now, now + 9 * DAY_MINUTES * 60_000);
  return first && first.from <= now ? first.to : null;
}

// The next moment something starts or ends, to look again while the app is open.
export function nextChange(block: Block, now: number): number | null {
  const [first] = spans(block, now, now + 9 * DAY_MINUTES * 60_000);
  return !first ? null : first.from > now ? first.from : first.to;
}

const closedAt = (times: Times | null, minute: number) => !!times && times.days.some((day) => {
  const from = (day - 1) * DAY_MINUTES + times.from;
  const length = (times.to - times.from + DAY_MINUTES) % DAY_MINUTES;
  return (minute - from + WEEK) % WEEK < length;
});

// Is any part of the week open that was closed before?
export function softer(before: Times | null, after: Times | null) {
  if (!before) return false;
  for (let m = 0; m < WEEK; m += STEP) if (closedAt(before, m) && !closedAt(after, m)) return true;
  return false;
}

// Stricter hours count at once, softer ones from tomorrow.
export function changeTimes(block: Block, times: Times | null, now: number): Block {
  const old = block.old.filter((o) => o.until > now);
  return {
    ...block, times,
    old: block.times && softer(block.times, times) ? [...old, { times: block.times, until: midnight(now, 1) }] : old,
  };
}

// "Until tomorrow" is 1: closed for the rest of today.
export const closedFor = (now: number, days: number) => midnight(now, days);
