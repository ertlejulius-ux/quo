import type { CityId } from '@/api/types';
import data from './dach.json';
import campus from './campus.json';
import questCities from './questCities.json';

// GeoNames cities500, CC BY 4.0. Filtered to populated places and seats in DE, AT and CH.
// Original names adapted for local spelling. Keep this file and the SQL migration in sync.
type Row = [CityId, string, string, string, number, number];
const rows = data as Row[];
export const cities = new Map(rows.map(([id, name, country, region, latitude, longitude]) =>
  [id, { id, name, country, region, latitude, longitude }] as const));

const aliases: Record<string, string> = {
  Wien: 'Vienna', München: 'Munich', Nürnberg: 'Nuremberg', Köln: 'Cologne', Zürich: 'Zurich',
  Genève: 'Genf Geneva', Fribourg: 'Freiburg im Üechtland', Basel: 'Basle', Luzern: 'Lucerne',
  'St. Gallen': 'Sankt Gallen', 'St. Pölten': 'Sankt Pölten', Neuchâtel: 'Neuenburg',
  Freiburg: 'Freiburg im Breisgau', Garching: 'Garching bei München', 'Biel/Bienne': 'Bienne',
  Hannover: 'Hanover', 'Marburg an der Lahn': 'Marburg', Bern: 'Berne',
};

const NEAR_KM = 25;
// Finds the city for travel mode. Cities with their own quests win over the suburb next door.
// `current` stays until another city is clearly closer, so it does not flip at a border.
export function cityAt(latitude: number, longitude: number, current?: CityId | null): CityId | null {
  const km = (id: CityId) => {
    const city = cities.get(id)!;
    return Math.hypot((city.latitude - latitude) * 111.2, (city.longitude - longitude) * 111.2 * Math.cos((latitude * Math.PI) / 180));
  };
  const closest = (ids: Iterable<CityId>) => {
    let best: { id: CityId; km: number } | null = null;
    for (const id of ids) {
      const distance = km(id);
      if (distance <= NEAR_KM && (!best || distance < best.km)) best = { id, km: distance };
    }
    return best;
  };
  const main = closest(featured);
  if (main) return current && featured.has(current) && km(current) <= Math.min(NEAR_KM, main.km + 3) ? current : main.id;
  if (current && cities.has(current) && km(current) <= 8) return current;
  // The list is sorted by population: take the largest town nearby.
  for (const id of cities.keys()) if (km(id) <= 8) return id;
  return closest(cities.keys())?.id ?? null;
}

function normalize(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss').replace(/([aou])e/g, '$1').replace(/[^a-z0-9]/g, '');
}

function indexCities() {
  return rows.map(([id, name]) => ({ id, key: normalize(name), alias: normalize(aliases[name] ?? '') }));
}
let index: ReturnType<typeof indexCities> | undefined;
// Cities with campus content or their own quests.
const featured = new Set<CityId>([...Object.keys(campus), ...questCities]);
// `onlyFeatured` limits the search to those.
export function searchCities(text: string, onlyFeatured = false) {
  index ??= indexCities();
  const term = normalize(text.trim());
  if (!term) return [...featured].sort((a,b) => cities.get(a)!.name.localeCompare(cities.get(b)!.name, 'de'));
  const exact: CityId[] = [], start: CityId[] = [], partial: CityId[] = [];
  for (const { id, key, alias } of index) {
    if (onlyFeatured && !featured.has(id)) continue;
    if (key === term || alias === term) exact.push(id);
    else if (key.startsWith(term) || alias.startsWith(term)) start.push(id);
    else if (key.includes(term) || alias.includes(term)) partial.push(id);
  }
  return exact.concat(start, partial);
}
