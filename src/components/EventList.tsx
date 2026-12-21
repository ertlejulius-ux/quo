import { ArrowUpRight } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Linking, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Listing } from '@/api/calendars';
import { dayKey, plusDays } from '@/api/vienna';
import { formatDate } from '@/i18n/format';
import { feedback } from '@/lib/haptics';
import { kindColors, posterText } from '@/lib/tierColors';
import { fonts, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

const LARGE_DAYS = 4; // today and the next three days get big cards
const PAGE = 12;

// Events grouped by day: the first four days as large cards, everything after that as a compact list.
export function EventList({ events, today }: { events: Listing[]; today: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [shown, setShown] = useState(PAGE);

  const days = Array.from({ length: LARGE_DAYS }, (_, i) => plusDays(today, i));
  const byDay = (day: string) => events.filter((e) => dayKey(e.time) === day);
  const later = events.filter((e) => dayKey(e.time) >= plusDays(today, LARGE_DAYS));

  const title = (i: number, day: string) =>
    i === 0 ? t('calendar.group.today')
    : i === 1 ? t('calendar.group.tomorrow')
    : formatDate(new Date(day + 'T12:00:00Z'), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

  return (
    <View style={styles.list}>
      {days.map((day, i) => {
        const items = byDay(day);
        if (!items.length) return null;
        return (
          <View key={day} style={styles.group}>
            <AppText variant="heading" accessibilityRole="header">{title(i, day)}</AppText>
            {items.map((e) => <LargeCard key={e.source.name + e.title + e.time} event={e} />)}
          </View>
        );
      })}
      {later.length ? (
        <View style={styles.group}>
          <AppText variant="heading" accessibilityRole="header">{t('calendar.group.later')}</AppText>
          <View>
            {later.slice(0, shown).map((e) => <CompactRow key={e.source.name + e.title + e.time} event={e} />)}
          </View>
          {later.length > shown ? (
            <Button variant="ghost" title={t('calendar.group.more')} onPress={() => { feedback('tick'); setShown(shown + PAGE); }} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function open(url: string, failed: string) {
  Linking.openURL(url).catch(() => Alert.alert(failed));
}

function useWhen(event: Listing) {
  const { t } = useTranslation();
  return event.dayOnly
    ? t('calendar.group.allDay')
    : formatDate(new Date(event.time), { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Vienna' });
}

function LargeCard({ event }: { event: Listing }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const when = useWhen(event);
  const kind = event.kind ?? event.source.kind;
  const meta = [event.venue && !event.title.includes(event.venue) ? event.venue : '', event.source.name, event.saved ? t('calendar.saved') : '']
    .filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={t('calendar.group.a11y', { title: event.title, when })}
      onPress={() => open(event.url, t('calendar.linkUnavailable'))}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.7 }]}
    >
      <View style={[styles.bar, { backgroundColor: kindColors[kind] }]} />
      <View style={styles.cardBody}>
        <View style={styles.cardTop}>
          <AppText style={styles.time}>{when}</AppText>
          <View style={[styles.kind, { backgroundColor: kindColors[kind] }]}>
            <AppText variant="label" style={{ color: posterText.strong }}>{t(`calendar.filter.${kind}`)}</AppText>
          </View>
        </View>
        <AppText variant="heading" numberOfLines={3}>{event.title}</AppText>
        <View style={styles.cardBottom}>
          <AppText variant="secondary" style={styles.flex} numberOfLines={2}>{meta}</AppText>
          <ArrowUpRight size={18} color={colors.accent} />
        </View>
      </View>
    </Pressable>
  );
}

function CompactRow({ event }: { event: Listing }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const date = formatDate(new Date(event.time), { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'Europe/Vienna' });
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={t('calendar.group.a11y', { title: event.title, when: date })}
      onPress={() => open(event.url, t('calendar.linkUnavailable'))}
      style={styles.row}
    >
      <AppText variant="label" style={styles.date}>{date}</AppText>
      <View style={styles.flex}>
        <AppText variant="bodyStrong" numberOfLines={2}>{event.title}</AppText>
        <AppText variant="secondary" numberOfLines={1}>{event.source.name}</AppText>
      </View>
      <ArrowUpRight size={16} color={colors.muted} />
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  list: { gap: spacing.xl },
  group: { gap: spacing.md },
  flex: { flex: 1 },
  card: {
    flexDirection: 'row',
    backgroundColor: c.surface,
    borderRadius: radius.cardLarge + 6,
    borderWidth: 1,
    borderColor: c.line,
    overflow: 'hidden',
  },
  bar: { width: 6 },
  cardBody: { flex: 1, padding: spacing.lg, gap: spacing.sm },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  time: { fontFamily: fonts.headingBold, fontSize: 28, lineHeight: 32, color: c.text, fontVariant: ['tabular-nums'] },
  kind: { borderRadius: 12, paddingHorizontal: spacing.md, minHeight: 24, justifyContent: 'center' },
  cardBottom: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: c.line,
  },
  date: { width: 64 },
}));
