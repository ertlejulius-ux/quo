import { type FogOptions, uncoveredCells } from './fog';

// Cells as "ix:iy" strings, so two snapshots of the map can be compared.
export function cellKeys(places: { latitude: number; longitude: number }[], opts: FogOptions): Set<string> {
  const keys = new Set<string>();
  for (const [iy, row] of uncoveredCells(places, opts)) {
    for (const ix of row) keys.add(`${ix}:${iy}`);
  }
  return keys;
}

export type NewCell = { col: number; row: number };

// Cells that are in `after` but not in `before`, as positions inside their own
// bounding box (0,0 = top-left, north is up). It carries no coordinates, so it can
// be drawn without ever showing where the cells are.
export function newCellsLayout(
  before: Set<string>,
  after: Set<string>,
): { cells: NewCell[]; cols: number; rows: number } | null {
  const added: { ix: number; iy: number }[] = [];
  for (const key of after) {
    if (before.has(key)) continue;
    const [ix, iy] = key.split(':').map(Number);
    added.push({ ix, iy });
  }
  if (added.length === 0) return null;
  const minX = Math.min(...added.map((c) => c.ix));
  const maxX = Math.max(...added.map((c) => c.ix));
  const minY = Math.min(...added.map((c) => c.iy));
  const maxY = Math.max(...added.map((c) => c.iy));
  return {
    cells: added.map((c) => ({ col: c.ix - minX, row: maxY - c.iy })),
    cols: maxX - minX + 1,
    rows: maxY - minY + 1,
  };
}
