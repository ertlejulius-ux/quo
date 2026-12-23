// node scripts/test-lock.mjs  (Node 22.18 or newer runs the TypeScript file as it is)
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { changeTimes, closedFor, closedUntil, nextChange, noBlock, softer, spans } from '../src/lib/lock/block.ts';
import { earliest, emptyLock, minutesLeft, nextMidnight, plan, steps, warnAt, watchEnd } from '../src/lib/lock/plan.ts';

const MIN = 60_000;
const T = Date.parse('2027-01-20T14:00:00Z');
const night = T + 9 * 60 * MIN;
const credit = (id, minutes, start = T, end = night) => ({ id, minutes, start, end });
const hit = (s, minutes, at) => ({ activity: s.name, minutes, at });
const run = (state, credits, fired = [], now = T) => plan(state, credits, fired, now);

test('no credit: closed, nothing to watch', () => {
  const p = run(emptyLock, []);
  assert.deepEqual([p.open, p.start, p.stop], [false, [], []]);
});

test('zero minutes never open the apps', () => {
  assert.equal(run(emptyLock, [credit('a', 0)]).open, false);
});

test('a quest opens the apps, a second look changes nothing', () => {
  const a = run(emptyLock, [credit('a', 45)]);
  assert.equal(a.open, true);
  assert.equal(a.start.length, 1);
  assert.equal(steps(a.start[0]).at(-1), 45);
  const b = run(a.state, [credit('a', 45)], [hit(a.start[0], 10, T + 20 * MIN)], T + 30 * MIN);
  assert.deepEqual([b.open, b.start, b.stop], [true, [], []]);
  assert.equal(minutesLeft(b.state, [hit(a.start[0], 10, T + 20 * MIN)], T + 30 * MIN), 35);
});

test('used up: closed and it stays closed', () => {
  const a = run(emptyLock, [credit('a', 45)]);
  const s = a.start[0];
  const b = run(a.state, [credit('a', 45)], [hit(s, 45, T + 60 * MIN)], T + 61 * MIN);
  assert.equal(b.open, false);
  assert.deepEqual(b.stop, [s.name]);
  assert.equal(b.state.used.a, 45);
  const c = run(b.state, [credit('a', 45)], [], T + 90 * MIN);
  assert.deepEqual([c.open, c.start, c.stop], [false, [], []]);
});

test('second quest adds to what is left', () => {
  const a = run(emptyLock, [credit('a', 45)]);
  const b = run(a.state, [credit('a', 45), credit('b', 45)], [hit(a.start[0], 20, T + 40 * MIN)], T + 41 * MIN);
  assert.equal(b.start[0].minutes, 70);
  assert.deepEqual(b.start[0].shares.map((x) => x.id), ['a', 'b']);
  const c = run(b.state, [credit('a', 45), credit('b', 45)], [hit(b.start[0], 30, T + 80 * MIN)], T + 81 * MIN);
  assert.equal(c.start.length, 0);
});

test('an event opens later and has its own watch', () => {
  const e = credit('e-1', 30, T + 120 * MIN, night + 20 * 60 * MIN);
  const a = run(emptyLock, [e]);
  assert.equal(a.open, false);
  assert.equal(a.start.length, 1);
  assert.ok(!a.start[0].name.includes('_') && !a.start[0].name.includes('-'));
  const b = run(a.state, [e], [], T + 60 * MIN);
  assert.deepEqual([b.start, b.stop], [[], []]);
  const c = run(b.state, [e], [], T + 130 * MIN);
  assert.equal(c.open, true);
  assert.deepEqual([c.start, c.stop], [[], []]);
  assert.equal(c.state.session.name, a.start[0].name);
  assert.equal(c.state.upcoming.length, 0);
});

test('an event joins time that is still running', () => {
  const q = credit('q', 45);
  const e = credit('e', 30, T + 120 * MIN, night + 1200 * MIN);
  const a = run(emptyLock, [q, e]);
  assert.equal(a.start.length, 2);
  const b = run(a.state, [q, e], [hit(a.state.session, 10, T + 50 * MIN)], T + 130 * MIN);
  assert.equal(b.start[0].minutes, 65);
  assert.equal(b.stop.length, 2);
  // The quest runs out at midnight, the rest of the event stays.
  const c = run(b.state, [e], [hit(b.start[0], 45, T + 200 * MIN)], night + MIN);
  assert.equal(c.open, true);
  assert.equal(c.start[0].minutes, 20); // 35 of the quest and 10 of the event are used
});

test('midnight closes', () => {
  const a = run(emptyLock, [credit('a', 45)]);
  const b = run(a.state, [credit('a', 45)], [], night + 1);
  assert.equal(b.open, false);
  assert.deepEqual(run(a.state, [], [], night + 1).stop, [a.start[0].name]);
});

test('iOS reports too early: count again, then use the clock', () => {
  const c = [credit('a', 45)];
  const a = run(emptyLock, c);
  const b = run(a.state, c, [hit(a.start[0], 45, T + 1000)], T + 2000);
  assert.equal(b.open, true);
  assert.equal(b.start[0].minutes, 45);
  assert.equal(b.start[0].byClock, false);
  const d = run(b.state, c, [hit(b.start[0], 45, T + 3000)], T + 4000);
  assert.equal(d.start[0].byClock, true);
  assert.deepEqual(steps(d.start[0]), []);
  assert.equal(minutesLeft(d.state, [], T + 4000 + 15 * MIN), 30);
  const e = run(d.state, c, [], T + 4000 + 46 * MIN);
  assert.equal(e.open, false);
  assert.equal(e.state.used.a, 45);
});

test('early steps alone do not count', () => {
  const a = run(emptyLock, [credit('a', 45)]);
  assert.equal(minutesLeft(a.state, [hit(a.start[0], 20, T + 1000)], T + 2000), 45);
});

test('the sentence opens until midnight and keeps the minutes', () => {
  const c = [credit('a', 45)];
  const a = run(emptyLock, c);
  const paused = { ...a.state, pause: { name: 'p1', until: night } };
  const b = run(paused, c, [hit(a.start[0], 10, T + 30 * MIN)], T + 31 * MIN);
  assert.equal(b.open, true);
  assert.deepEqual([b.state.session, b.start], [null, []]);
  assert.equal(b.state.used.a, 10);
  const d = run(b.state, [], [], night + 1);
  assert.equal(d.open, false);
  assert.deepEqual(d.stop, ['p1']);
  assert.equal(d.state.pause, null);
});

test('locking again before midnight gives the rest back', () => {
  const c = [credit('a', 45)];
  const b = run({ ...emptyLock, used: { a: 10 }, pause: null }, c);
  assert.equal(b.start[0].minutes, 35);
});

test('other apps: the watches start anew with what is left', () => {
  const c = [credit('a', 45), credit('e', 30, T + 120 * MIN)];
  const a = run(emptyLock, c);
  const b = plan(a.state, c, [hit(a.state.session, 10, T + 30 * MIN)], T + 31 * MIN, true);
  assert.equal(b.stop.length, 2);
  assert.deepEqual(b.start.map((s) => s.minutes), [35, 30]);
  assert.equal(new Set([...b.start, ...a.start].map((s) => s.name)).size, 4);
});

test('a deleted credit (admin reset) stops the watch and is forgotten', () => {
  const a = run({ ...emptyLock, used: { a: 5 } }, [credit('a', 45)]);
  const b = run(a.state, [], [], T + MIN);
  assert.deepEqual([b.open, b.state.used], [false, {}]);
});

test('every length from 5 to 240 minutes has at most 24 steps and ends exactly', () => {
  for (let minutes = 5; minutes <= 240; minutes += 5) {
    const s = run(emptyLock, [credit('a', minutes)]).start[0];
    const list = steps(s);
    assert.ok(list.length <= 24, `${minutes}`);
    assert.equal(list.at(-1), minutes);
    assert.equal(new Set(list).size, list.length);
    assert.ok(earliest(s, minutes) < T + minutes * MIN);
  }
});

test('a watch is never shorter than 15 minutes, midnight is the next one', () => {
  assert.equal(watchEnd(T, T + 5 * MIN), T + 15 * MIN);
  const m = nextMidnight(T);
  assert.ok(m > T && m - T <= 24 * 60 * MIN);
  assert.equal(new Date(m).getHours(), 0);
});

// ---------- Closed hours ----------

const at = (day, hour, minute = 0) => new Date(2027, 0, day, hour, minute).getTime(); // 18 January 2027 is a Monday
const NIGHT = { from: 22 * 60, to: 8 * 60, days: [7, 1, 2, 3, 4] };
const UNI = { from: 8 * 60, to: 16 * 60, days: [1, 2, 3, 4, 5] };
const only = (times) => ({ ...noBlock, times });
const look = (block, state, credits, fired, now) => plan(state, credits, fired, now, false, spans(block, now, now + 4 * 86400_000));
const today = (id, minutes, from) => credit(id, minutes, from, at(21, 0)); // Wednesday the 20th

test('fixed hours: over midnight, only on the chosen days', () => {
  const b = only(NIGHT);
  assert.equal(closedUntil(b, at(20, 21, 59)), null);
  assert.equal(closedUntil(b, at(20, 22)), at(21, 8));
  assert.equal(closedUntil(b, at(21, 7, 59)), at(21, 8));
  assert.equal(closedUntil(b, at(21, 8)), null);
  assert.equal(closedUntil(b, at(22, 23)), null); // Friday evening
  assert.equal(closedUntil(b, at(24, 23)), at(25, 8)); // Sunday evening
  assert.equal(nextChange(b, at(22, 23)), at(24, 22));
  assert.equal(nextChange(noBlock, at(22, 23)), null);
});

test('closed completely goes on into the fixed hours', () => {
  assert.equal(closedUntil({ ...only({ ...NIGHT, from: 0 }), until: at(21, 0) }, at(20, 12)), at(21, 8));
  assert.equal(closedFor(at(20, 23, 50), 1), at(21, 0));
});

test('softer hours count from tomorrow, stricter ones at once', () => {
  assert.equal(softer(NIGHT, { ...NIGHT, from: 21 * 60 }), false);
  assert.equal(softer(NIGHT, { ...NIGHT, to: 7 * 60 }), true);
  assert.equal(softer(NIGHT, null), true);
  assert.equal(softer(null, NIGHT), false);
  const now = at(20, 12);
  const gone = changeTimes(only(UNI), null, now);
  assert.equal(closedUntil(gone, now), at(20, 16));
  assert.equal(closedUntil(gone, at(21, 12)), null);
  const more = changeTimes(only(UNI), { ...UNI, to: 18 * 60 }, now);
  assert.deepEqual(more.old, []);
  assert.equal(closedUntil(more, now), at(20, 18));
  // Taken away in two steps: the first hours still count today.
  const twice = changeTimes(changeTimes(only(UNI), { ...UNI, to: 10 * 60 }, now), null, now);
  assert.equal(closedUntil(twice, now), at(20, 16));
});

test('time earned before the lecture: shut at 8, open again at 16', () => {
  const c = [today('a', 45, at(20, 7))];
  const p = look(only(UNI), emptyLock, c, [], at(20, 7));
  assert.equal(p.open, true);
  assert.deepEqual(p.build.map((w) => [w.from, w.to, w.reopen]), [[at(20, 8), at(20, 16), false], [at(20, 8), at(20, 16), true]]);
  const during = look(only(UNI), p.state, c, [], at(20, 12));
  assert.deepEqual([during.open, during.start, during.stop, during.build], [false, [], [], []]);
  const after = look(only(UNI), during.state, c, [], at(20, 16, 1));
  assert.deepEqual([after.open, after.start, after.build], [true, [], []]);
  assert.deepEqual(after.stop, p.build.map((w) => w.name));
});

test('used up before the lecture: nothing opens afterwards', () => {
  const c = [today('a', 45, at(20, 7))];
  const p = look(only(UNI), emptyLock, c, [], at(20, 7));
  const s = p.start[0];
  const b = look(only(UNI), p.state, c, [hit(s, 45, at(20, 7, 50))], at(20, 7, 51));
  assert.deepEqual([b.open, b.state.walls], [false, []]);
  assert.deepEqual(b.stop.sort(), [s.name, ...p.build.map((w) => w.name)].sort());
});

test('a quest during the closed hours keeps its time for later', () => {
  const c = [today('a', 45, at(20, 12))];
  const p = look(only(UNI), emptyLock, c, [], at(20, 12));
  assert.equal(p.open, false);
  assert.equal(p.start.length, 1);
  assert.deepEqual(p.build.map((w) => w.reopen), [true]);
  assert.equal(minutesLeft(p.state, [], at(20, 12)), 45);
});

test('the night closes and does not open again: the time ends at midnight', () => {
  const c = [today('a', 45, at(20, 18))];
  const p = look(only(NIGHT), emptyLock, c, [], at(20, 18));
  assert.equal(p.open, true);
  assert.deepEqual(p.build.map((w) => [w.from, w.reopen]), [[at(20, 22), false]]);
});

test('closed completely: nothing opens, also not by a quest', () => {
  const b = { ...noBlock, until: closedFor(at(20, 12), 1) };
  const c = [today('a', 45, at(20, 9))];
  const before = look(noBlock, emptyLock, c, [], at(20, 9));
  const p = look(b, before.state, c, [], at(20, 12));
  assert.deepEqual([p.open, p.build], [false, []]);
  // Ended with the sentence: the rest is still there.
  assert.equal(look(noBlock, p.state, c, [], at(20, 13)).open, true);
});

test('an event that ends during the closed hours opens after them', () => {
  const e = credit('e', 30, at(20, 14), at(22, 0));
  const p = look(only(UNI), emptyLock, [e], [], at(20, 10));
  assert.deepEqual(p.build.map((w) => [w.from, w.reopen]), [[at(20, 8), true], [at(21, 8), false], [at(21, 8), true]]);
  const later = look(only(UNI), p.state, [e], [], at(20, 15));
  assert.equal(later.open, false);
  assert.equal(later.state.session.name, p.start[0].name);
  assert.equal(look(only(UNI), later.state, [e], [], at(20, 16, 5)).open, true);
});

test('counted by the clock: stops at the closed hours and starts again after them', () => {
  const c = [today('a', 45, at(20, 7, 40))];
  const clock = { ...emptyLock, session: { name: 's1', shares: [{ id: 'a', minutes: 45 }], from: at(20, 7, 40), end: at(20, 8), minutes: 45, byClock: true, tries: 2 } };
  const p = look(only(UNI), clock, c, [], at(20, 8, 1));
  assert.deepEqual([p.open, p.state.session, p.state.used.a], [false, null, 21]);
  const b = look(only(UNI), p.state, c, [], at(20, 16, 1));
  assert.equal(b.open, true);
  assert.equal(b.start[0].minutes, 24);
});

test('the sentence opens also during closed hours', () => {
  const p = look(only(UNI), { ...emptyLock, pause: { name: 'p', until: at(21, 0) } }, [], [], at(20, 12));
  assert.equal(p.open, true);
});

test('fewer minutes count for the time of today, too', () => {
  const a = run(emptyLock, [credit('a', 45), credit('e', 45, T + 120 * MIN)]);
  const fired = [hit(a.state.session, 10, T + 30 * MIN)];
  const less = run(a.state, [credit('a', 30), credit('e', 30, T + 120 * MIN)], fired, T + 31 * MIN);
  assert.equal(less.open, true);
  assert.deepEqual(less.start.map((s) => s.minutes), [20, 30]);
  const none = run(a.state, [credit('a', 0), credit('e', 0, T + 120 * MIN)], fired, T + 31 * MIN);
  assert.deepEqual([none.open, none.start, none.stop.length], [false, [], 2]);
});

test('five minutes before the end there is a notice', () => {
  const s = run(emptyLock, [credit('a', 45)]).start[0];
  assert.equal(warnAt(s), 40);
  assert.ok(steps(s).includes(40));
  assert.equal(warnAt(run(emptyLock, [credit('a', 5)]).start[0]), null);
});

test('state saved by an older version has no walls', () => {
  const { walls: _w, ...old } = emptyLock;
  assert.equal(run(old, [credit('a', 45)]).open, true);
});

// ---------- Quest and event time on one day ----------

const midnight = at(21, 0);
const eventTime = (from) => credit('e', 30, from, at(22, 0));

test('two watches at once: the same minutes are taken away only once', () => {
  const q = today('q', 60, at(20, 14));
  const a = look(noBlock, emptyLock, [q, eventTime(at(20, 16))], [], at(20, 14));
  const [questWatch, eventWatch] = a.start;
  const fired = [hit(questWatch, 9, at(20, 15)), hit(questWatch, 30, at(20, 16, 30)), hit(eventWatch, 20, at(20, 16, 30))];
  const b = look(noBlock, a.state, [q, eventTime(at(20, 16))], fired, at(20, 17));
  // 30 minutes in all, 20 of them after the event time started. Not 50.
  assert.deepEqual(b.state.used, { q: 30, e: 0 });
  assert.equal(b.state.session.minutes, 60);
});

test('at midnight the quest time ends and the event time goes on by itself', () => {
  const c = [today('q', 45, at(20, 14)), eventTime(at(20, 12))];
  const p = look(noBlock, emptyLock, c, [], at(20, 14));
  assert.deepEqual(p.start.map((s) => [s.from, s.end, s.minutes, !!s.after]),
    [[at(20, 14), midnight, 75, false], [midnight, at(22, 0), 30, true]]);
  const same = look(noBlock, p.state, c, [], at(20, 18));
  assert.deepEqual([same.start, same.stop], [[], []]);
  // Next morning: only what is left of the event time.
  const fired = [hit(p.start[0], 50, at(20, 20))];
  const next = look(noBlock, p.state, [eventTime(at(20, 12))], fired, at(21, 9));
  assert.equal(next.state.session.minutes, 25);
});

test('closed hours keep their closing when the time is used up', () => {
  const c = [today('a', 45, at(20, 7))];
  const p = look(only(UNI), emptyLock, c, [], at(20, 7));
  assert.deepEqual(p.build.map((w) => w.reopen), [false, true]);
  assert.notEqual(p.build[0].name, p.build[1].name);
});
