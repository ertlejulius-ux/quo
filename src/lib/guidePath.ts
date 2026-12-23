// Where the text of the guide goes and how the arrow runs. Plain numbers, no drawing.

type Hole = { x: number; y: number; right: number; bottom: number };
const ARROW = 64; // room between the text and the thing

export function bubbleTop({ hole, tall, height, safeTop, safeBottom }: { hole: Hole; tall: number; height: number; safeTop: number; safeBottom: number }) {
  const roomAbove = hole.y - safeTop;
  const roomBelow = height - safeBottom - hole.bottom;
  const above = roomBelow < tall + ARROW && roomAbove > roomBelow;
  const top = above ? hole.y - ARROW - tall : hole.bottom + ARROW;
  // Too little room on both sides (small phone, large text): lie over the lit part.
  return { above, top: Math.max(safeTop, Math.min(height - safeBottom - tall, top)) };
}

// A slightly bent line from the edge of the text to just before the thing.
export function arrowPath({ hole, above, edge, width }: { hole: Hole; above: boolean; edge: number; width: number }) {
  const target = above ? hole.y - 8 : hole.bottom + 8;
  const gap = above ? target - edge : edge - target;
  if (gap < 20) return null;
  const x = Math.max(36, Math.min(width - 36, (hole.x + hole.right) / 2));
  const side = x > width / 2 ? -1 : 1; // starts nearer to the middle
  const from = { x: x + side * Math.min(44, width / 8), y: above ? edge + 8 : edge - 8 };
  const bend = { x: from.x, y: (from.y + target) / 2 + (above ? 8 : -8) };
  const angle = Math.atan2(target - bend.y, x - bend.x);
  const wing = (turn: number) => `${x - 13 * Math.cos(angle + turn)} ${target - 13 * Math.sin(angle + turn)}`;
  return {
    line: `M${from.x} ${from.y}Q${bend.x} ${bend.y} ${x} ${target}`,
    head: `M${wing(0.55)}L${x} ${target}L${wing(-0.55)}`,
    length: Math.hypot(from.x - bend.x, from.y - bend.y) + Math.hypot(x - bend.x, target - bend.y) + 2,
  };
}
