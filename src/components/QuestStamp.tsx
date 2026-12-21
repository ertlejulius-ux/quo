import { usePersonal } from '@/store/style';
import { Check, Star, Zap, Compass, Crown } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, StyleSheet, View } from 'react-native';

import { feedback, stampTiming, stopHaptics } from '@/lib/haptics';
import { useColors } from '@/theme';

export const StampIcons = [Check, Star, Zap, Compass, Crown];

// One timeline for the seal, its impression and the final ring.
export function QuestStamp({ level = false }: { level?: boolean }) {
  const colors = useColors();
  const Icon = StampIcons[usePersonal('stamp')] ?? Check;
  const [time] = useState(() => new Animated.Value(0));
  const { press, release, finish } = stampTiming;
  useEffect(() => {
    time.setValue(0);
    let cancelled = false;
    const stop = () => {
      cancelled = true;
      time.stopAnimation();
      time.setValue(finish);
      stopHaptics();
    };
    const state = AppState.addEventListener('change', next => {
      if (next !== 'active') stop();
    });
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', reduced => {
      if (reduced) time.setValue(finish);
    });
    const timer = setTimeout(async () => {
      const reduced = await AccessibilityInfo.isReduceMotionEnabled().catch(() => true);
      if (cancelled || AppState.currentState !== 'active') return;
      feedback(level ? 'level' : 'quest');
      if (reduced) time.setValue(finish);
      else Animated.timing(time, {
        toValue: finish, duration: finish, easing: Easing.linear, useNativeDriver: true,
      }).start();
    }, 160);
    return () => {
      clearTimeout(timer);
      motion.remove();
      state.remove();
      stop();
    };
  }, [level, time, finish]);

  const at = (inputRange: number[], outputRange: number[]) =>
    time.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  return (
    <View style={styles.frame} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.ring, {
        borderColor: colors.accent,
        opacity: at([0, press, release, finish], [0, 0, 0.85, 0]),
        transform: [{ scale: at([press, release, finish], [0.8, 1.21, 1.55]) }],
      }]} />
      <Animated.View style={[styles.seal, {
        backgroundColor: colors.brand, borderColor: colors.accent,
        opacity: at([0, 100], [0, 1]),
        transform: [{ scale: at([0, 100, press, release], [0.68, 1.12, 0.94, 1]) }],
      }]}>
        <Animated.View style={{
          opacity: at([100, press], [0, 1]),
          transform: [{ scale: at([100, press, release], [0.6, 1.08, 1]) }],
        }}>
          <Icon size={44} strokeWidth={2.8} color={colors.onDeep} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { height: 128, width: 128, justifyContent: 'center', alignItems: 'center' },
  seal: { height: 80, width: 80, borderRadius: 40, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', height: 80, width: 80, borderRadius: 40, borderWidth: 2 },
});
