import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles, radius, useColors } from '@/theme';

type Props = {
  value: number; // 0..1
  color?: string;
  height?: number;
  from?: number; // where the bar starts when it first appears (default 0)
  duration?: number;
  accessibilityLabel: string;
};

export function ProgressBar({ value, color, height = 8, from = 0, duration = 700, accessibilityLabel }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const fill = color ?? colors.accent;
  const clamped = Math.max(0, Math.min(1, value));
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? clamped : Math.max(0, Math.min(1, from)));

  useEffect(() => {
    progress.value = reduceMotion ? clamped : withTiming(clamped, { duration });
  }, [clamped, reduceMotion, progress, duration]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[styles.track, { height }]}
    >
      <Animated.View style={[styles.fill, { backgroundColor: fill }, fillStyle]} />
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
