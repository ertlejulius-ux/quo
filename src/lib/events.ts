import type { Listing } from '@/api/calendars';
import { eventEnd } from '@/api/calendars';
import { dayKey } from '@/api/vienna';

export const HOUR = 3600000;
export const sportWords = /lauf|\brun\b|yoga|sport|turnier|klettern|boulder|fußball|soccer|kickerl|volleyball|basketball|fitness|pilates/i;
const partyWords = /party|clubbing|hip.?hop|\brnb\b|\brave\b|techno|\bdj\b|\bdisco\b/i;

// Calendars where anyone can add something call everything culture. The title often knows better.
export type EventKind = NonNullable<Listing['kind']> | 'sport';
export function kindOf(e: Listing): EventKind {
  const kind = e.kind ?? e.source.kind;
  if (kind === 'culture' && sportWords.test(e.title)) return 'sport';
  return (kind === 'music' || kind === 'culture') && partyWords.test(e.title) ? 'party' : kind;
}

// The same event in two calendars, or on the phone of a friend, has the same key.
export const eventKey = (e: Pick<Listing, 'time' | 'dayOnly' | 'title'>) =>
  `${e.dayOnly ? dayKey(e.time) : e.time}|${e.title.toLowerCase().replace(/\s+/g, '')}`.slice(0, 280);

// Clubs whose calendar only has their own evenings. For all others the name of the calendar is no place.
const CLUBS = ['FLEX', 'ppc', 'Weberknecht', 'Viper Room', 'Tunnel', 'Metalab', 'Porgy & Bess', 'SASS'];
export const placeOf = (e: Listing) => {
  const place = e.venue?.trim() || (CLUBS.includes(e.source.name) ? e.source.name : '');
  return place && !/^(online|virtual|zoom|discord)\b/i.test(place) ? place : null;
};

// Someone can check in from an hour before the start until an hour after the end.
// Events without a time count from morning to night.
export function times(e: Listing) {
  if (!e.dayOnly) return { start: e.time, end: eventEnd(e), known: e.end };
  const start = new Date(e.time);
  start.setHours(8, 0, 0, 0);
  // A party goes on after midnight: until six in the morning.
  const end = start.getTime() + (['music', 'party'].includes(kindOf(e)) ? 22 : 14) * HOUR;
  return { start: start.getTime(), end, known: end };
}

// Not over yet. A party from yesterday stays in the list through the night.
export const stillOn = (e: Listing, now: number) => (e.dayOnly ? dayKey(e.time) >= dayKey(now) || times(e).end > now : eventEnd(e) > now);

// Two hours before the start. Without a time: at ten in the morning.
export function remindAt(e: Listing) {
  if (!e.dayOnly) return e.time - 2 * HOUR;
  const morning = new Date(e.time);
  morning.setHours(10, 0, 0, 0);
  return morning.getTime();
}
