import extraGuides from '@/api/campusGuides.json';
import { useQueries } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Modal, ScrollView, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { calendars, fetchCalendar, type Listing } from '@/api/calendars';
import type { CityId } from '@/api/types';
import { dayKey } from '@/api/vienna';
import { campuses } from '@/lib/campus';
import { cities } from '@/lib/cities';
import { feedback } from '@/lib/haptics';
import { kindColors } from '@/lib/tierColors';
import { layout, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

const guides: Record<string, string[][]> = {
  vienna: [
    ['campus','WU · Student Clubs','www.wu.ac.at/studium/student-clubs'],
    ['campus','BBE Finance Club','bbefinanceclub.com/'],
    ['campus','WU · Entrepreneurship Center','www.wu.ac.at/gruenden/ueber-uns/inspiration/studiclubs'],
    ['campus','Uni Wien · Kalender','kalender.univie.ac.at/suche'],
    ['music','Grelle Forelle','www.grelleforelle.com/'],
    ['music','Arena Wien','arena.wien/'],
    ['music','Chelsea','www.chelsea.co.at/'],
    ['market','Naschmarkt · Flohmarkt','www.wien.gv.at/freizeit/flohmarkt-naschmarkt'],
    ['market','Flea Market Wien','flea-market.at/de'],
    ['film','allekinos · Wien','allekinos.at/wien/'],
    ['culture','WIENXTRA · Kultur','wienxtra.at/informationen/infos-a-z/info/kunst-kultur-fuer-wenig-geld/'],
    ['culture','WIENXTRA · Festivals','wienxtra.at/informationen/infos-a-z/info/gratis-festivals-in-wien/'],
    ['culture','Metalab','metalab.at/calendar/'],
  ],
  graz: [
    ['campus','Uni Graz · Student Clubs','www.uni-graz.at/en/studies/student-clubs/'],
    ['campus','Finance Club Graz','www.financeclubgraz.at/'],
    ['campus','BEST Graz','bestgraz.org/'],
    ['campus','ESN Graz','graz.esnaustria.org/events/'],
    ['campus','TU Graz · Initiativen','www.tugraz.at/studium/studieren-an-der-tu-graz/studierende/studierendenteams/initiativen-zur-vernetzung'],
    ['film','allekinos · Graz','allekinos.at/graz/'],
    ['film','KIZ RoyalKino','allekinos.at/kino/kiz-royalkino/'],
    ['culture','Graz Tourismus','www.graztourismus.at/de/veranstaltungen'],
  ],
};
export const filters = ['all','campus','music','film','culture','market','personal'] as const;
export type EventFilter = typeof filters[number];

// Upcoming events of a city from its live calendars, newest first, without doubles.
export function useCityEvents(city: CityId, filter: EventFilter) {
  const [focused, setFocused] = useState(true);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  const matches = (kind: string) => filter === 'all' || filter === kind;
  const sources = calendars.filter(c => c.city === city && (matches(c.kind) || c.format === 'schema' || c.format === 'tribe'));
  const results = useQueries({ queries: sources.map(source => ({
    enabled: focused, queryKey: ['calendar', city, source.url],
    queryFn: ({ signal }: { signal: AbortSignal }) => fetchCalendar(source, signal),
    staleTime: 30 * 60_000, retry: 1, refetchInterval: 30 * 60_000,
  })) });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const today = dayKey(now);
  const seen = new Set<string>();
  const events: Listing[] = results.flatMap(r => r.data ?? []).filter(e => matches(e.kind ?? e.source.kind) && (e.dayOnly ? dayKey(e.time) >= today : e.time >= now)).sort((a,b) => a.time-b.time).filter(e => {
    const key = (e.dayOnly ? dayKey(e.time) : e.time) + e.title.toLowerCase().replace(/\s+/g,'');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const live = !!guides[city] || !!campuses[city];
  return {
    events, today, live,
    loading: results.some(r => r.isFetching && !r.data),
    failed: sources.filter((_, i) => results[i].isError).map(c => c.name),
  };
}

// One category at a time, turned like a dial: arrows (or a tap on the name) move to the
// next one. Starts on "all".
export function CategoryDial({ value, onChange }: { value: EventFilter; onChange: (f: EventFilter) => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const at = filters.indexOf(value);
  const turn = (by: number) => { feedback('tick'); onChange(filters[(at + by + filters.length) % filters.length]); };
  return (
    <View style={styles.dial} accessible accessibilityRole="adjustable" accessibilityLabel={t('events.category')}
      accessibilityValue={{ text: t(`calendar.filter.${value}`) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => turn(e.nativeEvent.actionName === 'increment' ? 1 : -1)}>
      <Pressable hitSlop={10} onPress={() => turn(-1)} style={styles.dialArrow}><ChevronLeft size={20} color={colors.muted} /></Pressable>
      <Pressable onPress={() => turn(1)} style={styles.dialLabel}>
        {value !== 'all' ? <View style={[styles.dot, { backgroundColor: kindColors[value] }]} /> : null}
        <AppText variant="bodyStrong">{t(`calendar.filter.${value}`)}</AppText>
      </Pressable>
      <Pressable hitSlop={10} onPress={() => turn(1)} style={styles.dialArrow}><ChevronRight size={20} color={colors.muted} /></Pressable>
    </View>
  );
}

// The category line: quiet text with a colour dot, the chosen one underlined.
export function EventFilters({ value, onChange }: { value: EventFilter; onChange: (f: EventFilter) => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filters}>
      {filters.map(f => {
        const selected = value === f;
        return <Pressable key={f} accessibilityRole="button" accessibilityState={{ selected }}
          style={styles.filter} onPress={() => { if (!selected) feedback('tick'); onChange(f); }}>
          {f !== 'all' && selected ? <View style={[styles.dot, { backgroundColor: kindColors[f] }]} /> : null}
          <AppText variant="bodyStrong" style={{ color: selected ? colors.text : colors.muted }}>{t(`calendar.filter.${f}`)}</AppText>
          <View style={[styles.underline, selected && { backgroundColor: colors.text }]} />
        </Pressable>;
      })}
    </ScrollView>
  );
}

// Sources, university links and web searches, in a sheet (the page itself does not scroll).
export function SourcesSheet({ city, visible, onClose }: { city: CityId; visible: boolean; onClose: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const campus = campuses[city];
  const localGuides = [...(guides[city] ?? []), ...((extraGuides as Record<string,string[][]>)[city] ?? [])];
  const sources = calendars.filter(c => c.city === city && c.home !== campus?.home && c.home !== campus?.agenda);
  const location = cities.get(city);
  const search = (term: string) => 'https://www.google.com/search?q=' +
    encodeURIComponent([term, location?.name, location?.region, location?.country].join(' '));
  const terms = ['today', 'campus', 'music', 'film', 'market'] as const;
  function link(name: string, url: string, meta?: string) {
    return <Pressable key={url + meta + name} accessibilityRole="link" style={styles.row}
      onPress={() => Linking.openURL(url).catch(() => Alert.alert(t('calendar.linkUnavailable')))}>
      <View style={styles.grow}>
        {meta ? <AppText variant="secondary" numberOfLines={2}>{meta}</AppText> : null}
        <AppText variant="bodyStrong" numberOfLines={2}>{name}</AppText>
      </View>
      <ArrowUpRight size={18} color={colors.accent} />
    </Pressable>;
  }
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.sheet} edges={['top', 'bottom']}>
        <View style={styles.sheetHeader}>
          <AppText variant="title">{t('calendar.sourcesTitle')}</AppText>
          <IconButton icon={<X size={22} color={colors.text} />} accessibilityLabel={t('common.close')} onPress={onClose} />
        </View>
        <ScrollView contentContainerStyle={styles.sheetContent}>
          {campus ? <>
            {link(campus.uni, campus.home, t('calendar.university'))}
            {campus.agenda !== campus.home && link(t('calendar.campusCalendar'), campus.agenda, campus.uni)}
          </> : null}
          {localGuides.map(([, name, path]) => link(name, 'https://' + path))}
          {sources.map(c => link(c.name, c.home))}
          {!localGuides.length && !campus ? terms.map(key => link(t(`calendar.search.${key}`), search(t(`calendar.search.${key}`)))) : null}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const useStyles = makeStyles(c => ({
  dial: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', borderRadius: 20, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, minHeight: 40 },
  dialArrow: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  dialLabel: { minWidth: 110, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderTopColor: c.line, borderTopWidth: 1 },
  grow: { flex: 1, gap: spacing.xs },
  filterScroll: { flexGrow: 0, marginHorizontal: -layout.screenPadding },
  filters: { gap: spacing.xl, paddingHorizontal: layout.screenPadding },
  filter: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: 4 },
  underline: { position: 'absolute', left: 0, right: 0, bottom: 2, height: 2, borderRadius: 1, backgroundColor: 'transparent' },
  sheet: { flex: 1, backgroundColor: c.bg },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: layout.screenPadding, paddingTop: spacing.md },
  sheetContent: { paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xxxl },
}));
