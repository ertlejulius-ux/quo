import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useColors } from '@/theme';

import { AppText } from './AppText';

// The week as a ring: as many parts as quests someone planned, one fills up per quest.
export function WeekRing({ goal, done, size = 56, showCount }: { goal: number; done: number; size?: number; showCount?: boolean }) {
  const colors = useColors();
  const stroke = Math.max(5, Math.round(size / 10));
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const part = length / goal;
  const gap = Math.min(part * 0.4, stroke + size / 24); // round ends need room
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        {Array.from({ length: goal }, (_, i) => (
          <Circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
            stroke={i < done ? colors.accent : colors.line}
            strokeDasharray={`${part - gap} ${length - part + gap}`}
            strokeDashoffset={-(i * part + gap / 2)} />
        ))}
      </Svg>
      {showCount ? (
        <AppText variant={size > 100 ? 'display' : 'bodyStrong'} style={{ fontVariant: ['tabular-nums'] }}>{done}</AppText>
      ) : null}
    </View>
  );
}
