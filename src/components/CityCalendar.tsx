import extraGuides from '@/api/campusGuides.json';
import { campuses } from '@/lib/campus';
import { CityPicker } from './CityPicker';
import { cities } from '@/lib/cities';
import { feedback } from '@/lib/haptics';
import { dayKey, inWindow } from '@/api/vienna';
import { PageControls } from './PageControls';
import { useGlassEnabled } from '@/lib/glass';
import { GlassSurface } from './GlassSurface';
import { useQueries } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react-native';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { calendars, fetchCalendar } from '@/api/calendars';
import type { CityId } from '@/api/types';
import { useLanguage, useMyProfile } from '@/hooks/queries';
import { formatDate } from '@/i18n/format';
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
  const de = useLanguage() === 'de';
  const colors = useColors();
  const styles = useStyles();
  const glass = useGlassEnabled();
  const profile = useMyProfile().data;
  const [focused, setFocused] = useState(true);
  useFocusEffect(useCallback(()=>{setFocused(true);return ()=>setFocused(false);}, []));
  const [picked, pick] = useState<CityId>();
  const city = picked ?? profile?.city_id ?? 'vienna';
  const [filter, select] = useState<typeof filters[number]>('all');
  const [period, setPeriod] = useState(0);
  const [page, setPage] = useState(0);
  const [directory, setDirectory] = useState(false);
  const { height, fontScale } = useWindowDimensions();
  const size = Math.max(1, Math.min(5, Math.floor((height - 510) / (94 * fontScale))));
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
  const events = results.flatMap(r => r.data ?? []).filter(e => matches(e.kind ?? e.source.kind) && (e.dayOnly ? dayKey(e.time) >= today : e.time >= now) && inWindow(dayKey(e.time), today, period)).sort((a,b) => a.time-b.time).filter(e => {
    const key = (e.dayOnly ? dayKey(e.time) : e.time) + e.title.toLowerCase().replace(/\s+/g,'');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const labels = de ? ['alle','uni & clubs','nightlife','kino','kultur','märkte'] : ['all','uni & clubs','nightlife','film','culture','markets'];
  const pages = Math.ceil(events.length / size);
  const current = Math.min(page, Math.max(0, pages - 1));
  function link(name: string, url: string, meta?: string) {
    return <Pressable key={url + meta + name} accessibilityRole="link" style={styles.row}
      onPress={() => Linking.openURL(url).catch(() => Alert.alert(de ? 'Link nicht verfügbar' : 'Link unavailable'))}>
      <View style={styles.grow}>
        {meta ? <AppText variant="secondary" numberOfLines={2}>{meta}</AppText> : null}
        <AppText variant="bodyStrong" numberOfLines={2}>{name}</AppText>
      </View>
      <ArrowUpRight size={18} color={colors.accent} />
    </Pressable>;
  }
  const picker = <CityPicker value={city} onChange={id => {
    pick(id); setPage(0); select('all'); setDirectory(false); setPeriod(0);
  }} />;
  if (!guides[city] && !campus) {
    const location = cities.get(city);
    const search = (term: string) => 'https://www.google.com/search?q=' +
      encodeURIComponent([term, location?.name, location?.region, location?.country].join(' '));
    return <View style={styles.container}>
      {picker}
      {city === profile?.city_id && children}
      <AppText variant="secondary">{de ? 'Noch kein Live-Kalender. Lokal im Web suchen' : 'No live calendar yet. Search the web nearby'}</AppText>
      {(de ? ['Veranstaltungen heute', 'Uni-Clubs und Campus-Events', 'Konzerte und Partys', 'Kinoprogramm', 'Flohmärkte am Wochenende'] :
        ['Events today', 'University clubs and campus events', 'Concerts and parties', 'Cinema listings', 'Weekend flea markets'])
        .map(term => link(term, search(term)))}
    </View>;
  }
  return <View style={styles.container}>
    <View style={styles.wrap}>
      {picker}
      <Pressable accessibilityRole="button" style={[styles.tab, { marginLeft: 'auto', paddingRight: 0 }]}
        onPress={() => setDirectory(!directory)}>
        <AppText variant="secondary">{directory ? (de ? '‹ termine' : '‹ events') : (de ? 'quests & programme ›' : 'quests & guides ›')}</AppText>
      </Pressable>
    </View>
    <View style={styles.wrap}>
      {filters.map((f,i) => <Pressable key={f} accessibilityRole="button" accessibilityState={{ selected: filter === f }}
        style={[styles.chip, filter === f && styles.active, glass && { backgroundColor: 'transparent', borderColor: 'transparent' }]} onPress={() => { if (f !== filter) feedback('tick'); select(f); setPage(0); }}>
        {glass && <GlassSurface radius={22} tint={filter === f ? colors.brand : undefined} />}
        <AppText variant="label" style={{ color: filter === f ? colors.onDeep : colors.text }}>{labels[i]}</AppText>
      </Pressable>)}
    </View>
    {!directory ? <>
    <View style={[styles.wrap,{justifyContent:'space-between'}]}>
      {(de ? ['alle tage','heute','morgen','wochenende'] : ['all dates','today','tomorrow','weekend']).map((name,i)=>
        <Pressable key={name} accessibilityRole="button" accessibilityState={{selected:period===i}} onPress={()=>{if (i !== period) feedback('tick'); setPeriod(i);setPage(0);}} style={{justifyContent:'center',minHeight:44}}>
          <AppText variant="label" style={{color:i===period?colors.accent:colors.muted,textDecorationLine:i===period?'underline':'none'}}>{name}</AppText>
        </Pressable>)}
    </View>
    {results.some(r => r.isFetching && !r.data) ? <ActivityIndicator color={colors.accent} /> : null}
    {results.some(r => r.isError) ? <AppText variant="secondary">{de ? 'Kalender nicht erreichbar' : 'Calendars unavailable'} · {sources.filter((_,i) => results[i].isError).map(c => c.name).join(', ')}</AppText> : null}
    {results.every(r => !r.isFetching) && !events.length ? <>
      <AppText variant="secondary">{t('tabs.emptyEvents')}</AppText>
      {filter === 'campus' && campus && link(campus.uni, campus.agenda)}
      {filter !== 'all' && localGuides.filter(([kind])=>matches(kind)).map(([,name,path])=>link(name,'https://'+path))}
    </> : null}
    <View>{events.slice(current * size, (current + 1) * size).map(e => link(e.title,e.url,formatDate(new Date(e.time), { weekday:'short', day:'numeric', month:'short', timeZone:'Europe/Vienna', hour:e.dayOnly ? undefined : '2-digit', minute:e.dayOnly ? undefined : '2-digit' }) + ' · ' + [e.venue && !e.title.includes(e.venue) ? e.venue : '',e.source.name,e.saved ? (de?'gespeichert':'saved') : ''].filter(Boolean).join(' · ')))}</View>
    <PageControls index={current} count={pages} onChange={setPage} />
    </> : <>
    {city === profile?.city_id ? children :
      <Pressable accessibilityRole="button" onPress={()=>router.push('/settings/edit-profile')} style={styles.row}>
        <AppText style={styles.grow}>{de?'Für lokale Quests die Profilstadt ändern':'Change profile city for local quests'}</AppText>
        <ArrowUpRight size={18} color={colors.accent}/>
      </Pressable>}

    <View>
      {campus && matches('campus') && <>
        {link(campus.uni, campus.home, de ? 'Hochschule' : 'University')}
        {campus.agenda !== campus.home && link(de ? 'Uni-Kalender' : 'Campus calendar', campus.agenda, campus.uni)}
      </>}
      {localGuides.filter(([kind]) => matches(kind)).map(([,name,path]) => link(name,'https://' + path))}
      {sources.filter(c=>(matches(c.kind) || (c.format==='schema' && c.kind==='culture')) && c.home !== campus?.home && c.home !== campus?.agenda).map(c => link(c.name,c.home))}
    </View>
    </>}
  </View>;
}

const useStyles = makeStyles(c => ({
  container: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderTopColor: c.line, borderTopWidth: 1 },
  grow: { flex: 1, gap: spacing.xs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { paddingHorizontal: spacing.md, minHeight: 44, justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: c.line },
  tab: { justifyContent: 'center', minHeight: 44, paddingRight: spacing.md },
  active: { backgroundColor: c.brand, borderColor: c.brand },
}));
