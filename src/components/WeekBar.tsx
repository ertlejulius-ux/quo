import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { WeekDay } from '@/api/types';
import { weekStatus } from '@/lib/weekLine';
import { makeStyles, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { WeekLine } from './WeekLine';

type Props = { week: WeekDay[]; today: string };

// A thin progress bar for the week: one segment per day. Tap it to open the
// full week line with the weekdays and dates.
export function WeekBar({ week, today }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const done = week.filter((day) => weekStatus(day, today) === 'complete').length;

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('week.barA11y', { done })}
        accessibilityHint={t('week.barHint')}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={styles.row}
      >
        <View style={styles.segments}>
          {week.map((day) => {
            const status = weekStatus(day, today);
            return (
              <View
                key={day.date}
                style={[
                  styles.segment,
                  status === 'complete' && styles.complete,
                  status === 'frozen' && styles.frozen,
                  status === 'today' && styles.today,
                ]}
              />
            );
          })}
        </View>
        <AppText variant="label" style={styles.count}>{t('week.barLabel', { done })}</AppText>
      </Pressable>
      {open ? <WeekLine compact week={week} today={today} /> : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  segments: { flex: 1, flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 6, borderRadius: radius.pill, backgroundColor: colors.line },
  complete: { backgroundColor: colors.accent },
  frozen: { backgroundColor: colors.tint, borderWidth: 1, borderColor: colors.accent },
  today: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.accent },
  count: { fontVariant: ['tabular-nums'] },
}));
