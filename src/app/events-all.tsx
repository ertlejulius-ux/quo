import { ArrowLeft } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, SectionList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import type { Listing } from '@/api/calendars';
import { dayKey } from '@/api/vienna';
import { AppText } from '@/components/AppText';
import { EventRow, useDayName } from '@/components/EventRow';
import { EventSheet } from '@/components/EventSheet';
import { IconButton } from '@/components/IconButton';
import { Pressable } from '@/components/Pressable';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { useMyProfile } from '@/hooks/queries';
import { useCityEvents } from '@/hooks/useCityEvents';
import { usePlans } from '@/hooks/usePlans';
import { type EventKind, eventKey, kindOf } from '@/lib/events';
import { feedback } from '@/lib/haptics';
import { goBack } from '@/lib/nav';
import { thisWeek } from '@/lib/pickEvents';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

const ORDER: EventKind[] = ['party', 'music', 'culture', 'sport', 'campus', 'film', 'market'];

// Everything that is on in the next seven days, by day. One kind at a time if someone wants.
export default function AllEventsScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const city = useMyProfile().data?.city_id ?? 'vienna';
  const { events, isGone, now, loading, failed, reload } = useCityEvents(city);
  const plans = usePlans();
  const dayName = useDayName(now);
  const [picked, setKind] = useState<EventKind | null>(null);
  const [open, setOpen] = useState<Listing | null>(null);

  const week = useMemo(() => thisWeek(events, now), [events, now]);
  const kinds = ORDER.filter((k) => week.some((e) => kindOf(e) === k));
  const kind = picked && kinds.includes(picked) ? picked : null;
  const sections = useMemo(() => {
    const days = new Map<string, Listing[]>();
    for (const e of week) {
      if (kind && kindOf(e) !== kind) continue;
      const day = dayKey(e.time);
      days.set(day, [...(days.get(day) ?? []), e]);
    }
    return [...days].map(([key, data]) => ({ key, data }));
  }, [week, kind]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <IconButton icon={<ArrowLeft size={24} color={colors.text} />} onPress={goBack} accessibilityLabel={t('common.back')} />
        <AppText variant="heading" accessibilityRole="header" style={styles.flex}>{t('events.all')}</AppText>
      </View>
      {kinds.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.kinds} contentContainerStyle={styles.kindsContent} accessibilityRole="tablist">
          {[null, ...kinds].map((k) => (
            <Pressable key={k ?? 'all'} accessibilityRole="tab" accessibilityState={{ selected: k === kind }} hitSlop={{ top: 4, bottom: 4 }}
              onPress={() => { if (k !== kind) feedback('tick'); setKind(k); }} style={[styles.kind, k === kind && styles.kindOn]}>
              <AppText variant="bodyStrong" style={{ color: k === kind ? colors.bg : colors.text }}>{t(`calendar.filter.${k ?? 'all'}`)}</AppText>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <SectionList
        sections={sections}
        keyExtractor={(e) => eventKey(e)}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
        renderSectionHeader={({ section }) => <AppText variant="heading" accessibilityRole="header" style={styles.day}>{dayName(section.data[0])}</AppText>}
        renderItem={({ item }) => <EventRow event={item} going={!!plans.planOf(item)} friends={plans.friendsAt(item)} onPress={() => setOpen(item)} />}
        ListEmptyComponent={loading ? <LoadingView /> : failed ? <ErrorView error={new Error('NETWORK')} onRetry={() => void reload()} />
          : <EmptyView title={t('events.none')} text={t('events.noneText')} />}
      />
      <EventSheet event={open} now={now} plans={plans} gone={!!open && !!plans.planOf(open) && isGone(open)} onClose={() => setOpen(null)} />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: layout.screenPadding - spacing.sm, paddingVertical: spacing.sm },
  kinds: { flexGrow: 0, flexShrink: 0 },
  kindsContent: { gap: spacing.sm, paddingHorizontal: layout.screenPadding, paddingVertical: spacing.sm },
  kind: { minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.pill, backgroundColor: colors.surface },
  kindOn: { backgroundColor: colors.text },
  list: { flexGrow: 1, paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xxxl },
  day: { paddingTop: spacing.lg, paddingBottom: spacing.md },
}));
