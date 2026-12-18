import { Check } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatDate } from '@/i18n/format';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';

type Props = {
  week: { date: string; done: boolean }[]; // Monday..Sunday
  today: string;
};

// Seven circles, Monday to Sunday. Filled = quest done that day.
export function WeekStreak({ week, today }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      {week.map((day) => {
        const date = new Date(`${day.date}T12:00:00Z`);
        const label = formatDate(date, { weekday: 'narrow' });
        const isToday = day.date === today;
        return (
          <View
            key={day.date}
            style={styles.day}
            accessible
            accessibilityLabel={`${formatDate(date, { weekday: 'long' })}: ${
              day.done ? t('today.dayDone') : t('today.dayOpen')
            }`}
          >
            <View style={[styles.circle, day.done && styles.done, isToday && !day.done && styles.today]}>
              {day.done ? <Check size={16} color={colors.onAccent} strokeWidth={2.5} /> : null}
            </View>
            <AppText variant="label" style={isToday ? styles.todayLabel : undefined}>
              {label}
            </AppText>
          </View>
        );
      })}
    </View>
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
  },
  circle: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  done: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  today: {
    borderColor: colors.text,
  },
  todayLabel: {
    color: colors.text,
  },
}));
