import { Bookmark, Library } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import type { CityId } from '@/api/types';
import { dayKey } from '@/api/vienna';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { SourcesSheet, useCityEvents } from '@/components/CityCalendar';
import { CityPicker } from '@/components/CityPicker';
import {
  AllEventsSheet, DayStrip, EventDetails, EventRow, Highlight, type Item, SavedSheet, toItem,
} from '@/components/EventPlanner';
import { IconButton } from '@/components/IconButton';
import { Outings } from '@/components/Outings';
import { Screen } from '@/components/Screen';
import { useMyProfile, useToday } from '@/hooks/queries';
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
  const { events, today, loading, failed } = useCityEvents(city, 'all');
  const quests = useToday();
  const [day, setDay] = useState(today);
  const [open, setOpen] = useState<Item | null>(null);
  const [sheet, setSheet] = useState<'all' | 'saved' | 'sources' | null>(null);
  const savedCount = useSavedEvents((s) => s.saved.length);
  const prune = useSavedEvents((s) => s.prune);
  useEffect(() => { prune(); }, [prune]);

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
          <View>
            <IconButton icon={<Bookmark size={22} color={colors.text} />} accessibilityLabel={t('events.savedSheet')} onPress={() => setSheet('saved')} />
            {savedCount ? (
              <View style={styles.badge} pointerEvents="none">
                <AppText variant="label" style={styles.badgeText}>{savedCount}</AppText>
              </View>
            ) : null}
          </View>
          <IconButton icon={<Library size={22} color={colors.text} />} accessibilityLabel={t('calendar.sourcesTitle')} onPress={() => setSheet('sources')} />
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
/>
      <SavedSheet visible={sheet === 'saved'} onClose={() => setSheet(null)} today={today} onOpen={showOpen} />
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
