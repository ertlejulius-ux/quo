import type { Interest } from '@/api/choices';
import { eventEnd, type Listing } from '@/api/calendars';
import { dayKey, plusDays } from '@/api/vienna';

// The five events of the week: what someone likes first, not five of the same kind and
// not all on one evening. The same list for the same input, so nothing jumps around.

export const WEEK_EVENTS = 5;

const byKind: Partial<Record<NonNullable<Listing['kind']>, Interest[]>> = {
  music: ['music', 'party'], culture: ['art'], film: ['art'], market: ['food', 'free'],
};
const byWord: [RegExp, Interest][] = [
  [/party|rave|techno|club|\bdj\b|disco|afterwork/i, 'party'],
  [/konzert|concert|live|jazz|band|chor|orchest/i, 'music'],
  [/essen|food|kulinar|küche|wein|bier|brunch|street ?food|markt/i, 'food'],
  [/ausstellung|museum|galerie|vernissage|theater|lesung|kunst|art\b/i, 'art'],
  [/lauf|\brun\b|yoga|sport|turnier|klettern|boulder|fußball|volleyball|eislauf/i, 'sport'],
  [/wander|natur|garten|park\b|wald|berg|hike/i, 'nature'],
  [/gratis|kostenlos|eintritt frei|freier eintritt|free entry/i, 'free'],
  [/workshop|zeichn|malen|töpfer|basteln|open mic|karaoke|jam\b|diy|nähen/i, 'creative'],
];

export function interestsOf(event: Listing): Interest[] {
  const found = new Set(byKind[event.kind ?? event.source.kind] ?? []);
  for (const [word, interest] of byWord) if (word.test(event.title)) found.add(interest);
  return [...found];
}

export function pickEvents(events: Listing[], liked: Interest[], now: number): Listing[] {
  const today = dayKey(now);
  const end = plusDays(today, 7);
  const week = events
    .filter((e) => { const day = dayKey(e.time); return day < end && (e.dayOnly ? day >= today : eventEnd(e) > now); })
    .map((event) => {
      const kind = event.kind ?? event.source.kind;
      const matches = interestsOf(event).filter((i) => liked.includes(i)).length;
      // A real start time helps, and what students do is never wrong.
      return { event, kind, day: dayKey(event.time), score: matches * 3 + (kind === 'campus' ? 1 : 0) + (event.dayOnly ? 0 : 1) };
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
        - picked.filter((p) => p.event.source.url === item.event.source.url).length;
      if (score > top || (score === top && best && item.event.time < best.event.time)) { best = item; top = score; }
    }
    if (!best) break;
    picked.push(best);
  }
  return picked.map((p) => p.event).sort((a, b) => a.time - b.time);
}
