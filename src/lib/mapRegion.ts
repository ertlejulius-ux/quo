type Point = { latitude: number; longitude: number };
export type Region = Point & { latitudeDelta: number; longitudeDelta: number };

const CLOSEST = 0.04; // about four kilometres: one place alone still shows where it is

// A part of the map with every point on it and some room around. Null without points.
export function regionFor(points: Point[]): Region | null {
  if (!points.length) return null;
  const lat = points.map((p) => p.latitude);
  const lng = points.map((p) => p.longitude);
  const [south, north, west, east] = [Math.min(...lat), Math.max(...lat), Math.min(...lng), Math.max(...lng)];
  return {
    latitude: (south + north) / 2, longitude: (west + east) / 2,
    latitudeDelta: Math.min(120, Math.max(CLOSEST, (north - south) * 1.5)), longitudeDelta: Math.min(300, Math.max(CLOSEST, (east - west) * 1.5)),
  };
}
