import Svg, { Rect } from 'react-native-svg';

import { useColors } from '@/theme';

type Props = {
  size?: number;
  color?: string;
  // Force the simplified four-corner version. Below 28 points it is used automatically.
  simple?: boolean;
};

// "The opening in the fog": the map's square cells in a three-by-three arrangement,
// with the middle left open. It is a brand detail only. It never shows a real place
// and it never stands for a reward.
export function RevealMark({ size = 48, color, simple }: Props) {
  const colors = useColors();
  const ink = color ?? colors.accent;
  const corners = simple ?? size < 28;

  // 3 cells of 13 with 4.5 gaps fill the 48 box exactly.
  const cell = 13;
  const gap = 4.5;
  const at = (i: number) => i * (cell + gap);

  if (corners) {
    // Four recognizable corners: bigger cells so they survive at launcher size.
    const c = 18;
    const o = 48 - c;
    return (
      <Svg width={size} height={size} viewBox="0 0 48 48" accessible={false}>
        {[
          [0, 0],
          [o, 0],
          [0, o],
          [o, o],
        ].map(([x, y]) => (
          <Rect key={`${x}-${y}`} x={x} y={y} width={c} height={c} rx={5} fill={ink} />
        ))}
      </Svg>
    );
  }

  const cells: { x: number; y: number; edge: boolean }[] = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      if (row === 1 && col === 1) continue; // the opening
      cells.push({ x: at(col), y: at(row), edge: (row + col) % 2 === 1 });
    }
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessible={false}>
      {cells.map((c) => (
        // Corner cells are solid, edge cells soft: the fog thins towards the opening.
        <Rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width={cell} height={cell} rx={4} fill={ink} opacity={c.edge ? 0.42 : 1} />
      ))}
    </Svg>
  );
}
