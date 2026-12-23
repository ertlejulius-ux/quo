import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, Clock, ExternalLink, MapPin } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { eventEnd, type Listing } from '@/api/calendars';
import { dayKey, plusDays } from '@/api/vienna';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { PosterChip, PosterFact, PosterFrame, usePosterStyles } from '@/components/Poster';
import { Pressable } from '@/components/Pressable';
import { Screen } from '@/components/Screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { Sheet } from '@/components/Sheet';
import { useChoices, useRules } from '@/hooks/choices';
import { useMyProfile } from '@/hooks/queries';
import { useCityEvents } from '@/hooks/useCityEvents';
import { formatDate } from '@/i18n/format';
import { feedback } from '@/lib/haptics';
import { pickEvents } from '@/lib/pickEvents';
import { useQuestions } from '@/lib/questions';
import { kindColors, posterText } from '@/lib/tierColors';
import { fonts, layout, makeStyles, radius, spacing, useColors } from '@/theme';

const ZONE = 'Europe/Vienna';
const kindOf = (e: Listing) => e.kind ?? e.source.kind;
const placeOf = (e: Listing) => e.venue || e.source.name;

// Someone can check in from an hour before the start until an hour after the end.
// Events without a time count from morning to night.
function times(e: Listing) {
  if (!e.dayOnly) return { start: e.time, end: eventEnd(e), known: e.end };
  const start = new Date(e.time);
  start.setHours(8, 0, 0, 0);
  return { start: start.getTime(), end: start.getTime() + 14 * 3600000, known: start.getTime() + 14 * 3600000 };
}

// Up to five events for this week that fit someone. Being there counts as a quest.
export default function EventsScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const city = useMyProfile().data?.city_id ?? 'vienna';
  const liked = useRules().data?.interests;
  const { events, now, loading, failed, reload } = useCityEvents(city);
  const week = useMemo(() => pickEvents(events, liked ?? [], now), [events, liked, now]);
  const [open, setOpen] = useState<Listing | null>(null);
  const today = dayKey(now);
  const { again } = useQuestions();
  const ask = () => router.push({ pathname: '/ask', params: { about: 'interests' } });
  useFocusEffect(useCallback(() => {
    if (!again) return;
    const timer = setTimeout(() => router.push({ pathname: '/ask', params: { about: 'interests' } }), 500);
    return () => clearTimeout(timer);
  }, [again]));

  const dayName = (e: Listing) => {
    const day = dayKey(e.time);
    return day === today ? t('calendar.group.today') : day === plusDays(today, 1) ? t('calendar.group.tomorrow')
      : formatDate(new Date(e.time), { weekday: 'long', timeZone: ZONE });
  };
  const clock = (e: Listing) => (e.dayOnly ? null : formatDate(new Date(e.time), { hour: '2-digit', minute: '2-digit', timeZone: ZONE }));

  return (
    <Screen title={t('tabs.events')} onRefresh={reload}>
      {!week.length ? (
        loading ? <LoadingView />
          : failed ? <ErrorView error={new Error('NETWORK')} onRetry={() => void reload()} />
          : <EmptyView title={t('events.none')} text={t('events.noneText')} />
      ) : (
        <>
          <View>
            <AppText variant="title" accessibilityRole="header">{t('events.weekTitle')}</AppText>
            <AppText variant="secondary">{t(liked?.length ? 'events.weekText' : 'events.weekTextOpen')}</AppText>
          </View>
          {week.map((e) => (
            <Pressable key={e.source.url + e.time + e.title} accessibilityRole="button" onPress={() => { feedback('tick'); setOpen(e); }}
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.7 }]}>
              <View style={[styles.date, { backgroundColor: kindColors[kindOf(e)] }]}>
                <AppText variant="label" style={{ color: posterText.soft }}>{formatDate(new Date(e.time), { weekday: 'short', timeZone: ZONE }).replace('.', '')}</AppText>
                <AppText style={styles.number}>{formatDate(new Date(e.time), { day: 'numeric', timeZone: ZONE }).replace('.', '')}</AppText>
              </View>
              <View style={styles.text}>
                <AppText variant="bodyStrong" numberOfLines={2}>{e.title}</AppText>
                <AppText variant="secondary" numberOfLines={1}>{[clock(e), placeOf(e)].filter(Boolean).join(' · ')}</AppText>
              </View>
              <ChevronRight size={18} color={colors.muted} />
            </Pressable>
          ))}
          {liked?.length ? null : <Button title={t('events.setInterests')} variant="ghost" onPress={ask} />}
        </>
      )}

      <Sheet visible={!!open} title="" onClose={() => setOpen(null)}>
        {open ? <Details event={open} day={dayName(open)} clock={clock(open)} now={now} onClose={() => setOpen(null)} /> : null}
      </Sheet>
    </Screen>
  );
}

function Details({ event, day, clock, now, onClose }: { event: Listing; day: string; clock: string | null; now: number; onClose: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const poster = usePosterStyles();
  const { t } = useTranslation();
  const choices = useChoices().data;
  const { start, end, known } = times(event);
  const hour = 3600000;
  const here = now >= start - hour && now <= end + hour;
  const full = !!choices && choices.done >= choices.max;

  function checkIn() {
    onClose();
    router.push({
      pathname: '/quest/[id]',
      params: {
        id: 'event', title: event.title, startsAt: new Date(start).toISOString(),
        ...(known ? { endsAt: new Date(known).toISOString() } : {}), ...(event.venue ? { place: event.venue } : {}),
      },
    });
  }

  return (
    <View style={styles.details}>
      <PosterFrame color={kindColors[kindOf(event)]} style={styles.poster}>
        <PosterChip label={t(`calendar.filter.${kindOf(event)}`)} />
        <View style={{ gap: spacing.md }}>
          <AppText variant="label" style={poster.soft}>{day}</AppText>
          <AppText style={poster.headline}>{event.title}</AppText>
          <View style={poster.facts}>
            {clock ? <PosterFact icon={<Clock size={13} color={posterText.soft} />} text={clock} /> : null}
            {placeOf(event) ? <PosterFact icon={<MapPin size={13} color={posterText.soft} />} text={placeOf(event)} /> : null}
          </View>
        </View>
      </PosterFrame>
      <AppText variant="secondary" style={{ textAlign: 'center' }}>
        {full ? t('errors.DAY_FULL') : here ? t('events.hereText') : t('events.laterText')}
      </AppText>
      <View style={{ gap: spacing.sm }}>
        {here && !full ? <Button title={t('events.here')} cue="start" onPress={checkIn} /> : null}
        {event.url ? (
          <Button title={t('events.openLink')} variant="secondary" icon={<ExternalLink size={18} color={colors.text} />}
            onPress={() => Linking.openURL(event.url).catch(() => Alert.alert(t('calendar.linkUnavailable')))} />
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.md, paddingRight: spacing.lg, borderRadius: radius.card, backgroundColor: colors.surface },
  date: { width: 60, height: 64, borderRadius: radius.chip, alignItems: 'center', justifyContent: 'center' },
  number: { color: posterText.strong, fontFamily: fonts.headingBold, fontSize: 26, lineHeight: 30 },
  text: { flex: 1, gap: 2 },
  details: { flex: 1, justifyContent: 'center', gap: spacing.xl, paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xl },
  poster: { flex: 0, minHeight: 320 },
}));
