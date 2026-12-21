import { CalendarRange, Library, Plus } from 'lucide-react-native';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import type { Listing } from '@/api/calendars';
import { fetchSubmittedEvents } from '@/api/eventSubmissions';
import type { CityId } from '@/api/types';
import { dayKey, plusDays } from '@/api/vienna';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { SourcesSheet, useCityEvents } from '@/components/CityCalendar';
import { CityPicker } from '@/components/CityPicker';
import {
  AllEventsSheet, DayStrip, EventDetails, EventRow, Highlight, type Item, toItem,
} from '@/components/EventPlanner';
import { AddEventSheet, WeekSheet } from '@/components/EventForms';
import { IconButton } from '@/components/IconButton';
import { Outings } from '@/components/Outings';
import { Screen } from '@/components/Screen';
import { useMyProfile, useToday } from '@/hooks/queries';
import { usePersonalEvents } from '@/store/personalEvents';
import { useSavedEvents } from '@/store/savedEvents';
import { makeStyles, spacing, useColors } from '@/theme';

// Events as a small planner: seven days on top, the chosen day's best event as a poster,
// the rest of the day as a short list below, all days in a sheet. Bookmarks keep events on this phone.
// The page does not scroll and has no sideways gestures, so swiping always changes the tab.
export default function EventsScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useStyles();
  const profile = useMyProfile().data;
  const [picked, pick] = useState<CityId>();
  const city = picked ?? profile?.city_id ?? 'vienna';
  const { events: listed, today, loading, failed } = useCityEvents(city, 'all');
  const submitted = useQuery({ queryKey: ['eventSubmissions', city], queryFn: () => fetchSubmittedEvents(city), staleTime: 5 * 60_000 });
  const personal = usePersonalEvents((s) => s.items);
  const prunePersonal = usePersonalEvents((s) => s.prune);
  // Calendar events, approved suggestions (and your own pending ones) and your private plans in one list.
  const events = useMemo<Listing[]>(() => {
    const mine = { city, name: t('calendar.filter.personal'), url: '', home: '', kind: 'personal' as const };
    const own: Listing[] = personal.map((p) => ({ title: p.title, time: p.time, url: p.url ?? '', venue: p.place, kind: 'personal', source: mine, personalId: p.id }));
    const sent: Listing[] = (submitted.data ?? []).filter((e) => e.status !== 'rejected').map((e) => ({
      title: e.title, time: Date.parse(e.starts_at), url: e.url ?? '', venue: e.place ?? undefined, kind: e.kind,
      source: { city, name: t('events.community'), url: '', home: '', kind: e.kind }, pending: e.status === 'pending',
    }));
    return [...listed, ...own, ...sent].sort((a, b) => a.time - b.time);
  }, [listed, personal, submitted.data, city, t]);
  const quests = useToday();
  const [day, setDay] = useState(today);
  const [open, setOpen] = useState<Item | null>(null);
  const [sheet, setSheet] = useState<'all' | 'week' | 'add' | 'sources' | null>(null);
  const saved = useSavedEvents((s) => s.saved);
  const prune = useSavedEvents((s) => s.prune);
  useEffect(() => { prune(); prunePersonal(); }, [prune, prunePersonal]);
  // "Meine Woche": what you kept plus your own plans, for the next seven days.
  const week = useMemo<Item[]>(() => {
    const end = plusDays(today, 7);
    const own = events.filter((e) => e.personalId).map(toItem);
    return [...saved, ...own].filter((e) => { const k = dayKey(e.time); return k >= today && k < end; }).sort((a, b) => a.time - b.time);
  }, [saved, events, today]);
  const savedCount = week.length;

  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    for (const e of events) { const k = dayKey(e.time); out[k] = (out[k] ?? 0) + 1; }
    return out;
  }, [events]);
  const ofDay = useMemo(() => events.filter((e) => dayKey(e.time) === day).map(toItem), [events, day]);
  // Campus first (that is who the app is for), then the next event with a real start time.
  const main = ofDay.find((e) => e.kind === 'campus') ?? ofDay.find((e) => !e.dayOnly) ?? ofDay[0];
  const more = ofDay.filter((e) => e !== main);
  const showOpen = (e: Item) => { setSheet(null); setOpen(e); };

  return (
    <Screen
      scroll={false}
      title={t('tabs.events')}
      headerRight={
        <View style={styles.actions}>
          <CityPicker compact value={city} onChange={pick} />
          <IconButton icon={<Plus size={22} color={colors.text} />} accessibilityLabel={t('events.add')} onPress={() => setSheet('add')} />
          <View>
            <IconButton icon={<CalendarRange size={22} color={colors.text} />} accessibilityLabel={t('events.week')} onPress={() => setSheet('week')} />
            {savedCount ? (
              <View style={styles.badge} pointerEvents="none">
                <AppText variant="label" style={styles.badgeText}>{savedCount}</AppText>
              </View>
            ) : null}
          </View>
        </View>
      }
    >
      <View style={styles.page}>
        <DayStrip today={today} value={day} onChange={setDay} counts={counts} />
        {loading && !events.length ? (
          <View style={styles.center}><ActivityIndicator color={colors.accent} /></View>
        ) : main ? (
          <>
            <Highlight event={main} today={today} onOpen={setOpen} />
            <View style={styles.listHead}>
              <AppText variant="label" style={styles.muted}>
                {more.length ? t('events.moreThatDay', { count: more.length }) : t('events.onlyThatDay')}
              </AppText>
              <Pressable accessibilityRole="button" hitSlop={10} onPress={() => setSheet('all')}>
                <AppText variant="label" style={{ color: colors.accent }}>{t('events.allDays')}</AppText>
              </Pressable>
            </View>
            {/* The rest of the day is a list, so it may scroll; the page around it does not. */}
            <FlatList
              style={styles.list}
              data={more}
              keyExtractor={(e) => e.key}
              renderItem={({ item }) => <EventRow event={item} today={today} onOpen={setOpen} />}
              ListFooterComponent={quests.data ? <Outings day={quests.data.date} dailyDone={quests.data.completed_slot !== null} /> : undefined}
              showsVerticalScrollIndicator={false}
            />
          </>
        ) : (
          <View style={styles.center}>
            <AppText variant="secondary" style={styles.centerText}>
              {failed.length && !events.length ? t('calendar.unavailable') : t('events.nothingDay')}
            </AppText>
            <Button variant="secondary" title={t('events.allCount', { count: events.length })} onPress={() => setSheet('all')} />
          </View>
        )}
      </View>

      <AllEventsSheet visible={sheet === 'all'} onClose={() => setSheet(null)} events={events} today={today} onOpen={showOpen}
        top={<Button variant="ghost" title={t('calendar.sourcesTitle')} icon={<Library size={18} color={colors.text} />} onPress={() => setSheet('sources')} />} />
      <WeekSheet visible={sheet === 'week'} onClose={() => setSheet(null)} today={today} items={week} onOpen={showOpen} />
      <AddEventSheet key={day} visible={sheet === 'add'} onClose={() => { setSheet(null); void submitted.refetch(); }} city={city} today={today} day={day} />
      <SourcesSheet city={city} visible={sheet === 'sources'} onClose={() => setSheet(null)} />
      <EventDetails event={open} today={today} onClose={() => setOpen(null)} />
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  page: { flex: 1, gap: spacing.md },
  listHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  list: { flex: 1, marginHorizontal: -4 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  badge: { position: 'absolute', top: 2, right: 2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4,
    backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: c.onDeep, fontSize: 11, lineHeight: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  centerText: { textAlign: 'center' },
  muted: { color: c.muted },
}));
