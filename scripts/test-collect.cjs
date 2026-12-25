// node --test scripts/test-collect.cjs: what the server collector makes of the big sources.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const ts = require('typescript');
require.extensions['.ts'] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText, f);
const p = require('../supabase/functions/collect-events/parse.ts');

const now = Date.parse('2027-01-20T09:00:00Z'); // a Wednesday
const graz = (...list) => p.fromGraz(JSON.stringify(list), now);
const entry = (more) => ({ uid: 'a', title: 'Abend', start: '2027-01-21T20:00:00', end: null, category: 'Konzert', graz: true, ...more });

test('local times are read as Austrian time, summer and winter', () => {
  assert.equal(new Date(p.viennaTime('2027-01-21', '20:00')).toISOString(), '2027-01-21T19:00:00.000Z');
  assert.equal(new Date(p.viennaTime('2027-07-21', '20:00')).toISOString(), '2027-07-21T18:00:00.000Z');
});

test('Graz: kind, place and time', () => {
  const [a, b, c] = graz(entry({ venue: 'PPC', url: 'https://x.at/a' }), entry({ uid: 'b', category: 'DJing', start: '2027-01-22T00:00:00' }),
    entry({ uid: 'c', title: 'Punschstand am Lendplatz', category: null, categories: [] }));
  assert.deepEqual([a.kind, a.place, a.starts_at, a.day_only], ['music', 'PPC', '2027-01-21T19:00:00.000Z', false]);
  assert.deepEqual([b.kind, b.day_only], ['party', true]);
  assert.equal(c.kind, 'market');
});

test('Graz: nothing for children, nothing called off, nothing past, not outside Graz', () => {
  assert.equal(graz(
    entry({ title: 'Kindertheater: Der Räuber' }), entry({ category: 'Kindertheater' }), entry({ title: 'Treffpunkt Eltern' }),
    entry({ title: 'ABGESAGT: Konzert' }), entry({ start: '2027-01-19T20:00:00' }), entry({ graz: false }), entry({ start: '2027-03-30T20:00:00' }),
  ).length, 0);
});

test('Graz: a night into the morning is one entry, a festival one per day, an exhibition one', () => {
  const night = graz(entry({ category: 'DJing', start: '2027-01-21T22:00:00', end: '2027-01-22T04:00:00' }));
  assert.equal(night.length, 1);
  assert.equal(night[0].ends_at, '2027-01-22T03:00:00.000Z');
  assert.equal(graz(entry({ start: '2027-01-22T10:00:00', end: '2027-01-24T18:00:00' })).length, 3);
  const long = graz(entry({ title: 'Schau', category: 'Ausstellung', start: '2027-01-01T10:00:00', end: '2027-04-01T18:00:00' }));
  assert.equal(long.length, 1);
  assert.equal(long[0].starts_at.slice(0, 10), '2027-01-20');
});

test('Vienna: the list with raw line breaks, then the dates of one event', () => {
  const list = p.wienList('{"features": [{"properties": {"id": "1", "title": "Silvester<span>pfad</span> &amp; mehr", "description": "Ein\nAbend", "url": "https://www.wien.gv.at/veranstaltungen/x"}}, {"properties": {"id": "2", "title": "Kinderfasching", "url": "https://www.wien.gv.at/veranstaltungen/y"}}]}');
  assert.equal(list.length, 1);
  assert.equal(list[0].title, 'Silvesterpfad & mehr');
  const rows = p.wienDetail(JSON.stringify({ geo: { properties: { Name: 'Rathausplatz' } }, hours: { 0: {
    0: { date: '2027-01-21', from: '14:00:00', to: '02:00:00' }, 1: { date: '2027-01-23', from: '00:00:00', to: '00:00:00' }, 2: { date: '2026-12-01', from: '10:00:00', to: '12:00:00' } } } }), list[0], now);
  assert.equal(rows.length, 2);
  assert.deepEqual([rows[0].starts_at, rows[0].ends_at, rows[0].place, rows[0].day_only], ['2027-01-21T13:00:00.000Z', '2027-01-22T01:00:00.000Z', 'Rathausplatz', false]);
  assert.equal(rows[1].day_only, true);
});

test('Vienna: what is open every day shows with its next date only', () => {
  const hours = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [i, { date: p.addDays('2027-01-20', i), from: '10:00:00', to: '18:00:00' }]));
  assert.equal(p.wienDetail(JSON.stringify({ hours: { 0: hours } }), { id: '1', url: 'https://www.wien.gv.at/veranstaltungen/x', title: 'Eislaufen', description: '' }, now).length, 1);
});

test('Ticketmaster: kinds, times and what is called off', () => {
  const event = (id, more) => ({ id, name: 'Show ' + id, url: 'https://www.ticketmaster.at/e', dates: { start: { localDate: '2027-01-22', dateTime: '2027-01-22T19:00:00Z' } }, ...more });
  const rows = p.fromTicketmaster(JSON.stringify({ _embedded: { events: [
    event('1', { classifications: [{ segment: { name: 'Music' }, genre: { name: 'Rock' } }], _embedded: { venues: [{ name: 'Arena' }] } }),
    event('2', { classifications: [{ segment: { name: 'Music' }, genre: { name: 'Dance/Electronic' } }] }),
    event('3', { dates: { start: { localDate: '2027-01-22' }, status: { code: 'cancelled' } } }),
  ] } }), now);
  assert.deepEqual(rows.map((r) => [r.kind, r.place]), [['music', 'Arena'], ['party', null]]);
  assert.deepEqual(p.fromTicketmaster('{}', now), []);
  assert.equal(p.geohash(57.64911, 10.40744, 6), 'u4pruy');
});
