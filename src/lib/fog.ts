// "Fog of war" for the city map. The city is split into a grid of small cells.
// Every finished quest uncovers the cell of its place plus the cells around it.
// Everything here is plain math, so it can be tested without a phone.

export type Cell = { ix: number; iy: number };

export type FogOptions = {
  cellSizeM: number; // edge length of one cell in meters
  radiusCells: number; // how many cells around a place are uncovered (1 = 3x3)
  refLatitude: number; // latitude used to convert meters to degrees of longitude
};

export const FOG_DEFAULTS = { cellSizeM: 250, radiusCells: 1 } as const;

const METERS_PER_DEGREE_LAT = 111_320;

export function cellSizeDegrees(opts: FogOptions) {
  const dLat = opts.cellSizeM / METERS_PER_DEGREE_LAT;
  const dLng = opts.cellSizeM / (METERS_PER_DEGREE_LAT * Math.cos((opts.refLatitude * Math.PI) / 180));
  return { dLat, dLng };
}

// All cells that are uncovered by the given places.
export function uncoveredCells(
  places: { latitude: number; longitude: number }[],
  opts: FogOptions,
): Map<number, Set<number>> {
  const { dLat, dLng } = cellSizeDegrees(opts);
  const rows = new Map<number, Set<number>>(); // iy -> set of ix
  const r = Math.max(0, Math.round(opts.radiusCells));
  for (const p of places) {
    const cx = Math.floor(p.longitude / dLng);
    const cy = Math.floor(p.latitude / dLat);
    for (let dy = -r; dy <= r; dy++) {
      let row = rows.get(cy + dy);
      if (!row) rows.set(cy + dy, (row = new Set()));
      for (let dx = -r; dx <= r; dx++) row.add(cx + dx);
    }
  }
  return rows;
}

export function countCells(rows: Map<number, Set<number>>): number {
  let n = 0;
  for (const row of rows.values()) n += row.size;
  return n;
}

export function areaKm2(cellCount: number, opts: FogOptions): number {
  return (cellCount * opts.cellSizeM * opts.cellSizeM) / 1_000_000;
}

export type LatLng = { latitude: number; longitude: number };

// Joins cells that sit next to each other in a row into one rectangle,
// so the map has to draw far fewer holes in the fog.
export function holesFromCells(rows: Map<number, Set<number>>, opts: FogOptions): LatLng[][] {
  const { dLat, dLng } = cellSizeDegrees(opts);
  const holes: LatLng[][] = [];
  for (const [iy, row] of rows) {
    const xs = [...row].sort((a, b) => a - b);
    let start = xs[0];
    let prev = xs[0];
    const flush = (from: number, to: number) => {
      const west = from * dLng;
      const east = (to + 1) * dLng;
      const south = iy * dLat;
      const north = (iy + 1) * dLat;
      holes.push([
        { latitude: south, longitude: west },
        { latitude: south, longitude: east },
        { latitude: north, longitude: east },
        { latitude: north, longitude: west },
      ]);
    };
    for (let i = 1; i < xs.length; i++) {
      if (xs[i] === prev + 1) {
        prev = xs[i];
      } else {
        flush(start, prev);
        start = prev = xs[i];
      }
    }
    flush(start, prev);
  }
  return holes;
}

// A big rectangle around the city that gets the fog (the holes are cut out of it).
export function fogOuterRing(center: LatLng, halfSizeDeg = 1.2): LatLng[] {
  const { latitude: lat, longitude: lng } = center;
  return [
    { latitude: lat - halfSizeDeg, longitude: lng - halfSizeDeg },
    { latitude: lat - halfSizeDeg, longitude: lng + halfSizeDeg },
    { latitude: lat + halfSizeDeg, longitude: lng + halfSizeDeg },
    { latitude: lat + halfSizeDeg, longitude: lng - halfSizeDeg },
  ];
}
