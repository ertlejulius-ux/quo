import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, View } from 'react-native';

import { feedback } from '@/lib/haptics';
import { fonts, makeStyles, radius, spacing } from '@/theme';

type Props = {
  values: string[];
  index: number;
  onChange: (index: number) => void;
  label: string; // for the screen reader
  spoken?: (index: number) => string;
  unit?: string;
  small?: boolean; // three lower rows, smaller letters
};

// A wheel to turn, like the timer on the phone.
export function Wheel({ values, index, onChange, label, spoken, unit, small = false }: Props) {
  const styles = useStyles();
  const ROW = small ? 44 : 56;
  const side = small ? 1 : 2; // rows above and below
  const start = Math.max(0, Math.min(values.length - 1, index));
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
  }, [start, ROW]);

  const at = (offset: number) => Math.max(0, Math.min(values.length - 1, Math.round(offset / ROW)));
  function settle(offset: number) {
    const now = at(offset);
    if (now === settled.current) return;
    settled.current = now;
    onChange(now);
  }
  function onScroll(offset: number) {
    const now = at(offset);
    if (now !== passed.current) {
      passed.current = now;
      feedback('tick');
    }
    // The browser never says when scrolling has ended.
    if (Platform.OS !== 'web') return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => settle(offset), 160);
  }
  const step = (by: number) => {
    const next = Math.max(0, Math.min(values.length - 1, settled.current + by));
    list.current?.scrollTo({ y: next * ROW, animated: true });
    settle(next * ROW);
  };

  return (
    <View style={[styles.wheel, { height: ROW * (2 * side + 1) }]} accessible accessibilityRole="adjustable" accessibilityLabel={label}
      accessibilityValue={{ text: spoken?.(start) ?? values[start] }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}>
      <View style={[styles.band, { top: ROW * side, height: ROW }]} pointerEvents="none" />
      <Animated.ScrollView
        ref={list}
        style={{ height: ROW * (2 * side + 1) }}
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
        contentContainerStyle={{ paddingVertical: ROW * side }}
      >
        {values.map((text, i) => {
          const range = [i - 2, i - 1, i, i + 1, i + 2].map((n) => n * ROW);
          return (
            <Animated.Text key={text} allowFontScaling={false} style={[styles.value, { height: ROW, lineHeight: ROW }, small && styles.small, {
              opacity: y.interpolate({ inputRange: range, outputRange: [0.12, 0.35, 1, 0.35, 0.12], extrapolate: 'clamp' }),
              transform: [
                { perspective: 600 },
                { rotateX: y.interpolate({ inputRange: range, outputRange: ['-48deg', '-26deg', '0deg', '26deg', '48deg'], extrapolate: 'clamp' }) },
                { scale: y.interpolate({ inputRange: range, outputRange: [0.62, 0.76, 1, 0.76, 0.62], extrapolate: 'clamp' }) },
              ],
            }]}>
              {text}
            </Animated.Text>
          );
        })}
      </Animated.ScrollView>
      {unit ? <Animated.Text allowFontScaling={false} style={[styles.unit, { top: ROW * side, height: ROW, lineHeight: ROW }]} pointerEvents="none">{unit}</Animated.Text> : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wheel: { justifyContent: 'center' },
  band: { position: 'absolute', left: 0, right: 0, borderRadius: radius.control, backgroundColor: colors.tint },
  value: { textAlign: 'center', color: colors.text, fontFamily: fonts.headingBold, fontSize: 40, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  small: { fontSize: 24, letterSpacing: -0.5 },
  unit: { position: 'absolute', left: '50%', marginLeft: 48 + spacing.sm, color: colors.muted, fontFamily: fonts.bodyMedium, fontSize: 17 },
}));
