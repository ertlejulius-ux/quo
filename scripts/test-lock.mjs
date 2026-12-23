// node scripts/test-lock.mjs  (Node 22.18 or newer runs the TypeScript file as it is)
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { earliest, emptyLock, minutesLeft, nextMidnight, plan, steps, watchEnd } from '../src/lib/lock/plan.ts';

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
