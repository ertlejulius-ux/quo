import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, Clock, MapPin, Plus } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Listing } from '@/api/calendars';
import { dayKey } from '@/api/vienna';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EventInvites } from '@/components/EventInvites';
import { clockOf, EventRow, useDayName, useGoingWords } from '@/components/EventRow';
import { EventSheet } from '@/components/EventSheet';
import { PosterChip, PosterFact, PosterFrame, usePosterStyles } from '@/components/Poster';
import { Pressable } from '@/components/Pressable';
import { Screen } from '@/components/Screen';
import { SuggestEvent } from '@/components/SuggestEvent';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';
import { useRules } from '@/hooks/choices';
import { useMyProfile } from '@/hooks/queries';
import { useCityEvents } from '@/hooks/useCityEvents';
import { useEventInvites } from '@/hooks/useEventInvites';
import { useFlag } from '@/store/remote';
import { usePlans } from '@/hooks/usePlans';
import { eventKey, HOUR, kindOf, placeOf, times } from '@/lib/events';
import { feedback } from '@/lib/haptics';
import { pickEvents, thisWeek } from '@/lib/pickEvents';
import { useQuestions } from '@/lib/questions';
import { kindColors, posterText } from '@/lib/tierColors';
import { layout, makeStyles, spacing, useColors } from '@/theme';

// Where someone is going, one tip that fits best, the rest of the week by day. Being there
// counts as a quest.
export default function EventsScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const city = useMyProfile().data?.city_id ?? 'vienna';
  const liked = useRules().data?.interests;
  const { events, isGone, now, loading, failed, reload } = useCityEvents(city);
  const plans = usePlans();
  const { mine, planOf, friendsAt } = plans;
  const [open, setOpen] = useState<Listing | null>(null);
  const [adding, setAdding] = useState(false);
  const canAdd = useFlag('own_events');
  const dayName = useDayName(now);
  const { invites, reload: reloadInvites } = useEventInvites();

  const going = mine.filter((p) => times(p.event).end + HOUR > now);
  const { tip, fits, rest } = useMemo(() => {
    const taken = new Set(mine.map((p) => p.key));
    const others = events.filter((e) => !taken.has(eventKey(e)));
    const friends = new Map(others.map((e) => [eventKey(e), friendsAt(e).length]));
    return pickEvents(others, liked ?? [], now, (key) => friends.get(key) ?? 0);
  // `friendsAt` is new on every render, but only changes together with `plans.friends`.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, liked, now, mine, plans.friends]);
  const count = thisWeek(events, now).length;
  const days = [...new Set(rest.map((e) => dayKey(e.time)))].map((day) => rest.filter((e) => dayKey(e.time) === day));

  const { again } = useQuestions();
  const ask = () => router.push({ pathname: '/ask', params: { about: 'interests' } });
  useFocusEffect(useCallback(() => {
    if (!again) return;
    const timer = setTimeout(() => router.push({ pathname: '/ask', params: { about: 'interests' } }), 500);
    return () => clearTimeout(timer);
  }, [again]));

  return (
    <Screen title={t('tabs.events')} onRefresh={() => Promise.all([reload(), plans.reload(), reloadInvites()])}>
      <EventInvites invites={invites} now={now} plans={plans} onOpen={setOpen} onAnswered={reloadInvites} />
      {going.length ? (
        <View style={styles.section}>
          <AppText variant="heading" accessibilityRole="header">{t('events.mine')}</AppText>
          <View>
            {going.map((p) => <EventRow key={p.key} event={p.event} going day={dayName(p.event)} friends={friendsAt(p.event)} onPress={() => setOpen(p.event)} />)}
          </View>
        </View>
      ) : null}

      {!tip ? (
        loading ? <LoadingView />
          : failed ? <ErrorView error={new Error('NETWORK')} onRetry={() => void reload()} />
          : going.length ? null
          : <EmptyView title={t('events.none')} text={t('events.noneText')} />
      ) : (
        <>
          <View style={styles.section}>
            <AppText variant="heading" accessibilityRole="header">{t(fits ? 'events.tipFits' : 'events.tip')}</AppText>
            <Tip event={tip} day={dayName(tip)} friends={friendsAt(tip)} onPress={() => { feedback('tick'); setOpen(tip); }} />
          </View>
          {days.map((list) => (
            <View key={dayKey(list[0].time)} style={styles.section}>
              <AppText variant="heading" accessibilityRole="header">{dayName(list[0])}</AppText>
              <View>
                {list.map((e) => <EventRow key={eventKey(e)} event={e} friends={friendsAt(e)} onPress={() => setOpen(e)} />)}
              </View>
            </View>
          ))}
          {count > rest.length + 1 + going.length ? (
            <Pressable accessibilityRole="button" onPress={() => router.push('/events-all')} style={({ pressed }) => [styles.all, pressed && { opacity: 0.6 }]}>
              <AppText variant="bodyStrong" style={styles.flex}>{t('events.all')}</AppText>
              <AppText variant="secondary">{count}</AppText>
              <ChevronRight size={18} color={colors.muted} />
            </Pressable>
          ) : null}
          {liked && !liked.length ? <Button title={t('events.setInterests')} variant="ghost" onPress={ask} /> : null}
        </>
      )}

      {canAdd ? (
        <Pressable accessibilityRole="button" onPress={() => setAdding(true)} style={({ pressed }) => [styles.all, pressed && { opacity: 0.6 }]}>
          <Plus size={18} color={colors.text} />
          <AppText variant="bodyStrong" style={styles.flex}>{t('events.add')}</AppText>
        </Pressable>
      ) : null}

      <EventSheet event={open} now={now} plans={plans} gone={!!open && !!planOf(open) && isGone(open)} onClose={() => setOpen(null)} />
      <SuggestEvent city={city} visible={adding} onClose={() => setAdding(false)} />
    </Screen>
  );
}

function Tip({ event, day, friends, onPress }: { event: Listing; day: string; friends: Parameters<ReturnType<typeof useGoingWords>>[0]; onPress: () => void }) {
  const styles = useStyles();
  const poster = usePosterStyles();
  const { t } = useTranslation();
  const who = useGoingWords()(friends);
  const place = placeOf(event);
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.85 }}>
      <PosterFrame color={kindColors[kindOf(event)]} style={styles.tip}>
        <PosterChip label={t(`calendar.filter.${kindOf(event)}`)} />
        <View style={styles.section}>
          <AppText style={[poster.headline, styles.headline]} numberOfLines={3}>{event.title}</AppText>
          {who ? <AppText variant="bodyStrong" style={{ color: posterText.strong }}>{who}</AppText> : null}
          <View style={poster.facts}>
            <PosterFact icon={<Clock size={13} color={posterText.soft} />} text={[day, clockOf(event)].filter(Boolean).join(', ')} />
            {place ? <PosterFact icon={<MapPin size={13} color={posterText.soft} />} text={place} /> : null}
          </View>
        </View>
      </PosterFrame>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  section: { gap: spacing.md },
  flex: { flex: 1 },
  tip: { flex: 0, minHeight: 230 },
  headline: { fontSize: 28, lineHeight: 32 },
  all: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: layout.minTouchSize + 10, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line },
}));
