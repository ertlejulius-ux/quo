// Edge Function: collects events from the big sources into public.city_events.
//
// The database timer calls it every ten minutes; each call handles the one source that has
// waited longest. The admin area can start a source by hand.
//
// Secret (optional, without it Ticketmaster is skipped):
//   npx supabase secrets set TICKETMASTER_KEY=...
// Deploy: npx supabase functions deploy collect-events --no-verify-jwt
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { dayOf, fromGraz, fromTicketmaster, geohash, type Row, wienDetail, type WienItem, wienList } from './parse.ts';

type Source = { id: string; city_id: string; enabled: boolean; every_hours: number; checked_at: string | null };
// `rows`: what is there now. `complete`: it is the whole list, so what is missing was taken down.
type Result = { rows: Row[]; complete: boolean; waiting?: number };

const AGENT = 'Obliko events (https://ertlejulius-ux.github.io/obliko/)';
const CENTRES: Record<string, [number, number]> = { vienna: [48.2082, 16.3738], graz: [47.0707, 15.4395] };

async function get(url: string): Promise<string> {
  const response = await fetch(url, { headers: { 'user-agent': AGENT }, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`${new URL(url).hostname} answered ${response.status}`);
  return await response.text();
}

async function ticketmaster(city: string): Promise<Result> {
  const key = Deno.env.get('TICKETMASTER_KEY');
  if (!key) throw new Error('NO_KEY');
  const rows: Row[] = [];
  const from = new Date(Date.now() - 3_600_000).toISOString().slice(0, 19) + 'Z';
  let complete = false;
  for (let page = 0; page < 4 && !complete; page++) {
    const query = new URLSearchParams({
      apikey: key, countryCode: 'AT', geoPoint: geohash(...CENTRES[city]), radius: '15', unit: 'km',
      size: '200', page: String(page), sort: 'date,asc', startDateTime: from, locale: '*',
    });
    const body = await get(`https://app.ticketmaster.com/discovery/v2/events.json?${query}`);
    rows.push(...fromTicketmaster(body, Date.now()));
    complete = page + 1 >= ((JSON.parse(body) as { page?: { totalPages?: number } }).page?.totalPages ?? 1);
  }
  return { rows, complete };
}

// The city lists all events in one file, the dates are in one file per event. Read a few of
// those each time: new ones first, then the ones read longest ago.
async function wien(db: SupabaseClient): Promise<Result> {
  const items = wienList(await get('https://www.wien.gv.at/veranstaltungen.json'));
  if (items.length < 20) throw new Error('list too short');
  const { data: seen, error } = await db.from('event_source_items').select('item_id, fetched_at').eq('source', 'wien_erleben').limit(5000);
  if (error) throw error;
  const read = new Map((seen ?? []).map((r) => [r.item_id as string, Date.parse(r.fetched_at as string)]));

  const listed = new Set(items.map((i) => i.id));
  for (const [id] of read) {
    if (listed.has(id)) continue;
    await db.from('city_events').delete().eq('source', 'wien_erleben').like('external_id', `${id}:%`);
    await db.from('event_source_items').delete().eq('source', 'wien_erleben').eq('item_id', id);
  }

  const due = items.filter((i) => (read.get(i.id) ?? 0) < Date.now() - 48 * 3_600_000)
    .sort((a, b) => (read.get(a.id) ?? 0) - (read.get(b.id) ?? 0));
  const batch = due.slice(0, 40);
  const rows: Row[] = [];
  const done: WienItem[] = [];
  for (let i = 0; i < batch.length; i += 4) {
    await Promise.all(batch.slice(i, i + 4).map(async (item) => {
      try {
        rows.push(...wienDetail(await get(`${item.url}.json`), item, Date.now()));
        done.push(item);
      } catch (e) {
        console.error(item.url, e);
      }
    }));
  }
  if (batch.length && !done.length) throw new Error('no event page could be read');
  for (const item of done) {
    // Dates that were moved or called off must go.
    await db.from('city_events').delete().eq('source', 'wien_erleben').like('external_id', `${item.id}:%`);
  }
  if (done.length) {
    const now = new Date().toISOString();
    const { error: markError } = await db.from('event_source_items').upsert(done.map((i) => ({ source: 'wien_erleben', item_id: i.id, fetched_at: now })));
    if (markError) throw markError;
  }
  return { rows, complete: false, waiting: due.length - done.length };
}

async function read(db: SupabaseClient, source: Source): Promise<Result> {
  if (source.id === 'graz_kalender') return { rows: fromGraz(await get('https://graz-kalender.at/events.json'), Date.now()), complete: true };
  if (source.id === 'wien_erleben') return await wien(db);
  if (source.id.startsWith('ticketmaster_')) return await ticketmaster(source.city_id);
  throw new Error('unknown source');
}

async function run(db: SupabaseClient, source: Source) {
  const now = Date.now();
  try {
    const result = await read(db, source);
    // The same id twice in one request would fail as a whole.
    const rows = [...new Map(result.rows.map((r) => [r.external_id, { ...r, source: source.id, city_id: source.city_id }])).values()];
    if (result.complete && !rows.length) throw new Error('nothing found');
    for (let i = 0; i < rows.length; i += 300) {
      const { error } = await db.from('city_events').upsert(rows.slice(i, i + 300));
      if (error) throw error;
    }
    if (result.complete) {
      const { data: stored, error } = await db.from('city_events').select('external_id').eq('source', source.id).limit(10000);
      if (error) throw error;
      const keep = new Set(rows.map((r) => r.external_id));
      const gone = (stored ?? []).map((r) => r.external_id as string).filter((id) => !keep.has(id));
      for (let i = 0; i < gone.length; i += 100) {
        await db.from('city_events').delete().eq('source', source.id).in('external_id', gone.slice(i, i + 100));
      }
    }
    await db.from('city_events').delete().lt('starts_at', new Date(now - 3 * 86_400_000).toISOString());
    const { count } = await db.from('city_events').select('*', { count: 'exact', head: true }).eq('source', source.id);
    // Still pages to read: due again right away, but behind everyone who has waited longer.
    const checked = result.waiting ? now - source.every_hours * 3_600_000 : now;
    await db.from('event_sources').update({ checked_at: new Date(checked).toISOString(), ok_at: new Date(now).toISOString(), event_count: count ?? 0, error: null }).eq('id', source.id);
    return { source: source.id, events: count ?? 0, waiting: result.waiting ?? 0 };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'failed';
    console.error(source.id, dayOf(now), e);
    await db.from('event_sources').update({ checked_at: new Date(now).toISOString(), error: message.slice(0, 200) }).eq('id', source.id);
    return { source: source.id, error: message.slice(0, 200) };
  }
}

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

Deno.serve(async (request) => {
  const url = Deno.env.get('SUPABASE_URL')!;
  const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  // Either the timer with its word, or a signed-in member of the team.
  const secret = request.headers.get('x-collector-secret');
  let allowed = false;
  if (secret) {
    allowed = (await db.rpc('collector_secret_ok', { p_secret: secret })).data === true;
  } else {
    const user = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
      auth: { persistSession: false }, global: { headers: { Authorization: request.headers.get('authorization') ?? '' } },
    });
    allowed = !(await user.rpc('admin_event_sources')).error;
  }
  if (!allowed) return reply({ error: 'forbidden' }, 403);

  const wanted = ((await request.json().catch(() => ({}))) as { source?: string }).source;
  const { data, error } = await db.from('event_sources').select('*').eq('enabled', true).order('checked_at', { ascending: true, nullsFirst: true });
  if (error) return reply({ error: error.message }, 500);
  const source = ((data ?? []) as Source[]).find((s) => wanted ? s.id === wanted
    : !s.checked_at || Date.parse(s.checked_at) <= Date.now() - s.every_hours * 3_600_000);
  if (!source) return reply({ idle: true });
  return reply(await run(db, source));
});
