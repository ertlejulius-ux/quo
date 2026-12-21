import extraGuides from '@/api/campusGuides.json';
import { campuses } from '@/lib/campus';
import { CityPicker } from './CityPicker';
import { cities } from '@/lib/cities';
import { feedback } from '@/lib/haptics';
import { dayKey } from '@/api/vienna';
import { EventList } from './EventList';
import { kindColors } from '@/lib/tierColors';
import { useQueries } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react-native';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { calendars, fetchCalendar } from '@/api/calendars';
import type { CityId } from '@/api/types';
import { useMyProfile } from '@/hooks/queries';
import { makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';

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
const filters = ['all','campus','music','film','culture','market'] as const;

export function CityCalendar({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useStyles();
  const profile = useMyProfile().data;
  const [focused, setFocused] = useState(true);
  useFocusEffect(useCallback(()=>{setFocused(true);return ()=>setFocused(false);}, []));
  const [picked, pick] = useState<CityId>();
  const city = picked ?? profile?.city_id ?? 'vienna';
  const [filter, select] = useState<typeof filters[number]>('all');
  const [directory, setDirectory] = useState(false);
  const localGuides = [...(guides[city] ?? []), ...((extraGuides as Record<string,string[][]>)[city] ?? [])];
  const matches = (kind: string) => filter === 'all' || filter === kind;
  const campus = campuses[city];
  const sources = calendars.filter(c => c.city === city && (matches(c.kind) || c.format === 'schema' || c.format === 'tribe'));
  const results = useQueries({ queries: sources.map(source => ({
    enabled: focused && !directory, queryKey: ['calendar', city, source.url],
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
  const events = results.flatMap(r => r.data ?? []).filter(e => matches(e.kind ?? e.source.kind) && (e.dayOnly ? dayKey(e.time) >= today : e.time >= now)).sort((a,b) => a.time-b.time).filter(e => {
    const key = (e.dayOnly ? dayKey(e.time) : e.time) + e.title.toLowerCase().replace(/\s+/g,'');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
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
  const picker = <CityPicker value={city} onChange={id => {
    pick(id); select('all'); setDirectory(false);
  }} />;
  if (!guides[city] && !campus) {
    const location = cities.get(city);
    const search = (term: string) => 'https://www.google.com/search?q=' +
      encodeURIComponent([term, location?.name, location?.region, location?.country].join(' '));
    return <View style={styles.container}>
      {picker}
      {city === profile?.city_id && children}
      <AppText variant="secondary">{t('calendar.noLive')}</AppText>
      {terms.map(key => link(t(`calendar.search.${key}`), search(t(`calendar.search.${key}`))))}
    </View>;
  }
  return <View style={styles.container}>
    {directory ? (
      <Pressable accessibilityRole="button" style={styles.back} onPress={() => setDirectory(false)}>
        <AppText variant="secondary" style={{ color: colors.accent }}>{t('calendar.showEvents')}</AppText>
      </Pressable>
    ) : null}
    <View style={styles.top}>{picker}</View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filters}>
      {filters.map(f => {
        const selected = filter === f;
        return <Pressable key={f} accessibilityRole="button" accessibilityState={{ selected }}
          style={styles.filter} onPress={() => { if (!selected) feedback('tick'); select(f); }}>
          {f !== 'all' ? <View style={[styles.dot, { backgroundColor: kindColors[f] }]} /> : null}
          <AppText variant="bodyStrong" style={{ color: selected ? colors.text : colors.muted }}>{t(`calendar.filter.${f}`)}</AppText>
          <View style={[styles.underline, selected && { backgroundColor: colors.text }]} />
        </Pressable>;
      })}
    </ScrollView>
    {!directory ? <>
    {city === profile?.city_id ? children : null}
    {results.some(r => r.isFetching && !r.data) ? <ActivityIndicator color={colors.accent} /> : null}
    {results.some(r => r.isError) ? <AppText variant="secondary">{t('calendar.unavailable')} · {sources.filter((_,i) => results[i].isError).map(c => c.name).join(', ')}</AppText> : null}
    {results.every(r => !r.isFetching) && !events.length ? <>
      <View style={styles.empty}>
        <AppText variant="heading" style={styles.center}>{t('calendar.emptyTitle')}</AppText>
        <AppText variant="secondary" style={styles.center}>{t('tabs.emptyEvents')}</AppText>
      </View>
      {filter === 'campus' && campus && link(campus.uni, campus.agenda)}
      {filter !== 'all' && localGuides.filter(([kind])=>matches(kind)).map(([,name,path])=>link(name,'https://'+path))}
    </> : null}
    <EventList events={events} today={today} />
    <Pressable accessibilityRole="button" style={styles.more} onPress={() => setDirectory(true)}>
      <AppText variant="secondary" style={{ color: colors.accent }}>{t('calendar.showGuides')}</AppText>
    </Pressable>
    </> : <>
    {city !== profile?.city_id ? (
      <Pressable accessibilityRole="button" onPress={()=>router.push('/settings/edit-profile')} style={styles.row}>
        <AppText style={styles.grow}>{t('calendar.changeCity')}</AppText>
        <ArrowUpRight size={18} color={colors.accent}/>
      </Pressable>
    ) : null}

    <View>
      {campus && matches('campus') && <>
        {link(campus.uni, campus.home, t('calendar.university'))}
        {campus.agenda !== campus.home && link(t('calendar.campusCalendar'), campus.agenda, campus.uni)}
      </>}
      {localGuides.filter(([kind]) => matches(kind)).map(([,name,path]) => link(name,'https://' + path))}
      {sources.filter(c=>(matches(c.kind) || (c.format==='schema' && c.kind==='culture')) && c.home !== campus?.home && c.home !== campus?.agenda).map(c => link(c.name,c.home))}
    </View>
    </>}
  </View>;
}

const useStyles = makeStyles(c => ({
  container: { gap: spacing.md, flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderTopColor: c.line, borderTopWidth: 1 },
  grow: { flex: 1, gap: spacing.xs },
  top: { flexDirection: 'row', alignItems: 'center' },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  more: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  filterScroll: { flexGrow: 0, marginHorizontal: -spacing.xl },
  filters: { gap: spacing.xl, paddingHorizontal: spacing.xl },
  filter: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: 4 },
  underline: { position: 'absolute', left: 0, right: 0, bottom: 4, height: 2, borderRadius: 1, backgroundColor: 'transparent' },
  empty: { flex: 1, minHeight: 220, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  center: { textAlign: 'center' },
}));
