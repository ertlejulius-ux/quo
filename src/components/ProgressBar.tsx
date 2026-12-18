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
  accessibilityLabel: string;
};

export function ProgressBar({ value, color, height = 8, accessibilityLabel }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const fill = color ?? colors.accent;
  const clamped = Math.max(0, Math.min(1, value));
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? clamped : 0);

  useEffect(() => {
    progress.value = reduceMotion ? clamped : withTiming(clamped, { duration: 700 });
  }, [clamped, reduceMotion, progress]);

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
