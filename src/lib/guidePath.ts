// Where the text of the guide goes and how the arrow runs. Plain numbers, no drawing.

type Hole = { x: number; y: number; right: number; bottom: number };
const ARROW = 44; // room between the text and the thing

export function bubbleTop({ hole, tall, height, safeTop, safeBottom }: { hole: Hole; tall: number; height: number; safeTop: number; safeBottom: number }) {
  const roomAbove = hole.y - safeTop;
  const roomBelow = height - safeBottom - hole.bottom;
  const above = roomBelow < tall + ARROW && roomAbove > roomBelow;
  const top = above ? hole.y - ARROW - tall : hole.bottom + ARROW;
  // Too little room on both sides (small phone, large text): lie over the lit part.
  return { above, top: Math.max(safeTop, Math.min(height - safeBottom - tall, top)) };
}

// A short, softly bent line from the text to just before the thing, with a small open tip.
export function arrowPath({ hole, above, edge, width }: { hole: Hole; above: boolean; edge: number; width: number }) {
  const target = above ? hole.y - 7 : hole.bottom + 7;
  const gap = above ? target - edge : edge - target;
  if (gap < 18) return null;
  const x = Math.max(36, Math.min(width - 36, (hole.x + hole.right) / 2));
  const side = x > width / 2 ? -1 : 1; // starts nearer to the middle
  const down = above ? 1 : -1;
  const from = { x: x + side * 10, y: edge + down * 7 };
  const bend = { x: x + side, y: (from.y + target) / 2 };
  const tip = (turn: number) => `${x + turn * 5.5} ${target - down * 5.5}`;
  return {
    line: `M${from.x} ${from.y}Q${bend.x} ${bend.y} ${x} ${target}`,
    head: `M${tip(-1)}L${x} ${target}L${tip(1)}`,
    length: Math.hypot(from.x - bend.x, from.y - bend.y) + Math.hypot(x - bend.x, target - bend.y) + 2,
  };
}
