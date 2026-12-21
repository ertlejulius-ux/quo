import { Bookmark, ExternalLink, MapPin, RotateCcw, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, Linking, Modal, useWindowDimensions, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useTranslation } from 'react-i18next';

import type { Listing } from '@/api/calendars';
import { dayKey, plusDays } from '@/api/vienna';
import { formatDate } from '@/i18n/format';
import { feedback } from '@/lib/haptics';
import { kindColors, posterText } from '@/lib/tierColors';
import { eventKey, type SavedEvent, useSavedEvents } from '@/store/savedEvents';
import { fonts, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { IconButton } from './IconButton';

const open = (url: string, failed: string) => Linking.openURL(url).catch(() => Alert.alert(failed));

function useWhen() {
  const { t } = useTranslation();
  return (e: { time: number; dayOnly?: boolean }, today: string) => {
    const day = dayKey(e.time);
    const date = day === today ? t('calendar.group.today')
      : day === plusDays(today, 1) ? t('calendar.group.tomorrow')
      : formatDate(new Date(e.time), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Vienna' });
    const time = e.dayOnly ? t('calendar.group.allDay') : formatDate(new Date(e.time), { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Vienna' });
    return { date, time };
  };
}

// A stack of event cards: swipe left to go on, swipe right to keep it.
// Buttons do the same for people who do not swipe.
export function EventDeck({ events, today }: { events: Listing[]; today: string }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const when = useWhen();
  const saved = useSavedEvents((s) => s.saved);
  const skipped = useSavedEvents((s) => s.skipped);
  const { save, skip, restart, prune } = useSavedEvents.getState();
  const [x] = useState(() => new Animated.Value(0));
  const [details, setDetails] = useState<Details | null>(null);

  useEffect(() => { prune(); }, [prune]);

  const keep = useMemo(() => new Set(saved.map((s) => s.key)), [saved]);
  const deck = events.filter((e) => !keep.has(eventKey(e)) && !skipped[eventKey(e)]);
  const top = deck[0];
  const next = deck[1];

  function decide(direction: 1 | -1) {
    if (!top) return;
    feedback(direction > 0 ? 'success' : 'tick');
    Animated.timing(x, { toValue: direction * width * 1.2, duration: 200, useNativeDriver: true }).start(() => {
      if (direction > 0) {
        save(top);
        AccessibilityInfo.announceForAccessibility(t('events.savedA11y', { title: top.title }));
      } else skip(top);
      x.setValue(0);
    });
  }

  const pan = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-10, 10])
    .onUpdate((e) => x.setValue(e.translationX))
    .onEnd((e) => {
      if (e.translationX > 110 || e.velocityX > 700) decide(1);
      else if (e.translationX < -110 || e.velocityX < -700) decide(-1);
      else Animated.spring(x, { toValue: 0, friction: 6, tension: 80, useNativeDriver: true }).start();
    });

  if (!top) {
    return (
      <View style={styles.done}>
        <AppText variant="heading" style={styles.center}>{events.length ? t('events.allSeen') : t('calendar.emptyTitle')}</AppText>
        <AppText variant="secondary" style={styles.center}>{events.length ? t('events.allSeenText') : t('tabs.emptyEvents')}</AppText>
        {Object.keys(skipped).length ? (
          <Button variant="ghost" title={t('events.restart')} icon={<RotateCcw size={18} color={colors.text} />} onPress={restart} />
        ) : null}
      </View>
    );
  }

  const rotate = x.interpolate({ inputRange: [-width, 0, width], outputRange: ['-12deg', '0deg', '12deg'] });
  const keepHint = x.interpolate({ inputRange: [0, 100], outputRange: [0, 1], extrapolate: 'clamp' });
  const skipHint = x.interpolate({ inputRange: [-100, 0], outputRange: [1, 0], extrapolate: 'clamp' });
  const behind = x.interpolate({ inputRange: [-width, 0, width], outputRange: [1, 0.94, 1], extrapolate: 'clamp' });

  return (
    <View style={styles.deck}>
      <View style={styles.stack}>
        {next ? (
          <Animated.View style={[styles.cardWrap, { transform: [{ scale: behind }] }]} pointerEvents="none">
            <EventCard event={next} when={when(next, today)} />
          </Animated.View>
        ) : null}
        <GestureDetector gesture={pan}>
          <Animated.View style={[styles.cardWrap, { transform: [{ translateX: x }, { rotate }] }]}>
            <Pressable style={styles.fill} accessibilityRole="button"
              accessibilityLabel={t('calendar.group.a11y', { title: top.title, when: when(top, today).date + ' ' + when(top, today).time })}
              accessibilityHint={t('events.cardHint')}
              accessibilityActions={[{ name: 'keep', label: t('events.keep') }, { name: 'skip', label: t('events.skip') }]}
              onAccessibilityAction={(e) => decide(e.nativeEvent.actionName === 'keep' ? 1 : -1)}
              onPress={() => setDetails({ title: top.title, url: top.url, kind: top.kind ?? top.source.kind, place: top.venue ?? top.source.name, ...when(top, today) })}>
              <EventCard event={top} when={when(top, today)} />
              <Animated.View style={[styles.stamp, styles.stampKeep, { opacity: keepHint }]} pointerEvents="none">
                <AppText variant="label" style={styles.stampText}>{t('events.keep')}</AppText>
              </Animated.View>
              <Animated.View style={[styles.stamp, styles.stampSkip, { opacity: skipHint }]} pointerEvents="none">
                <AppText variant="label" style={styles.stampText}>{t('events.skip')}</AppText>
              </Animated.View>
            </Pressable>
          </Animated.View>
        </GestureDetector>
      </View>
      <View style={styles.buttons}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('events.skip')} onPress={() => decide(-1)} style={[styles.round, styles.roundLine]}>
          <X size={26} color={colors.text} />
        </Pressable>
        <AppText variant="label" style={styles.count}>{t('events.left', { count: deck.length })}</AppText>
        <Pressable accessibilityRole="button" accessibilityLabel={t('events.keep')} onPress={() => decide(1)} style={[styles.round, { backgroundColor: colors.brand }]}>
          <Bookmark size={24} color={colors.onDeep} />
        </Pressable>
      </View>
      <EventDetails details={details} onClose={() => setDetails(null)} />
    </View>
  );
}

function EventCard({ event, when }: { event: Listing; when: { date: string; time: string } }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const kind = event.kind ?? event.source.kind;
  const place = event.venue && !event.title.includes(event.venue) ? event.venue : event.source.name;
  return (
    <View style={[styles.card, { backgroundColor: kindColors[kind] }]}>
      <View style={styles.cardTop}>
        <View style={styles.kindChip}>
          <AppText variant="label" style={styles.kindText}>{t(`calendar.filter.${kind}`)}</AppText>
        </View>
        <AppText variant="label" style={styles.soft} numberOfLines={1}>{when.date}</AppText>
      </View>
      <View style={styles.cardBottom}>
        <AppText style={styles.time}>{when.time}</AppText>
        <AppText style={styles.title} numberOfLines={4}>{event.title}</AppText>
        <View style={styles.placeRow}>
          <MapPin size={14} color={posterText.soft} />
          <AppText variant="label" style={styles.soft} numberOfLines={1}>{place}</AppText>
        </View>
      </View>
    </View>
  );
}

type Details = { title: string; url: string; kind: Listing['source']['kind']; place: string; date: string; time: string };

// A tap on an event never leaves the app by accident: it shows the details first, and the
// website opens only from the button in there.
function EventDetails({ details, onClose }: { details: Details | null; onClose: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <Modal visible={!!details} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {details ? (
        <View style={[styles.sheet, { backgroundColor: colors.bg }]}>
          <View style={styles.sheetTop}>
            <IconButton icon={<X size={22} color={colors.text} />} accessibilityLabel={t('common.close')} onPress={onClose} />
          </View>
          <View style={[styles.sheetPoster, { backgroundColor: kindColors[details.kind] }]}>
            <AppText variant="label" style={styles.soft}>{details.date}</AppText>
            <AppText style={styles.time}>{details.time}</AppText>
            <AppText style={styles.title}>{details.title}</AppText>
            <View style={styles.placeRow}>
              <MapPin size={14} color={posterText.soft} />
              <AppText variant="label" style={styles.soft}>{details.place}</AppText>
            </View>
          </View>
          <Button title={t('events.openLink')} icon={<ExternalLink size={18} color={colors.onDeep} />}
            onPress={() => open(details.url, t('calendar.linkUnavailable'))} />
        </View>
      ) : null}
    </Modal>
  );
}

// The events you kept, small, under the stack. Tap opens, x removes.
export function SavedEvents({ today, max = 3 }: { today: string; max?: number }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const when = useWhen();
  const saved = useSavedEvents((s) => s.saved);
  const remove = useSavedEvents((s) => s.remove);
  const [details, setDetails] = useState<Details | null>(null);
  if (!saved.length) return null;
  const row = (e: SavedEvent) => {
    const w = when(e, today);
    return (
      <View key={e.key} style={styles.savedRow}>
        <View style={[styles.savedDot, { backgroundColor: kindColors[e.kind] }]} />
        <Pressable style={styles.fill} accessibilityRole="button" onPress={() => setDetails({ title: e.title, url: e.url, kind: e.kind, place: e.place, ...w })}>
          <AppText variant="bodyStrong" numberOfLines={1}>{e.title}</AppText>
          <AppText variant="label" style={{ color: colors.muted }} numberOfLines={1}>{w.date} · {w.time} · {e.place}</AppText>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t('events.remove', { title: e.title })} hitSlop={10} onPress={() => remove(e.key)}>
          <X size={16} color={colors.muted} />
        </Pressable>
      </View>
    );
  };
  return (
    <View style={styles.saved}>
      <AppText variant="label" style={{ color: colors.muted }}>{t('events.savedTitle', { count: saved.length })}</AppText>
      {saved.slice(0, max).map(row)}
      {saved.length > max ? <AppText variant="label" style={{ color: colors.muted }}>{t('events.more', { count: saved.length - max })}</AppText> : null}
      <EventDetails details={details} onClose={() => setDetails(null)} />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  fill: { flex: 1 },
  center: { textAlign: 'center' },
  deck: { flex: 1, gap: spacing.md },
  stack: { flex: 1, minHeight: 240 },
  cardWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  card: { flex: 1, borderRadius: 28, padding: spacing.xl, justifyContent: 'space-between', overflow: 'hidden' },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  kindChip: { backgroundColor: posterText.strong, borderRadius: 8, paddingHorizontal: spacing.md, minHeight: 24, justifyContent: 'center' },
  kindText: { color: posterText.ink },
  soft: { color: posterText.soft, flexShrink: 1 },
  cardBottom: { gap: spacing.sm },
  time: { fontFamily: fonts.headingBold, fontSize: 44, lineHeight: 48, color: posterText.strong, fontVariant: ['tabular-nums'] },
  title: { fontFamily: fonts.headingBold, fontSize: 26, lineHeight: 30, color: posterText.strong, letterSpacing: -0.5 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  stamp: { position: 'absolute', top: spacing.xl, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: 10, borderWidth: 2 },
  stampKeep: { left: spacing.xl, borderColor: posterText.strong, transform: [{ rotate: '-10deg' }] },
  stampSkip: { right: spacing.xl, borderColor: posterText.strong, transform: [{ rotate: '10deg' }] },
  stampText: { color: posterText.strong, textTransform: 'uppercase', letterSpacing: 1 },
  buttons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl },
  round: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  roundLine: { borderWidth: 1.5, borderColor: c.line, backgroundColor: c.surface },
  count: { color: c.muted },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  saved: { gap: spacing.xs },
  savedRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  sheet: { flex: 1, padding: spacing.xl, gap: spacing.xl },
  sheetTop: { flexDirection: 'row', justifyContent: 'flex-end' },
  sheetPoster: { borderRadius: 28, padding: spacing.xl, gap: spacing.sm },
  savedDot: { width: 8, height: 8, borderRadius: 4 },
}));
