// Small helpers for what calendars write: titles with code in them, events over several
// days and events that repeat.
import { dayKey, plusDays } from './vienna';

const NAMED: Record<string, string> = {
  amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', ndash: '–', mdash: '—', hellip: '…',
  auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', euro: '€', rsquo: '’', lsquo: '‘', bdquo: '„', ldquo: '“', rdquo: '”',
};

// Without tags and with the signs spelled out.
export const cleanText = (raw: string) => raw
  .replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1')
  .replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,6});/gi, (all, code: string) => {
    if (code[0] !== '#') return NAMED[code] ?? all;
    const point = Number(code[1].toLowerCase() === 'x' ? '0' + code.slice(1) : code.slice(1));
    return point >= 32 && point <= 0x10ffff ? String.fromCodePoint(point) : '';
  })
  .replace(/<\/?[a-z][^>]*>/gi, ' ')
  .replace(/\s+/g, ' ').trim();

export const CALLED_OFF = /abgesagt|verschoben|entfällt|fällt aus|cancell?ed|postponed/i;

const DAYS_AHEAD = 14;

// The days of an event that runs over several of them, as far as anyone looks ahead.
export function daysBetween(first: string, last: string, now: number): string[] {
  const from = [first, plusDays(dayKey(now), -1)].sort()[1];
  const to = [last, plusDays(dayKey(now), DAYS_AHEAD)].sort()[0];
  const days: string[] = [];
  for (let day = from; day <= to && days.length <= DAYS_AHEAD + 2; day = plusDays(day, 1)) days.push(day);
  return days;
}

const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const at = (day: string) => Date.parse(day + 'T12:00Z');
const weekday = (day: string) => new Date(at(day)).getUTCDay();
const monday = (day: string) => Math.floor((at(day) / 86400000 - ((weekday(day) + 6) % 7)) / 7);

// The days on which a repeating entry ("RRULE") happens, up to two weeks ahead.
export function repeats(rule: string, first: string, now: number): string[] {
  const part = Object.fromEntries(rule.split(';').map((p) => p.split('=')));
  const every = Math.max(1, Number(part.INTERVAL) || 1);
  const until = part.UNTIL ? `${part.UNTIL.slice(0, 4)}-${part.UNTIL.slice(4, 6)}-${part.UNTIL.slice(6, 8)}` : '9999-12-31';
  const count = Number(part.COUNT) || Infinity;
  const byDay: string[] = part.BYDAY?.split(',') ?? [];
  const byDate: number[] = part.BYMONTHDAY?.split(',').map(Number) ?? [];
  if (part.BYSETPOS || !['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(part.FREQ)) return [first];
  const to = [until, plusDays(dayKey(now), DAYS_AHEAD)].sort()[0];
  const months = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));
  // "1TU": the first Tuesday of the month, "-1FR": the last Friday.
  const nth = (day: string) => byDay.some((entry) => {
    const [, n, name] = /^(-?\d)?(\w\w)$/.exec(entry) ?? [];
    if (WEEKDAYS[weekday(day)] !== name) return false;
    if (!n) return true;
    const date = Number(day.slice(8));
    const length = new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)), 0)).getUTCDate();
    return Number(n) > 0 ? Math.ceil(date / 7) === Number(n) : -Math.ceil((length - date + 1) / 7) === Number(n);
  });
  const happens = (day: string) => {
    if (part.FREQ === 'DAILY') return Math.round((at(day) - at(first)) / 86400000) % every === 0 && (!byDay.length || nth(day));
    if (part.FREQ === 'WEEKLY') {
      return (monday(day) - monday(first)) % every === 0 && (byDay.length ? nth(day) : weekday(day) === weekday(first));
    }
    if (part.FREQ === 'MONTHLY') {
      return (months(day) - months(first)) % every === 0 && (byDay.length ? nth(day)
        : (byDate.length ? byDate : [Number(first.slice(8))]).includes(Number(day.slice(8))));
    }
    return day.slice(4) === first.slice(4) && (Number(day.slice(0, 4)) - Number(first.slice(0, 4))) % every === 0;
  };
  const found: string[] = [];
  let seen = 0;
  const yesterday = plusDays(dayKey(now), -1);
  // Only a fixed number of times has to be counted from the start: a series from years ago
  // is otherwise walked through day by day for nothing.
  for (let day = count === Infinity && first < yesterday ? yesterday : first, i = 0; day <= to && seen < count && i < 8000; day = plusDays(day, 1), i++) {
    if (day !== first && !happens(day)) continue;
    seen++;
    if (day >= yesterday) found.push(day);
  }
  return found;
}
