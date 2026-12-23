import type { ChoiceCard, Choices, TimeCredit, VisitResult } from '@/api/choices';

// A finished quest counts on the phone at once; the photos follow when there is internet.
// These are the same rules as on the server (complete_choice, complete_event), as plain
// calculations. Tested by scripts/test-visit.mjs.

const HOUR = 3600_000;
const DAY = 24 * HOUR;
export const KEEP_DAYS = 3; // the server takes nothing older

export type Visit = {
  id: string; // made on the phone, also the id of the earned time
  at: string; // when the photos were taken
  questId: string | null; // null: an event, OWN_QUEST: made up by the person
  title: string;
  minutes: number;
  event: { startsAt: string; endsAt: string | null } | null;
};

const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Vienna', year: 'numeric', month: '2-digit', day: '2-digit' });
const hour = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Vienna', hour: '2-digit', hourCycle: 'h23' });
export const viennaDay = (time: number) => day.format(time);

// Midnight in Vienna at the start of that day, in winter and in summer.
export function viennaMidnight(date: string) {
  const summer = Date.parse(date + 'T00:00Z') - 2 * HOUR;
  return hour.format(summer) === '00' ? summer : summer + HOUR;
}

const plusDays = (date: string, count: number) => new Date(Date.parse(date + 'T12:00Z') + count * DAY).toISOString().slice(0, 10);
const midnightAfter = (time: number, days: number) => new Date(viennaMidnight(plusDays(viennaDay(time), days))).toISOString();
// For reloading the day when it changes while the app is open.
export const msToMidnight = (now = Date.now()) => viennaMidnight(plusDays(viennaDay(now), 1)) - now;

export function creditOf(visit: Visit): TimeCredit {
  const at = Date.parse(visit.at);
  if (!visit.event) {
    return { id: visit.id, source: 'quest', minutes: visit.minutes, starts_at: visit.at, ends_at: midnightAfter(at, 1) };
  }
  // Time for an event starts when it is over and stays until the end of the next day.
  const over = Math.max(at, visit.event.endsAt ? Date.parse(visit.event.endsAt) : Date.parse(visit.event.startsAt) + 2 * HOUR);
  return { id: visit.id, source: 'event', minutes: visit.minutes, starts_at: new Date(over).toISOString(), ends_at: midnightAfter(over, 2) };
}

export const OWN_QUEST = 'own';
export const OWN_LENGTH = 60;
export const NOTE_LENGTH = 140;

export const ownCard = (id: string, title: string, done: boolean): ChoiceCard => ({
  kind: 'mine', done,
  quest: {
    id, tier: 'explore', xp: 0, latitude: null, longitude: null, radius_m: null, district_id: null, district_name: null,
    title, description: '', duration_minutes: null, indoor: false, needs_company: false, interests: [],
  },
});

// The quest someone made up for today and has not done yet comes first.
export const withOwn = (data: Choices, own: { day: string; title: string } | undefined): Choices =>
  own?.day === data.date ? { ...data, cards: [ownCard(OWN_QUEST, own.title, false), ...data.cards] } : data;

// Today as it will be once the waiting visits have arrived.
export function withVisits(data: Choices, visits: Visit[], now = Date.now()): Choices {
  return visits.reduce((sum, visit) => {
    if (sum.time.some((c) => c.id === visit.id)) return sum; // the server has it already
    const date = viennaDay(Date.parse(visit.at));
    const credit = creditOf(visit);
    const sameDay = date === sum.date;
    const inWeek = sum.week.days.some((d) => d.date === date);
    const already = sum.cards.some((c) => c.quest.id === visit.questId && c.done);
    return {
      ...sum,
      cards: !sameDay ? sum.cards
        : visit.questId === OWN_QUEST ? [...sum.cards, ownCard(visit.id, visit.title, true)]
        : sum.cards.map((c) => (c.quest.id === visit.questId ? { ...c, done: true } : c)),
      events: visit.event ? [...(sum.events ?? []), { title: visit.title, day: date, at: visit.at }] : sum.events,
      done: sum.done + (sameDay && !already ? 1 : 0),
      month: (sum.month ?? 0) + (sameDay && !already && sum.done === 0 ? 1 : 0),
      week: inWeek && !already ? {
        ...sum.week, done: sum.week.done + 1,
        days: sum.week.days.map((d) => (d.date === date ? { ...d, done: d.done + 1 } : d)),
      } : sum.week,
      time: Date.parse(credit.ends_at) > now ? [...sum.time, credit] : sum.time,
    };
  }, data);
}

// What the success page shows before the server has answered.
export function resultOf(visit: Visit, after: Choices | undefined): Partial<VisitResult> {
  return {
    title: visit.title, time: creditOf(visit), week: after?.week, done: after?.done, max: after?.max, city_id: after?.city_id,
  };
}

export const waitAfter = (tries: number) => [5_000, 15_000, 30_000, 60_000][Math.min(tries, 4) - 1] ?? 5_000;
