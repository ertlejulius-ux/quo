import { Check, ChevronRight } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Listing } from '@/api/calendars';
import { dayKey, plusDays } from '@/api/vienna';
import type { Goer } from '@/hooks/usePlans';
import { formatDate } from '@/i18n/format';
import { kindOf, placeOf } from '@/lib/events';
import { feedback } from '@/lib/haptics';
import { kindColors } from '@/lib/tierColors';
import { makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Pressable } from './Pressable';

const ZONE = 'Europe/Vienna';
export const clockOf = (e: Listing) => (e.dayOnly ? null : formatDate(new Date(e.time), { hour: '2-digit', minute: '2-digit', timeZone: ZONE }));

// "Today", "Tomorrow", "Saturday".
export function useDayName(now: number) {
  const { t } = useTranslation();
  const today = dayKey(now);
  return (e: Listing) => {
    const day = dayKey(e.time);
    return day === today ? t('calendar.group.today') : day === plusDays(today, 1) ? t('calendar.group.tomorrow')
      : formatDate(new Date(e.time), { weekday: 'long', timeZone: ZONE });
  };
}

// "Lena is going", "Lena and Omar are going", "Lena and 2 others are going".
export function useGoingWords() {
  const { t } = useTranslation();
  return (people: Goer[]) => (!people.length ? null
    : people.length === 1 ? t('events.friendOne', { name: people[0].display_name })
    : people.length === 2 ? t('events.friendTwo', { name: people[0].display_name, other: people[1].display_name })
    : t('events.friendMore', { name: people[0].display_name, others: people.length - 1 }));
}

type Props = { event: Listing; friends: Goer[]; going?: boolean; day?: string; onPress: () => void };

// One event as a line: when on the left, what and where next to it. `day` for lists that are not sorted by day.
export function EventRow({ event, friends, going, day, onPress }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t, i18n } = useTranslation();
  const who = useGoingWords()(friends);
  const clock = clockOf(event);
  return (
    <Pressable accessibilityRole="button" onPress={() => { feedback('tick'); onPress(); }} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      <View style={[styles.bar, { backgroundColor: kindColors[kindOf(event)] }]} />
      {/* "08:00 PM" is wider than "20:00". */}
      <View style={[styles.when, i18n.language.startsWith('en') && styles.whenWide]}>
        {day ? <AppText variant="label" numberOfLines={1} adjustsFontSizeToFit>{day}</AppText> : null}
        {clock ? <AppText variant="bodyStrong" numberOfLines={1} adjustsFontSizeToFit>{clock}</AppText> : day ? null : <AppText variant="label">{t('events.noTime')}</AppText>}
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={2}>{event.title}</AppText>
        <AppText variant="secondary" numberOfLines={1}>{[t(`calendar.filter.${kindOf(event)}`), placeOf(event)].filter(Boolean).join(' · ')}</AppText>
        {who ? <AppText variant="label" style={{ color: colors.accent }} numberOfLines={1}>{who}</AppText> : null}
      </View>
      {going ? <Check size={20} color={colors.accent} accessibilityLabel={t('events.going')} /> : <ChevronRight size={18} color={colors.muted} />}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 68, paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.line },
  bar: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  when: { width: 58 },
  whenWide: { width: 78 },
  text: { flex: 1, gap: 2 },
}));
