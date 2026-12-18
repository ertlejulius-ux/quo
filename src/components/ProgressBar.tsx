import { View } from 'react-native';

import { makeStyles, radius, useColors } from '@/theme';

type Props = {
  value: number; // 0..1
  color?: string;
  height?: number;
  accessibilityLabel: string;
};

export function ProgressBar({ value, color, height = 8, accessibilityLabel }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const fill = color ?? colors.accent;
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[styles.track, { height }]}
    >
      <View style={[styles.fill, { backgroundColor: fill, width: `${clamped * 100}%` }]} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  track: {
    width: '100%',
    backgroundColor: colors.line,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
  },
}));
