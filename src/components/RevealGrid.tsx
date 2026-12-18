import { View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';

import type { NewCell } from '@/lib/reveal';
import { useColors } from '@/theme';

type Props = { cells: NewCell[]; cols: number; rows: number; size?: number };

const MAX = 7;

// The cells a quest just uncovered, drawn as plain squares: no map, no coordinates.
// They fade in one after the other, or just appear when Reduce Motion is on.
export function RevealGrid({ cells, cols, rows, size = 120 }: Props) {
  const colors = useColors();
  const c = Math.min(cols, MAX);
  const r = Math.min(rows, MAX);
  const gap = 4;
  const cell = Math.floor((size - gap * (Math.max(c, r) - 1)) / Math.max(c, r));
  const visible = cells.filter((x) => x.col < MAX && x.row < MAX);
  return (
    <View style={{ width: c * cell + (c - 1) * gap, height: r * cell + (r - 1) * gap }} accessible={false}>
      {visible.map((x, i) => (
        <Animated.View
          key={`${x.col}:${x.row}`}
          entering={FadeIn.duration(220).delay(i * 60).reduceMotion(ReduceMotion.System)}
          style={{
            position: 'absolute',
            left: x.col * (cell + gap),
            top: x.row * (cell + gap),
            width: cell,
            height: cell,
            borderRadius: Math.max(3, cell * 0.28),
            backgroundColor: colors.accent,
          }}
        />
      ))}
    </View>
  );
}
