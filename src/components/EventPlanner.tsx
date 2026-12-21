import { Bookmark, BookmarkCheck, ExternalLink, Info, MapPin, X } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Alert, Linking, Modal, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import type { Listing } from '@/api/calendars';
import { dayKey, plusDays } from '@/api/vienna';
import { Pressable } from '@/components/Pressable';
import { formatDate } from '@/i18n/format';
import { feedback } from '@/lib/haptics';
import { kindColors, posterText } from '@/lib/tierColors';
import { usePersonalEvents } from '@/store/personalEvents';
import { eventKey, useSavedEvents } from '@/store/savedEvents';
import { fonts, layout, makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { type EventFilter, EventFilters } from './CityCalendar';
import { IconButton } from './IconButton';

// The events tab is a small planner: pick a day, see its best event large and a few more
// below, keep what you like. Nothing on the page leaves the app; links open only from the
// details sheet. The page does not scroll; the full list lives in a sheet.

type Item = { key: string; title: string; url: string; time: number; dayOnly?: boolean; kind: Listing['source']['kind']; place: string; personalId?: string; pending?: boolean };

const toItem = (e: Listing): Item => ({
  key: eventKey(e), title: e.title, url: e.url, time: e.time, dayOnly: e.dayOnly,
  kind: e.kind ?? e.source.kind,
  place: e.venue && !e.title.includes(e.venue) ? e.venue : e.source.name,
  personalId: e.personalId, pending: e.pending,
});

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

function useSaved(item: Item) {
  const saved = useSavedEvents((s) => s.saved.some((x) => x.key === item.key));
  const remove = useSavedEvents((s) => s.remove);
  const add = useSavedEvents((s) => s.saveItem);
  return { saved, toggle: () => { feedback('tick'); if (saved) remove(item.key); else add(item); } };
}

// Seven days, all visible at once. Each shows how many events it has as small dots.
export function DayStrip({ today, value, onChange, counts }: { today: string; value: string; onChange: (day: string) => void; counts: Record<string, number> }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const days = Array.from({ length: 7 }, (_, i) => plusDays(today, i));
  return (
    <View style={styles.strip} accessibilityRole="tablist">
      {days.map((day, i) => {
        const selected = day === value;
        const date = new Date(day + 'T12:00:00');
        const name = i === 0 ? t('calendar.group.today') : formatDate(date, { weekday: 'short' }).replace('.', '');
        const n = Math.min(3, counts[day] ?? 0);
        const fg = selected ? colors.onDeep : colors.text;
        return (
          <Pressable key={day} accessibilityRole="tab" accessibilityState={{ selected }}
            accessibilityLabel={formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}
            onPress={() => { if (!selected) feedback('tick'); onChange(day); }}
            style={[styles.day, selected && { backgroundColor: colors.brand }]}>
            <AppText variant="label" style={{ color: selected ? colors.onDeep : colors.muted }} numberOfLines={1}>{name}</AppText>
            <AppText style={[styles.dayNumber, { color: fg }]}>{date.getDate()}</AppText>
            <View style={styles.dots}>
              {Array.from({ length: n }, (_, k) => <View key={k} style={[styles.countDot, { backgroundColor: fg }]} />)}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

// The day's main event as a poster. Tap shows details; the bookmark keeps it.
export function Highlight({ event, today, onOpen, onStep, position }: {
  event: Item; today: string; onOpen: (e: Item) => void; onStep?: (by: number) => void; position?: string;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const w = useWhen()(event, today);
  const { saved, toggle } = useSaved(event);
  const Mark = saved ? BookmarkCheck : Bookmark;
  return (
    <View style={[styles.poster, { backgroundColor: kindColors[event.kind] }]}
      accessible accessibilityLabel={`${event.title}, ${w.date} ${w.time}, ${event.place}${position ? ', ' + position : ''}`}
      accessibilityHint={t('events.cardHint')}
      accessibilityActions={[{ name: 'activate' }, { name: 'increment', label: t('events.next') }, { name: 'decrement', label: t('events.previous') }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment') onStep?.(1);
        else if (e.nativeEvent.actionName === 'decrement') onStep?.(-1);
        else onOpen(event);
      }}>
      {/* Like stories: tap the right side for the next event, the left side to go back. */}
      <View style={styles.zones}>
        <Pressable style={styles.zoneBack} onPress={() => onStep?.(-1)} />
        <Pressable style={styles.zoneNext} onPress={() => onStep?.(1)} />
      </View>
      <View style={styles.posterTop} pointerEvents="box-none">
        <View style={styles.kindChip}>
          <AppText variant="label" style={styles.kindText}>{t(`calendar.filter.${event.kind}`)}</AppText>
        </View>
        {position ? <AppText variant="label" style={styles.soft}>{position}</AppText> : null}
        <View style={styles.grow} pointerEvents="none" />
        {event.personalId ? null : (
          <Pressable accessibilityRole="button" accessibilityLabel={saved ? t('events.unsave') : t('events.save')}
            accessibilityState={{ selected: saved }} hitSlop={12} onPress={toggle} style={styles.posterMark}>
            <Mark size={22} color={posterText.strong} />
          </Pressable>
        )}
      </View>
      <View style={styles.posterBottom} pointerEvents="box-none">
        <View pointerEvents="none" style={styles.posterText}>
          <AppText style={styles.time}>{w.time}</AppText>
          <AppText style={styles.title} numberOfLines={5}>{event.title}</AppText>
          <View style={styles.placeRow}>
            <MapPin size={14} color={posterText.soft} />
            <AppText variant="label" style={styles.soft} numberOfLines={1}>{event.place}</AppText>
          </View>
        </View>
        <Pressable accessibilityRole="button" onPress={() => onOpen(event)} style={styles.detailsButton} hitSlop={8}>
          <Info size={16} color={posterText.ink} />
          <AppText variant="label" style={styles.kindText}>{t('events.details')}</AppText>
        </Pressable>
      </View>
    </View>
  );
}

// One compact line: colour dot, time, title and place, bookmark on the right.
export function EventRow({ event, today, onOpen, showDate }: { event: Item; today: string; onOpen: (e: Item) => void; showDate?: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const w = useWhen()(event, today);
  const { saved, toggle } = useSaved(event);
  const Mark = saved ? BookmarkCheck : Bookmark;
  return (
    <View style={styles.row}>
      <Pressable style={styles.rowMain} accessibilityRole="button" onPress={() => onOpen(event)}>
        <View style={[styles.rowDot, { backgroundColor: kindColors[event.kind] }]} />
        <AppText variant="bodyStrong" style={styles.rowTime}>{w.time}</AppText>
        <View style={styles.grow}>
          <AppText variant="bodyStrong" numberOfLines={1}>{event.title}</AppText>
          <AppText variant="label" style={{ color: colors.muted }} numberOfLines={1}>
            {[showDate ? w.date : null, event.pending ? t('events.pending') : null, event.place].filter(Boolean).join(' · ')}
          </AppText>
        </View>
      </Pressable>
      {event.personalId ? <View style={styles.rowMark} /> : (
        <Pressable accessibilityRole="button" accessibilityLabel={saved ? t('events.unsave') : t('events.save')}
          accessibilityState={{ selected: saved }} hitSlop={10} onPress={toggle} style={styles.rowMark}>
          <Mark size={20} color={saved ? colors.accent : colors.muted} />
        </Pressable>
      )}
    </View>
  );
}

export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.sheet} edges={['top', 'bottom']}>
        <View style={styles.sheetHeader}>
          <AppText variant="title">{title}</AppText>
          <IconButton icon={<X size={22} color={colors.text} />} accessibilityLabel={t('common.close')} onPress={onClose} />
        </View>
        {children}
      </SafeAreaView>
    </Modal>
  );
}

// Details first, then the website: a tap never leaves the app by accident.
export function EventDetails({ event, today, onClose }: { event: Item | null; today: string; onClose: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const when = useWhen();
  const saved = useSavedEvents((s) => !!event && s.saved.some((x) => x.key === event.key));
  const remove = useSavedEvents((s) => s.remove);
  const add = useSavedEvents((s) => s.saveItem);
  const removeMine = usePersonalEvents((s) => s.remove);
  return (
    <Sheet visible={!!event} title="" onClose={onClose}>
      {event ? (
        <View style={styles.sheetBody}>
          <View style={[styles.detailPoster, { backgroundColor: kindColors[event.kind] }]}>
            <View style={styles.kindChip}>
              <AppText variant="label" style={styles.kindText}>{t(`calendar.filter.${event.kind}`)}</AppText>
            </View>
            <AppText variant="label" style={styles.soft}>{when(event, today).date}</AppText>
            <AppText style={styles.time}>{when(event, today).time}</AppText>
            <AppText style={styles.title}>{event.title}</AppText>
            <View style={styles.placeRow}>
              <MapPin size={14} color={posterText.soft} />
              <AppText variant="label" style={styles.soft}>{event.place}</AppText>
            </View>
          </View>
          {event.pending ? <AppText variant="secondary" style={styles.center}>{t('events.pending')}</AppText> : null}
          <View style={styles.detailButtons}>
            {event.url ? (
              <Button title={t('events.openLink')} icon={<ExternalLink size={18} color={colors.onDeep} />}
                onPress={() => Linking.openURL(event.url).catch(() => Alert.alert(t('calendar.linkUnavailable')))} />
            ) : null}
            {event.personalId ? (
              <Button variant="ghost" title={t('events.deleteMine')} onPress={() => { removeMine(event.personalId!); onClose(); }} />
            ) : null}
            {event.personalId ? null : <Button variant="secondary" title={saved ? t('events.unsave') : t('events.save')}
              icon={saved ? <BookmarkCheck size={18} color={colors.text} /> : <Bookmark size={18} color={colors.text} />}
              onPress={() => (saved ? remove(event.key) : add(event))} />}
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

// Every upcoming event, grouped by day, with the category filter. Scrolls, because it is a sheet.
export function AllEventsSheet({ visible, onClose, events, today, onOpen, top }: {
  visible: boolean; onClose: () => void; events: Listing[]; today: string; onOpen: (e: Item) => void; top?: ReactNode;
}) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const when = useWhen();
  const [filter, setFilter] = useState<EventFilter>('all');
  const groups = useMemo(() => {
    const map = new Map<string, Item[]>();
    for (const e of events) {
      const item = toItem(e);
      if (filter !== 'all' && item.kind !== filter) continue;
      const day = dayKey(e.time);
      map.set(day, [...(map.get(day) ?? []), item]);
    }
    return [...map.entries()];
  }, [events, filter]);
  return (
    <Sheet visible={visible} title={t('events.allTitle')} onClose={onClose}>
      <EventFilters value={filter} onChange={setFilter} />
      <ScrollView contentContainerStyle={styles.sheetList}>
        {top}
        {groups.length ? groups.map(([day, items]) => (
          <View key={day} style={styles.group}>
            <AppText variant="label" style={{ color: colors.muted }}>{when(items[0], today).date}</AppText>
            {items.map((e) => <EventRow key={e.key} event={e} today={today} onOpen={onOpen} />)}
          </View>
        )) : <AppText variant="secondary" style={styles.center}>{t('events.nothingDay')}</AppText>}
      </ScrollView>
    </Sheet>
  );
}

export { toItem, type Item };

const useStyles = makeStyles((c) => ({
  grow: { flex: 1 },
  center: { textAlign: 'center', paddingVertical: spacing.xl },
  strip: { flexDirection: 'row', gap: 4 },
  day: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: 16, gap: 2 },
  dayNumber: { fontFamily: fonts.headingBold, fontSize: 20, lineHeight: 24, fontVariant: ['tabular-nums'] },
  dots: { flexDirection: 'row', gap: 3, height: 5 },
  countDot: { width: 4, height: 4, borderRadius: 2, opacity: 0.7 },
  poster: { flex: 1, minHeight: 240, borderRadius: 28, padding: spacing.xl, justifyContent: 'space-between', overflow: 'hidden' },
  posterTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  zones: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row' },
  zoneBack: { flex: 1 },
  zoneNext: { flex: 1 },
  detailsButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm,
    backgroundColor: posterText.strong, borderRadius: 16, paddingHorizontal: spacing.md, minHeight: 32 },
  posterMark: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: posterText.line },
  posterBottom: { alignItems: 'flex-start' },
  posterText: { gap: spacing.xs },
  kindChip: { alignSelf: 'flex-start', backgroundColor: posterText.strong, borderRadius: 8, paddingHorizontal: spacing.md, minHeight: 24, justifyContent: 'center' },
  kindText: { color: posterText.ink },
  soft: { color: posterText.soft, flexShrink: 1 },
  time: { fontFamily: fonts.headingBold, fontSize: 40, lineHeight: 44, color: posterText.strong, fontVariant: ['tabular-nums'] },
  title: { fontFamily: fonts.headingBold, fontSize: 24, lineHeight: 28, color: posterText.strong, letterSpacing: -0.4 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  rowDot: { width: 8, height: 8, borderRadius: 4 },
  rowTime: { width: 50, fontVariant: ['tabular-nums'] },
  rowMark: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sheet: { flex: 1, backgroundColor: c.bg },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: layout.screenPadding, paddingVertical: spacing.md },
  sheetBody: { flex: 1, paddingHorizontal: layout.screenPadding, gap: spacing.xl, justifyContent: 'center' },
  sheetList: { paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xxl, gap: spacing.lg },
  group: { gap: 2 },
  detailPoster: { borderRadius: 28, padding: spacing.xl, gap: spacing.sm },
  detailButtons: { gap: spacing.sm },
}));
