// node --test scripts/test-calendar.cjs: all-day, repeating, long and broken entries.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const ts = require('typescript');
require.extensions['.ts'] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText, f);
const { parseCalendar } = require('../src/api/calendars.ts');
const { repeats, cleanText } = require('../src/api/calendarText.ts');

const now = Date.parse('2027-01-20T09:00:00Z'); // a Wednesday
const ics = { city: 'graz', kind: 'campus', name: 'Test', home: 'https://test.at/', url: 'https://test.at/a.ics' };
const calendar = (...entries) => `BEGIN:VCALENDAR\n${entries.map((e) => `BEGIN:VEVENT\n${e.join('\n')}\nEND:VEVENT`).join('\n')}\nEND:VCALENDAR`;
const days = (list) => list.map((e) => new Date(e.time).toISOString().slice(0, 10));

test('all day, also over several days', () => {
  const list = parseCalendar(ics, calendar(
    ['SUMMARY:Flohmarkt', 'DTSTART;VALUE=DATE:20270120', 'DTEND;VALUE=DATE:20270121'],
    ['SUMMARY:Festival', 'DTSTART;VALUE=DATE:20270122', 'DTEND;VALUE=DATE:20270125', 'LOCATION:Aula\\, Rechbauerstraße 12'],
  ), now);
  assert.deepEqual(days(list), ['2027-01-20', '2027-01-22', '2027-01-23', '2027-01-24']);
  assert.ok(list.every((e) => e.dayOnly));
  assert.equal(list[1].venue, 'Aula, Rechbauerstraße 12');
});

test('a weekly evening keeps its time, without the dates called off or moved', () => {
  const list = parseCalendar(ics, calendar(
    ['UID:a', 'SUMMARY:Stammtisch', 'DTSTART;TZID=Europe/Vienna:20250108T190000', 'DTEND;TZID=Europe/Vienna:20250108T210000', 'RRULE:FREQ=WEEKLY;BYDAY=WE', 'EXDATE;TZID=Europe/Vienna:20270127T190000'],
    ['UID:a', 'SUMMARY:Stammtisch (später)', 'RECURRENCE-ID;TZID=Europe/Vienna:20270203T190000', 'DTSTART;TZID=Europe/Vienna:20270203T200000'],
  ), now);
  assert.deepEqual(list.map((e) => new Date(e.time).toISOString().slice(0, 16)), ['2027-01-20T18:00', '2027-02-03T19:00']);
  assert.equal(list[0].end - list[0].time, 2 * 3600000);
});

test('the rules of repeating', () => {
  assert.deepEqual(repeats('FREQ=MONTHLY;BYDAY=1TU', '2026-09-01', now), ['2027-02-02']);
  assert.deepEqual(repeats('FREQ=DAILY;COUNT=3', '2027-01-20', now), ['2027-01-20', '2027-01-21', '2027-01-22']);
  assert.deepEqual(repeats('FREQ=WEEKLY;INTERVAL=2;UNTIL=20270210T000000Z', '2027-01-06', now), ['2027-01-20', '2027-02-03']);
  assert.deepEqual(repeats('FREQ=WEEKLY;COUNT=2', '2026-01-07', now), []);
});

test('called off, code in titles and one broken entry', () => {
  const list = parseCalendar(ics, calendar(
    ['SUMMARY:Lesung entfällt', 'DTSTART:20270121T180000Z'],
    ['SUMMARY:Fällt aus: Kino', 'DTSTART:20270121T180000Z'],
    ['SUMMARY:Kaffee &amp\\; Kuchen &#x2013\\; <b>gratis</b>', 'DTSTART:20270121T180000Z'],
    ['SUMMARY:Kaputt', 'DTSTART:morgen'],
  ), now);
  assert.deepEqual(list.map((e) => e.title), ['Kaffee & Kuchen – gratis']);
  assert.equal(cleanText('A &ouml; &unknown; B'), 'A ö &unknown; B');
});

test('WordPress: a broken row does not take the others along', () => {
  const source = { ...ics, kind: 'culture', url: 'https://test.at/wp' };
  const list = parseCalendar(source, JSON.stringify({ events: [
    null,
    { title: 'Ohne Zeit' },
    { title: 'Ausstellung', all_day: true, start_date: '2027-01-21 00:00:00', end_date: '2027-01-22 23:59:59', venue: { venue: 'Forum', city: 'Graz' } },
    { title: 'Konzert', utc_start_date: '2027-01-21 19:00:00', utc_end_date: '2027-01-21 22:00:00', venue: { venue: 'ppc', city: 'Graz' } },
  ] }), now);
  assert.deepEqual(list.map((e) => [e.title, !!e.dayOnly, e.venue]), [['Ausstellung', true, 'Forum'], ['Konzert', false, 'ppc'], ['Ausstellung', true, 'Forum']]);
});
