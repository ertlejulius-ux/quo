// Turns what the big sources send into rows for public.city_events. No imports, no network:
// the function (index.ts) fetches, this reads. Tested by scripts/test-collect.cjs.

export type Kind = 'campus' | 'music' | 'party' | 'film' | 'culture' | 'market' | 'sport';

export type Row = {
  external_id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  day_only: boolean;
  place: string | null;
  url: string | null;
  kind: Kind;
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const ZONE = 'Europe/Vienna';

// How far ahead is kept. The app shows the next two weeks.
export const AHEAD = 21;

const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
const partsFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});

export const dayOf = (ms: number) => dayFormat.format(ms);
export const addDays = (day: string, count: number) => new Date(Date.parse(day + 'T12:00Z') + count * DAY).toISOString().slice(0, 10);

// "2027-01-05" + "19:30" in Austria as a moment in time, summer and winter time.
export function viennaTime(day: string, clock: string): number {
  const wanted = Date.parse(`${day}T${clock.slice(0, 5)}:00Z`);
  for (const offset of [1, 2]) {
    const ms = wanted - offset * HOUR;
    const p = Object.fromEntries(partsFormat.formatToParts(ms).map((x) => [x.type, x.value]));
    if (Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`) === wanted) return ms;
  }
  return wanted - HOUR;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß' };

export function clean(value: unknown, max = 160): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, name: string) => {
      if (name[0] !== '#') return ENTITIES[name] ?? all;
      const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return code > 31 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/[\u0000-\u001f\u007f\u00ad]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();
}

// The app is for adults. What is made for children or for older people stays out.
const NOT_FOR_US = /\bkinder|\bkids?\b|\bbab(y|ys|ies)\b|krabbel|kasperl|\beltern\b|\bsenior|pensionist|\bab [2-9] ?(j\b|jahr)|\bfür [2-9][- ]bis/i;
const CALLED_OFF = /abgesagt|entfällt|verschoben|cancell?ed|postponed/i;
export const skip = (title: string, description = '') => !title || CALLED_OFF.test(title) || NOT_FOR_US.test(title) || /\bfür kinder\b|\bkinderprogramm für\b/i.test(description);

const STAND = /punsch|glühwein|spritzer(stand|bar)|christkindl|advent ?markt|weihnachtsmarkt|flohmarkt|fetzenmarkt|kleidertausch|\bmarkt\b|märkte|flea market/i;
const PARTY = /\bparty|clubbing|\brave\b|techno|\bdj(s|ane)?\b|\bdisco\b|afterwork|silvesterpfad|\bclub ?night|tanznacht|hip.?hop|\brnb\b/i;
const MUSIC = /konzert|concert|\blive\b|\bbands?\b|\bchor\b|orchest|\bjazz\b|oper(ette)?\b|musical/i;
const FILM = /\bkino\b|\bfilm|screening|movie/i;
const SPORT = /\b(\d+ ?km )?lauf\b|\brun\b|yoga|turnier|klettern|boulder|fußball|volleyball|basketball|fitness|pilates|eislauf|skaten/i;

export function kindFrom(title: string, description = '', fallback: Kind = 'culture'): Kind {
  if (STAND.test(title)) return 'market';
  if (PARTY.test(title)) return 'party';
  if (fallback !== 'culture') return fallback;
  if (FILM.test(title)) return 'film';
  if (MUSIC.test(title)) return 'music';
  if (SPORT.test(title)) return 'sport';
  if (PARTY.test(description)) return 'party';
  if (MUSIC.test(description)) return 'music';
  return fallback;
}

const https = (value: unknown) => (typeof value === 'string' && /^https:\/\/[^\s"<>]+$/.test(value) && value.length <= 600 ? value : null);

type Span = { startDay: string; start: number | null; end: number | null; endDay: string };

// One entry, or one for each day of a festival. What runs for weeks (an exhibition) shows once.
function spread(base: Omit<Row, 'external_id' | 'starts_at' | 'ends_at' | 'day_only'>, id: string, span: Span, now: number): Row[] {
  const today = dayOf(now);
  const last = addDays(today, AHEAD);
  const one = (externalId: string, start: number, end: number | null, dayOnly: boolean): Row => ({
    external_id: externalId.slice(0, 200), starts_at: new Date(start).toISOString(),
    ends_at: end && end > start && end - start <= 16 * HOUR ? new Date(end).toISOString() : null, day_only: dayOnly, ...base,
  });
  const days = Math.round((Date.parse(span.endDay) - Date.parse(span.startDay)) / DAY);
  // A night that ends in the morning is one entry.
  const overnight = days === 1 && span.start !== null && span.end !== null && span.end - span.start <= 16 * HOUR;
  if (days <= 0 || overnight) {
    if (span.startDay < today || span.startDay > last) return [];
    return [one(id, span.start ?? viennaTime(span.startDay, '12:00'), span.end, span.start === null)];
  }
  if (span.endDay < today || span.startDay > last) return [];
  const first = span.startDay > today ? span.startDay : today;
  if (days > 7) return [one(id, viennaTime(first, '12:00'), null, true)];
  const out: Row[] = [];
  for (let day = first; day <= span.endDay && day <= last; day = addDays(day, 1)) out.push(one(`${id}:${day}`, viennaTime(day, '12:00'), null, true));
  return out;
}

// ---------- Graz: FOMO Graz Kalender, events.json ----------

type GrazEntry = {
  uid?: string; title?: string; start?: string; end?: string | null; location?: string | null; venue?: string | null;
  url?: string | null; category?: string | null; categories?: string[]; description?: string | null; graz?: boolean;
};

const GRAZ_KINDS: Record<string, Kind> = {
  Konzert: 'music', Konzerte: 'music', Festival: 'music', DJing: 'party', Club: 'party', Film: 'film', Markt: 'market', Sport: 'sport',
};

export function fromGraz(body: string, now: number): Row[] {
  const list = JSON.parse(body) as unknown;
  if (!Array.isArray(list)) throw new Error('not a list');
  const out: Row[] = [];
  for (const raw of list as GrazEntry[]) {
    const match = typeof raw?.start === 'string' ? raw.start.match(/^(\d{4}-\d\d-\d\d)T(\d\d:\d\d)/) : null;
    if (!match || !raw.uid || raw.graz === false) continue;
    const title = clean(raw.title);
    const categories = [raw.category ?? '', ...(raw.categories ?? [])];
    if (categories.includes('Kindertheater') || skip(title, clean(raw.description, 400))) continue;
    const until = typeof raw.end === 'string' ? raw.end.match(/^(\d{4}-\d\d-\d\d)(?:T(\d\d:\d\d))?/) : null;
    const start = match[2] === '00:00' ? null : viennaTime(match[1], match[2]);
    const named = categories.map((c) => GRAZ_KINDS[c]).find(Boolean);
    out.push(...spread(
      { title, place: clean(raw.venue || raw.location) || null, url: https(raw.url), kind: kindFrom(title, '', named ?? (categories.some(Boolean) ? 'culture' : kindFrom(title, clean(raw.description, 400)))) },
      `${raw.uid}:${match[1]}`,
      { startDay: match[1], start, endDay: until?.[1] ?? match[1], end: until?.[2] && until[2] !== '00:00' ? viennaTime(until[1], until[2]) : null },
      now,
    ));
  }
  return out;
}

// ---------- Vienna: the city's "Wien erleben", CC BY 4.0 ----------

export type WienItem = { id: string; url: string; title: string; description: string };

// The list has no dates. It only says which events there are.
export function wienList(body: string): WienItem[] {
  // The file has raw line breaks inside texts, which JSON does not allow.
  const data = JSON.parse(body.replace(/[\u0000-\u001f]+/g, ' ')) as { features?: { properties?: Record<string, unknown> }[] };
  if (!Array.isArray(data.features)) throw new Error('no list');
  const out: WienItem[] = [];
  for (const feature of data.features) {
    const p = feature?.properties ?? {};
    const url = typeof p.url === 'string' && p.url.startsWith('https://www.wien.gv.at/veranstaltungen/') ? p.url : null;
    const id = typeof p.id === 'string' ? p.id : null;
    const title = clean(p.title);
    const description = clean(p.description, 400);
    if (url && id && !skip(title, description)) out.push({ id, url, title, description });
  }
  return out;
}

type Hour = { date?: string; from?: string; to?: string };

export function wienDetail(body: string, item: WienItem, now: number): Row[] {
  const data = JSON.parse(body.replace(/[\u0000-\u001f]+/g, ' ')) as {
    hours?: Record<string, Record<string, Hour>>; geo?: { properties?: { Name?: string; address?: string } };
  };
  const today = dayOf(now);
  const last = addDays(today, AHEAD);
  const hours = Object.values(data.hours ?? {}).flatMap((set) => Object.values(set ?? {}))
    .filter((h): h is Hour & { date: string } => typeof h?.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(h.date) && h.date >= today && h.date <= last)
    .sort((a, b) => (a.date + (a.from ?? '')).localeCompare(b.date + (b.from ?? '')));
  // Open nearly every day (an exhibition, an ice rink): the next date is enough.
  const soon = hours.filter((h) => h.date <= addDays(today, 14));
  const wanted = new Set(soon.map((h) => h.date)).size > 6 ? hours.slice(0, 1) : hours;
  const place = clean(data.geo?.properties?.Name || data.geo?.properties?.address) || null;
  const kind = kindFrom(item.title, item.description);
  return wanted.map((h) => {
    const timed = !!h.from && !(h.from.startsWith('00:00') && (h.to ?? '00:00').startsWith('00:00'));
    const start = viennaTime(h.date, timed ? h.from! : '12:00');
    let end: number | null = null;
    if (timed && h.to && h.to !== h.from) end = viennaTime(h.to < h.from! ? addDays(h.date, 1) : h.date, h.to);
    return {
      external_id: `${item.id}:${h.date}:${timed ? h.from!.slice(0, 5) : 'day'}`,
      title: item.title, starts_at: new Date(start).toISOString(), ends_at: end && end - start <= 16 * HOUR ? new Date(end).toISOString() : null,
      day_only: !timed, place, url: item.url, kind,
    };
  });
}

// ---------- Ticketmaster Discovery API ----------

type TmEvent = {
  id?: string; name?: string; url?: string;
  dates?: { start?: { localDate?: string; dateTime?: string; noSpecificTime?: boolean; timeTBA?: boolean }; status?: { code?: string } };
  classifications?: { segment?: { name?: string }; genre?: { name?: string } }[];
  _embedded?: { venues?: { name?: string }[] };
};

const TM_KINDS: Record<string, Kind> = { Music: 'music', Sports: 'sport', Film: 'film', 'Arts & Theatre': 'culture' };

export function fromTicketmaster(body: string, now: number): Row[] {
  const events = (JSON.parse(body) as { _embedded?: { events?: TmEvent[] } })._embedded?.events ?? [];
  const today = dayOf(now);
  const last = addDays(today, AHEAD);
  const out: Row[] = [];
  for (const e of events) {
    const start = e.dates?.start;
    const title = clean(e.name);
    if (!e.id || !start?.localDate || skip(title) || /cancel|postpon/i.test(e.dates?.status?.code ?? '')) continue;
    if (start.localDate < today || start.localDate > last) continue;
    const timed = !!start.dateTime && !start.noSpecificTime && !start.timeTBA;
    const genre = e.classifications?.[0]?.genre?.name ?? '';
    const named = /dance|electronic/i.test(genre) ? 'party' : TM_KINDS[e.classifications?.[0]?.segment?.name ?? ''] ?? 'culture';
    out.push({
      external_id: e.id, title, starts_at: new Date(timed ? Date.parse(start.dateTime!) : viennaTime(start.localDate, '12:00')).toISOString(),
      ends_at: null, day_only: !timed, place: clean(e._embedded?.venues?.[0]?.name) || null, url: https(e.url), kind: kindFrom(title, '', named),
    });
  }
  return out;
}

// The area Ticketmaster searches in is given as a "geohash" of the city centre.
export function geohash(latitude: number, longitude: number, length = 6): string {
  const letters = '0123456789bcdefghjkmnpqrstuvwxyz';
  let lat = [-90, 90], lon = [-180, 180], out = '', bits = 0, value = 0, even = true;
  while (out.length < length) {
    const range = even ? lon : lat;
    const middle = (range[0] + range[1]) / 2;
    const upper = (even ? longitude : latitude) >= middle;
    value = value * 2 + (upper ? 1 : 0);
    if (even) lon = upper ? [middle, lon[1]] : [lon[0], middle];
    else lat = upper ? [middle, lat[1]] : [lat[0], middle];
    even = !even;
    if (++bits === 5) { out += letters[value]; bits = 0; value = 0; }
  }
  return out;
}
