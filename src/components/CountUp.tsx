import { useEffect, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import type { TextStyle } from 'react-native';

import { formatNumber } from '@/i18n/format';
import type { TextVariant } from '@/theme';

import { AppText } from './AppText';

type Props = {
  value: number;
  from?: number;
  duration?: number;
  variant?: TextVariant;
  style?: TextStyle;
  prefix?: string;
  suffix?: string;
};

// A number that counts up (e.g. streak, XP). Shows the final value right
// away if the user enabled "Reduce motion".
export function CountUp({
  value,
  from = 0,
  duration = 800,
  variant = 'title',
  style,
  prefix = '',
  suffix = '',
}: Props) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(from);

  useEffect(() => {
    if (reduceMotion) return; // no animation: we show `value` directly below
    let frame: number;
    const start = Date.now();
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(from + (value - from) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, from, duration, reduceMotion]);

  return (
    <AppText
      variant={variant}
      style={style}
      accessibilityLabel={`${prefix}${formatNumber(value)}${suffix}`}
    >
      {prefix}
      {formatNumber(reduceMotion ? value : shown)}
      {suffix}
    </AppText>
  );
}
