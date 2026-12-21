// Run from a trusted server. No keys are read from mobile environment variables.
// Dry run by default. --stage submits drafts for editorial review.
import { createClient } from '@supabase/supabase-js';
import { pathToFileURL } from 'node:url';

import { readFileSync } from 'node:fs';

const places = JSON.parse(readFileSync(new URL('../src/lib/dach.json', import.meta.url), 'utf8'));
const cities = new Map();
for (const [id, name, country, , lat, lng] of places) {
  const key = country + ':' + name.toLowerCase();
  if (!cities.has(key)) cities.set(key, []);
  cities.get(key).push({ id, lat, lng });
}
function venueCity(venue) {
  const name = venue?.city?.name?.trim().toLowerCase();
  const aliases = { vienna: 'wien', munich: 'münchen', cologne: 'köln', nuremberg: 'nürnberg', zurich: 'zürich', geneva: 'genève' };
  const options = cities.get(venue?.country?.countryCode + ':' + (aliases[name] ?? name));
  if (!options?.length) return null;
  if (options.length === 1) return options[0].id;
  // Never guess which of several towns with the same name is meant.
  const nearby = options.filter(p => Math.abs(p.lat - venue.location?.latitude) < 0.15 &&
    Math.abs(p.lng - venue.location?.longitude) < 0.2);
  return nearby.length === 1 ? nearby[0].id : null;
}

export function normalizeEvent(event) {
  const venue = event._embedded?.venues?.[0];
  const status = event.dates?.status?.code;
  if (!event.id) return null;
  const external_id = 'ticketmaster:' + event.id;
  if (['cancelled', 'canceled', 'postponed', 'rescheduled'].includes(status)) {
    return { external_id, status: 'cancelled' };
  }
  const city_id = venueCity(venue);
  const start = Date.parse(event.dates?.start?.dateTime);
  const end = Date.parse(event.dates?.end?.dateTime);
  if (!city_id || !Number.isFinite(start)
    || !event.name || !event.url?.startsWith('https://') || !venue.name) return null;
  return {
    external_id, city_id, title: event.name, place: venue.name, source_url: event.url,
    starts_at: new Date(start).toISOString(),
    // When the provider omits the end, give editors a proposed two-hour quest window.
    ends_at: new Date(end > start ? end : start + 2 * 3600000).toISOString(),
  };
}

async function loadEvents(key) {
  const items = new Map();
  for (const countryCode of ['AT', 'CH', 'DE']) {
    for (let page = 0; page < 10; page++) {
      const url = new URL('https://app.ticketmaster.com/discovery/v2/events.json');
      url.search = new URLSearchParams({
        countryCode, apikey: key, size: '100', page: String(page), sort: 'date,asc',
      }).toString();
      const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error('Ticketmaster HTTP ' + response.status);
      const data = await response.json();
      for (const event of data._embedded?.events ?? []) {
        const item = normalizeEvent(event);
        if (item) items.set(item.external_id, item);
      }
      if (page + 1 >= (data.page?.totalPages ?? 0)) break;
    }
  }
  return [...items.values()];
}

async function main() {
  const { TICKETMASTER_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!TICKETMASTER_API_KEY) throw new Error('Missing TICKETMASTER_API_KEY');
  const items = await loadEvents(TICKETMASTER_API_KEY);
  if (!process.argv.includes('--stage')) {
    console.log(JSON.stringify(items, null, 2));
    return;
  }
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new Error('Missing server credentials');
  const client = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.rpc('stage_city_events', { p_items: items });
  if (error) throw new Error('Event staging failed: ' + error.code);
  console.log('Events processed:', data);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
