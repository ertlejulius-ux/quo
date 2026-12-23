import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { feedback } from '@/lib/haptics';
import { fonts, makeStyles, radius, spacing } from '@/theme';

const STEP = 5;
const MAX = 120;
const values = Array.from({ length: MAX / STEP + 1 }, (_, i) => i * STEP);
const ROW = 56;
const VISIBLE = 5;

// Turn the wheel to choose minutes, 0 to 2 hours. Works like the timer wheel on the phone.
export function TimeWheel({ value, onChange }: { value: number; onChange: (minutes: number) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const start = Math.max(0, Math.min(values.length - 1, Math.round(value / STEP)));
  const [y] = useState(() => new Animated.Value(start * ROW));
  const list = useRef<React.ComponentRef<typeof Animated.ScrollView>>(null);
  const passed = useRef(start); // the row in the middle right now
  const settled = useRef(start); // the last one reported
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // The saved value arrived later or changed somewhere else.
  useEffect(() => {
    if (start === settled.current) return;
    settled.current = start;
    passed.current = start;
    list.current?.scrollTo({ y: start * ROW, animated: false });
  }, [start]);

  const at = (offset: number) => Math.max(0, Math.min(values.length - 1, Math.round(offset / ROW)));
  function settle(offset: number) {
    const index = at(offset);
    if (index === settled.current) return;
    settled.current = index;
    onChange(values[index]);
  }
  function onScroll(offset: number) {
    const index = at(offset);
    if (index !== passed.current) {
      passed.current = index;
      feedback('tick');
    }
    // The browser never says when scrolling has ended.
    if (Platform.OS !== 'web') return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => settle(offset), 160);
  }
  const step = (by: number) => {
    const index = Math.max(0, Math.min(values.length - 1, settled.current + by));
    list.current?.scrollTo({ y: index * ROW, animated: true });
    settle(index * ROW);
  };

  return (
    <View style={styles.wheel} accessible accessibilityRole="adjustable" accessibilityLabel={t('rules.timeTitle')}
      accessibilityValue={{ text: t('rules.minutesLong', { count: value }) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}>
      <View style={styles.band} pointerEvents="none" />
      <Animated.ScrollView
        ref={list}
        style={styles.list}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        contentOffset={{ x: 0, y: start * ROW }}
        onLayout={() => { if (Platform.OS !== 'ios') list.current?.scrollTo({ y: settled.current * ROW, animated: false }); }}
        snapToInterval={ROW}
        decelerationRate="fast"
        scrollEventThrottle={16}
        // eslint-disable-next-line react-hooks/refs -- runs while scrolling, never while drawing
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], {
          useNativeDriver: Platform.OS !== 'web',
          listener: (e: { nativeEvent: { contentOffset: { y: number } } }) => onScroll(e.nativeEvent.contentOffset.y),
        })}
        onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.y)}
        onScrollEndDrag={(e) => { if (Math.abs(e.nativeEvent.velocity?.y ?? 0) < 0.05) settle(e.nativeEvent.contentOffset.y); }}
        contentContainerStyle={styles.content}
      >
        {values.map((minutes, i) => {
          const range = [i - 2, i - 1, i, i + 1, i + 2].map((n) => n * ROW);
          return (
            <Animated.Text key={minutes} allowFontScaling={false} style={[styles.number, {
              opacity: y.interpolate({ inputRange: range, outputRange: [0.12, 0.35, 1, 0.35, 0.12], extrapolate: 'clamp' }),
              transform: [
                { perspective: 600 },
                { rotateX: y.interpolate({ inputRange: range, outputRange: ['-48deg', '-26deg', '0deg', '26deg', '48deg'], extrapolate: 'clamp' }) },
                { scale: y.interpolate({ inputRange: range, outputRange: [0.62, 0.76, 1, 0.76, 0.62], extrapolate: 'clamp' }) },
              ],
            }]}>
              {minutes}
            </Animated.Text>
          );
        })}
      </Animated.ScrollView>
      <Animated.Text allowFontScaling={false} style={styles.unit} pointerEvents="none">{t('rules.unit')}</Animated.Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wheel: { height: ROW * VISIBLE, justifyContent: 'center' },
  list: { height: ROW * VISIBLE },
  content: { paddingVertical: ROW * 2 },
  band: { position: 'absolute', left: 0, right: 0, top: ROW * 2, height: ROW, borderRadius: radius.control, backgroundColor: colors.tint },
  number: {
    height: ROW, lineHeight: ROW, textAlign: 'center', color: colors.text,
    fontFamily: fonts.headingBold, fontSize: 40, letterSpacing: -1, fontVariant: ['tabular-nums'],
  },
  unit: { position: 'absolute', left: '50%', marginLeft: 48 + spacing.sm, top: ROW * 2, height: ROW, lineHeight: ROW, color: colors.muted, fontFamily: fonts.bodyMedium, fontSize: 17 },
}));
