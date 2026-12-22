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
