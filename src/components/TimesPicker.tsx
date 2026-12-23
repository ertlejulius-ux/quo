import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatDate } from '@/i18n/format';
import { feedback } from '@/lib/haptics';
import type { Times } from '@/lib/lock/block';
import { makeStyles, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { Pressable } from './Pressable';
import { Wheel } from './Wheel';

const STEP = 30;
const hours = Array.from({ length: 1440 / STEP }, (_, i) => i * STEP);
const clock = (minutes: number) => formatDate(new Date(2027, 0, 4, 0, minutes), { hour: 'numeric', minute: '2-digit', timeZone: undefined });
const weekday = (day: number, width: 'short' | 'long') => formatDate(new Date(2027, 0, 3 + day), { weekday: width, timeZone: undefined }).replace('.', ''); // 4 January 2027 is a Monday
const week = [1, 2, 3, 4, 5, 6, 7];

export const nightTimes: Times = { from: 22 * 60, to: 8 * 60, days: week };

// From when to when the apps stay closed, and on which days that starts.
export function TimesPicker({ value, onChange }: { value: Times; onChange: (next: Times) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const labels = hours.map(clock);
  const wheel = (key: 'from' | 'to') => (
    <View style={styles.flex}>
      <AppText variant="label" style={styles.centered}>{t(`lock.hours.${key}`)}</AppText>
      <Wheel small values={labels} index={value[key] / STEP} label={t(`lock.hours.${key}`)} onChange={(i) => onChange({ ...value, [key]: i * STEP })} />
    </View>
  );
  function toggle(day: number) {
    const on = value.days.includes(day);
    if (on && value.days.length === 1) return; // no day at all is what the switch is for
    feedback('tick');
    onChange({ ...value, days: on ? value.days.filter((d) => d !== day) : [...value.days, day].sort((a, b) => a - b) });
  }
  return (
    <View style={styles.wrap}>
      <View style={styles.wheels}>{wheel('from')}{wheel('to')}</View>
      <View style={styles.days}>
        {week.map((day) => {
          const on = value.days.includes(day);
          return (
            <Pressable key={day} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={weekday(day, 'long')}
              onPress={() => toggle(day)} style={[styles.day, on && styles.on]}>
              <AppText variant="label" maxFontSizeMultiplier={1.3} style={on ? styles.onText : undefined}>{weekday(day, 'short')}</AppText>
            </Pressable>
          );
        })}
      </View>
      {value.to === value.from ? <AppText variant="bodyStrong" accessibilityLiveRegion="polite">{t('lock.hours.same')}</AppText>
        : value.to < value.from ? <AppText variant="secondary">{t('lock.hours.night', { time: clock(value.to) })}</AppText> : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { gap: spacing.lg },
  wheels: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1, gap: spacing.xs },
  centered: { textAlign: 'center' },
  days: { flexDirection: 'row', gap: spacing.xs },
  day: {
    flex: 1, minHeight: 44, borderRadius: radius.control, borderWidth: 1, borderColor: colors.line,
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
  },
  on: { backgroundColor: colors.brand, borderColor: colors.brand },
  onText: { color: colors.onDeep },
}));
