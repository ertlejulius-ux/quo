import type { TimeCredit } from '@/api/choices';

// What counts right now, and what an event will give later.
export function freeTime(credits: TimeCredit[], now = Date.now()) {
  const open = credits.filter((c) => Date.parse(c.starts_at) <= now && Date.parse(c.ends_at) > now);
  const later = credits.filter((c) => Date.parse(c.starts_at) > now).sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  return { minutes: open.reduce((sum, c) => sum + c.minutes, 0), later: later[0] ?? null };
}
