import type { Interest } from '@/api/choices';
import type { Listing } from '@/api/calendars';
import { dayKey, plusDays } from '@/api/vienna';

import { eventKey, kindOf, sportWords, stillOn } from './events';

// The five events of the week: where friends go and what someone likes first, not five of the
// same kind and not all on one evening. The same list for the same input, so nothing jumps around.

export const WEEK_EVENTS = 5;

const byKind: Partial<Record<NonNullable<Listing['kind']>, Interest[]>> = {
  music: ['music', 'party'], party: ['party', 'music'], culture: ['art'], film: ['art'], market: ['food', 'free'],
};
const byWord: [RegExp, Interest][] = [
  [/party|rave|techno|club|\bdj\b|\bdisco\b|afterwork|hip.?hop|\brnb\b/i, 'party'],
  [/konzert|concert|\blive\b|jazz|\bbands?\b|chor\b|orchest/i, 'music'],
  [/\bessen\b|abendessen|food|kulinar|küche|wein|bier|brunch|street ?food|markt/i, 'food'],
  [/ausstellung|museum|galerie|vernissage|theater|lesung|kunst|\bart\b/i, 'art'],
  [sportWords, 'sport'],
  [/wander|natur|garten|park\b|\bwald\b|\bberg(e|tour)?\b|hike/i, 'nature'],
  [/gratis|kostenlos|eintritt frei|freier eintritt|free entry/i, 'free'],
  [/workshop|zeichn|malen|töpfer|basteln|open mic|karaoke|jam\b|diy|nähen/i, 'creative'],
];

export function interestsOf(event: Listing): Interest[] {
  const kind = kindOf(event);
  const found = new Set(kind === 'sport' ? [] : byKind[kind] ?? []);
  for (const [word, interest] of byWord) if (word.test(event.title)) found.add(interest);
  return [...found];
}

// Everything that is still on in the next seven days.
export function thisWeek(events: Listing[], now: number): Listing[] {
  const today = dayKey(now);
  const end = plusDays(today, 7);
  return events.filter((e) => dayKey(e.time) < end && stillOn(e, now));
}

export type Picked = { tip: Listing | null; fits: boolean; rest: Listing[] };

// `friends`: how many friends go to an event, by its key.
export function pickEvents(events: Listing[], liked: Interest[], now: number, friends: (key: string) => number): Picked {
  const week = thisWeek(events, now)
    .map((event) => {
      const kind = kindOf(event);
      const matches = interestsOf(event).filter((i) => liked.includes(i)).length;
      // A real start time helps, and what students do is never wrong.
      return { event, kind, day: dayKey(event.time), matches, score: matches * 3 + Math.min(3, friends(eventKey(event))) * 4 + (kind === 'campus' ? 1 : 0) + (event.dayOnly ? 0 : 1) };
    });
  const picked: typeof week = [];
  while (picked.length < WEEK_EVENTS && picked.length < week.length) {
    let best: (typeof week)[number] | null = null;
    let top = -Infinity;
    for (const item of week) {
      if (picked.includes(item)) continue;
      const score = item.score
        - 2 * picked.filter((p) => p.kind === item.kind).length
        - 2 * picked.filter((p) => p.day === item.day).length
        - picked.filter((p) => p.event.source.url === item.event.source.url).length
        // Over several days or every week: once is enough among the five.
        - 20 * picked.filter((p) => p.event.title === item.event.title).length;
      if (score > top || (score === top && best && item.event.time < best.event.time)) { best = item; top = score; }
    }
    if (!best) break;
    picked.push(best);
  }
  const [tip, ...rest] = picked;
  return { tip: tip?.event ?? null, fits: !!tip?.matches, rest: rest.map((p) => p.event).sort((a, b) => a.time - b.time) };
}
