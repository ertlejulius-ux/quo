import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import type { WeekDay } from '@/api/types';
import { formatDate } from '@/i18n/format';
import { weekStatus, type WeekStatus } from '@/lib/weekLine';
import { makeStyles, spacing, useColors, radius } from '@/theme';

import { AppText } from './AppText';

type Props = {
  week: WeekDay[]; // Monday..Sunday
  today: string;
  compact?: boolean;
};

const SIZE = 28;

// The week line: seven evenly spaced days, each with its own shape.
// complete = filled cell with a check, today = open cell with a dot,
// missed = open cell with a dash, frozen = diamond, future = small dot.
export function WeekLine({ week, today, compact }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.row} accessibilityRole="list" accessibilityLabel={t('week.a11y')}>
      {week.map((day) => {
        const status = weekStatus(day, today);
        const date = new Date(`${day.date}T12:00:00Z`);
        const isToday = day.date === today;
        return (
          <View
            key={day.date}
            style={[styles.day, compact && styles.compact, compact && isToday && styles.selected]}
            accessible
            accessibilityRole="text"
            accessibilityLabel={`${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}: ${t(`week.status.${status}`)}`}
          >
            {!compact && <DayShape status={status} />}
            <AppText variant="label" style={[isToday && styles.todayLabel, compact && isToday && styles.white]}>
              {formatDate(date, { weekday: 'narrow' })}
            </AppText>
            {compact && (status === 'complete' || status === 'frozen' ? (
              <DayShape status={status} size={19} />
            ) : (
              <AppText variant="secondary" style={isToday && styles.white}>{date.getUTCDate()}</AppText>
            ))}
          </View>
        );
      })}
    </View>
  );
}

export function DayShape({ status, size = SIZE }: { status: WeekStatus; size?: number }) {
  const colors = useColors();
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" accessible={false}>
      {status === 'complete' ? (
        <>
          <Rect x={2} y={2} width={24} height={24} rx={8} fill={colors.accent} />
          <Path d="M9 14.5l3.6 3.6L19.5 10.5" fill="none" stroke={colors.onAccent} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : null}
      {status === 'today' ? (
        <>
          <Rect x={2.5} y={2.5} width={23} height={23} rx={8} fill="none" stroke={colors.accent} strokeWidth={2.4} />
          <Circle cx={14} cy={14} r={3.2} fill={colors.accent} />
        </>
      ) : null}
      {status === 'missed' ? (
        <>
          <Rect x={3} y={3} width={22} height={22} rx={7.5} fill="none" stroke={colors.muted} strokeWidth={1.6} />
          <Path d="M10 14h8" stroke={colors.muted} strokeWidth={1.8} strokeLinecap="round" />
        </>
      ) : null}
      {status === 'frozen' ? (
        <>
          <Rect
            x={6}
            y={6}
            width={16}
            height={16}
            rx={4}
            transform="rotate(45 14 14)"
            fill={colors.tint}
            stroke={colors.text}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <Path d="M14 9.5v9M10.1 11.8l7.8 4.4M17.9 11.8l-7.8 4.4" stroke={colors.text} strokeWidth={1.4} strokeLinecap="round" />
        </>
      ) : null}
      {status === 'future' || status === 'before' ? (
        <Circle cx={14} cy={14} r={3} fill={colors.muted} opacity={status === 'before' ? 0.45 : 0.8} />
      ) : null}
    </Svg>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  day: {
    alignItems: 'center',
    gap: spacing.xs,
    minWidth: 36,
  },
  compact: { borderRadius: radius.pill, paddingVertical: 7, flex: 1, minWidth: 0, maxWidth: 40 },
  selected: { backgroundColor: colors.brand },
  white: { color: colors.onDeep },
  todayLabel: {
    color: colors.text,
  },
}));
