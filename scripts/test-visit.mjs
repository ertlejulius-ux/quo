// node --test scripts/test-visit.mjs  (Node 22.18 or newer runs the TypeScript files as they are)
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { arrowPath, bubbleTop } from '../src/lib/guidePath.ts';
import { regionFor } from '../src/lib/mapRegion.ts';
import { lastWeek, pickPhotos, reviewDay, rowsFor } from '../src/lib/review.ts';
import { creditOf, OWN_QUEST, resultOf, viennaDay, viennaMidnight, waitAfter, withOwn, withVisits } from '../src/lib/visit.ts';

const visit = (next = {}) => ({ id: 'v1', at: '2027-01-20T14:00:00.000Z', questId: 'q1', title: 'Quest', minutes: 45, event: null, ...next });
const day = (next = {}) => ({
  date: '2027-01-20', city_id: 'graz', done: 0, max: 2, month: 3,
  cards: [{ kind: 'city', quest: { id: 'q1' }, done: false }, { kind: 'own', quest: { id: 'q2' }, done: false }],
  week: { goal: 3, done: 1, days: [{ date: '2027-01-19', done: 1 }, { date: '2027-01-20', done: 0 }] },
  time: [], rules: { minutes: 45 }, ...next,
});
const at = Date.parse('2027-01-20T14:05:00Z');

test('midnight in Vienna, winter, summer and both changes', () => {
  assert.equal(new Date(viennaMidnight('2027-01-21')).toISOString(), '2027-01-20T23:00:00.000Z');
  assert.equal(new Date(viennaMidnight('2027-07-21')).toISOString(), '2027-07-20T22:00:00.000Z');
  assert.equal(new Date(viennaMidnight('2027-03-28')).toISOString(), '2027-03-27T23:00:00.000Z');
  assert.equal(new Date(viennaMidnight('2027-03-29')).toISOString(), '2027-03-28T22:00:00.000Z');
  assert.equal(new Date(viennaMidnight('2027-10-31')).toISOString(), '2027-10-30T22:00:00.000Z');
  assert.equal(new Date(viennaMidnight('2027-11-01')).toISOString(), '2027-10-31T23:00:00.000Z');
});

test('a quest opens the apps from now until midnight', () => {
  assert.deepEqual(creditOf(visit()), { id: 'v1', source: 'quest', minutes: 45, starts_at: '2027-01-20T14:00:00.000Z', ends_at: '2027-01-20T23:00:00.000Z' });
});

test('an event opens them when it is over, until the end of the next day', () => {
  const event = { startsAt: '2027-01-20T18:00:00.000Z', endsAt: '2027-01-20T21:00:00.000Z' };
  const known = creditOf(visit({ questId: null, event }));
  assert.deepEqual([known.starts_at, known.ends_at], ['2027-01-20T21:00:00.000Z', '2027-01-21T23:00:00.000Z']);
  assert.equal(creditOf(visit({ questId: null, event: { ...event, endsAt: null } })).starts_at, '2027-01-20T20:00:00.000Z');
});

test('a waiting quest counts for the card, the day, the week, the month and the time', () => {
  const after = withVisits(day(), [visit()], at);
  assert.deepEqual([after.cards[0].done, after.cards[1].done, after.done, after.month, after.week.done, after.week.days[1].done], [true, false, 1, 4, 2, 1]);
  assert.equal(after.time[0].id, 'v1');
  assert.equal(resultOf(visit(), after).done, 1);
});

test('the same quest never counts twice', () => {
  const known = day({ done: 1, time: [creditOf(visit())], cards: [{ kind: 'city', quest: { id: 'q1' }, done: true }] });
  assert.equal(withVisits(known, [visit()], at), known);
  const twice = withVisits(day(), [visit(), visit({ id: 'v2' })], at);
  assert.deepEqual([twice.done, twice.week.done], [1, 2]);
});

test('a quest from yesterday changes the week only', () => {
  const after = withVisits(day(), [visit({ at: '2027-01-19T14:00:00.000Z' })], at);
  assert.deepEqual([after.done, after.cards[0].done, after.week.done, after.month, after.time.length], [0, false, 2, 3, 0]);
});

test('waiting gets longer and stops at a minute', () => {
  assert.deepEqual([1, 2, 3, 4, 50].map(waitAfter), [5000, 15000, 30000, 60000, 60000]);
});

test('the text of the guide stays on the screen and never covers small things', () => {
  for (const [width, height] of [[320, 568], [375, 667], [393, 852], [430, 932], [412, 915]]) {
    for (const hole of [
      { x: 12, y: 60, right: width - 12, bottom: 130 }, // week
      { x: width - 60, y: 50, right: width - 10, bottom: 100 }, // profile
      { x: width / 2, y: height - 80, right: width / 2 + 60, bottom: height - 30 }, // tab
    ]) {
      const tall = 210;
      const { top, above } = bubbleTop({ hole, tall, height, safeTop: 30, safeBottom: 20 });
      assert.ok(top >= 30 && top + tall <= height - 20);
      assert.ok(above ? top + tall < hole.y : top > hole.bottom);
      const arrow = arrowPath({ hole, above, edge: above ? top + tall : top, width });
      assert.ok(arrow && !/NaN/.test(arrow.line + arrow.head));
    }
  }
});

test('the map shows every place of friends, however far apart', () => {
  assert.equal(regionFor([]), null);
  const graz = { latitude: 47.07, longitude: 15.44 };
  const berlin = { latitude: 52.52, longitude: 13.4 };
  assert.equal(regionFor([graz]).latitudeDelta, 0.04);
  const r = regionFor([graz, berlin]);
  for (const p of [graz, berlin]) {
    assert.ok(Math.abs(p.latitude - r.latitude) < r.latitudeDelta / 2);
    assert.ok(Math.abs(p.longitude - r.longitude) < r.longitudeDelta / 2);
  }
});

test('the week in photos: Sunday and Monday, at most six photos, first and last included', () => {
  const at = (s) => viennaDay(Date.parse(s));
  assert.equal(reviewDay(at('2026-12-20T10:00Z')), 'sunday');
  assert.equal(reviewDay(at('2026-12-20T23:30Z')), 'monday'); // half past midnight in Vienna
  assert.equal(reviewDay(at('2026-12-22T10:00Z')), null);
  assert.equal(lastWeek(at('2026-12-21T10:00Z')), '2026-12-14');
  assert.deepEqual(pickPhotos([1, 2, 3]), [1, 2, 3]);
  const picked = pickPhotos(Array.from({ length: 14 }, (_, i) => i));
  assert.equal(new Set(picked).size, 6);
  assert.deepEqual([picked[0], picked[5]], [0, 13]);
  for (let n = 1; n <= 6; n++) assert.equal(rowsFor(n).reduce((a, b) => a + b, 0), n);
});

test('a quest someone made up: planned first, then done, and it counts', () => {
  const own = { day: '2027-01-20', title: 'Kaffee' };
  const planned = withOwn(day(), own);
  assert.deepEqual([planned.cards[0].kind, planned.cards[0].done, planned.cards.length, planned.done], ['mine', false, 3, 0]);
  assert.equal(withOwn(day({ date: '2027-01-21' }), own).cards.length, 2); // only on its day
  assert.equal(withOwn(day(), undefined).cards.length, 2);
  const after = withVisits(day(), [visit({ questId: OWN_QUEST, title: 'Kaffee' })], at);
  assert.deepEqual([after.cards.length, after.cards[2].done, after.cards[2].quest.title, after.done, after.week.done], [3, true, 'Kaffee', 1, 2]);
  // Two of them on one day are two quests.
  assert.equal(withVisits(day(), [visit({ questId: OWN_QUEST }), visit({ id: 'v2', questId: OWN_QUEST })], at).done, 2);
});
