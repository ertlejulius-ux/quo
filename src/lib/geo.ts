import { campuses } from './campus';
import { cities } from './cities';
import type { CityId } from '@/api/types';
import graz from '../../assets/geo/graz-districts.json';
import vienna from '../../assets/geo/vienna-districts.json';

// ---------- Types for our small GeoJSON files ----------

type Position = number[]; // [longitude, latitude]
type Geometry =
  | { type: 'Point'; coordinates: Position }
  | { type: 'Polygon'; coordinates: Position[][] }
  | { type: 'MultiPolygon'; coordinates: Position[][][] };

export type DistrictFeature = {
  type: 'Feature';
  properties: { id: string; number: number; name: string };
  geometry: Geometry;
};

type FeatureCollection = { type: 'FeatureCollection'; features: DistrictFeature[] };

export const districtsByCity: Record<CityId, DistrictFeature[]> = {
  ...Object.fromEntries(Object.entries(campuses).map(([id,c]) => [id, c.areas.map(([name,lat,lng],i):DistrictFeature => ({
    type:'Feature', properties:{name, number:i+1, id:id+'-'+String(i+1).padStart(2,'0')},
    geometry:{type:'Point', coordinates:[lng,lat]},
  }))])),
  vienna: (vienna as unknown as FeatureCollection).features,
  graz: (graz as unknown as FeatureCollection).features,
};

export const cityCenters = Object.fromEntries(cities);

// ---------- Math ----------

// Distance between two points in meters (same formula as in the database).
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(a));
}

// Is the point inside the polygon ring? (ray casting)
function inRing(lng: number, lat: number, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const crosses = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

function inPolygon(lng: number, lat: number, polygon: Position[][]): boolean {
  const [outer, ...holes] = polygon;
  return inRing(lng, lat, outer) && !holes.some((hole) => inRing(lng, lat, hole));
}

function centerOf(geometry: Geometry): Position {
  if (geometry.type === 'Point') return geometry.coordinates;
  const ring = geometry.type === 'Polygon' ? geometry.coordinates[0] : geometry.coordinates[0][0];
  const sum = ring.reduce((acc, [x, y]) => [acc[0] + x, acc[1] + y], [0, 0]);
  return [sum[0] / ring.length, sum[1] / ring.length];
}

const MAX_NEAREST_DISTANCE_M = 8000; // farther away = not in this city

// Finds the district of a point. Uses real polygons if the GeoJSON has them,
// otherwise the nearest district center (placeholder data).
export function findDistrict(cityId: CityId, latitude: number, longitude: number): string | null {
  const features = districtsByCity[cityId] ?? [];

  for (const f of features) {
    const g = f.geometry;
    if (g.type === 'Polygon' && inPolygon(longitude, latitude, g.coordinates)) return f.properties.id;
    if (g.type === 'MultiPolygon' && g.coordinates.some((p) => inPolygon(longitude, latitude, p))) {
      return f.properties.id;
    }
  }

  const hasPolygons = features.some((f) => f.geometry.type !== 'Point');
  if (hasPolygons) return null; // real boundaries and no match: outside the city

  let best: { id: string; distance: number } | null = null;
  for (const f of features) {
    const [lng, lat] = centerOf(f.geometry);
    const distance = distanceMeters(latitude, longitude, lat, lng);
    if (!best || distance < best.distance) best = { id: f.properties.id, distance };
  }
  return best && best.distance <= MAX_NEAREST_DISTANCE_M ? best.id : null;
}

export function districtCenter(cityId: CityId, districtId: string) {
  const f = districtsByCity[cityId]?.find((d) => d.properties.id === districtId);
  if (!f) return null;
  const [longitude, latitude] = centerOf(f.geometry);
  return { latitude, longitude };
}
