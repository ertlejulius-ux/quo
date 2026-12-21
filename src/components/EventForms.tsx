import { CalendarPlus, Share2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { submitEvent, type EventKind } from '@/api/eventSubmissions';
import type { CityId } from '@/api/types';
import { dayKey } from '@/api/vienna';
import { addToPhoneCalendar, type PlanEvent, shareIcs } from '@/lib/calendarExport';
import { errorMessage } from '@/lib/errors';
import { feedback } from '@/lib/haptics';
import { kindColors, posterText } from '@/lib/tierColors';
import { usePersonalEvents } from '@/store/personalEvents';
import { layout, makeStyles, spacing, useColors, radius } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { DayStrip, EventRow, type Item, Sheet } from './EventPlanner';
import { Pressable } from './Pressable';
import { SegmentedControl } from './SegmentedControl';
import { TextField } from './TextField';

const kinds: EventKind[] = ['campus', 'music', 'film', 'culture', 'market'];

// Vienna wall-clock time of a day key and "19:30" as a timestamp.
function viennaTime(day: string, hm: string): number {
  const [h, m] = hm.split(':').map(Number);
  const guess = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10), h, m);
  for (const offset of [1, 2]) {
    const t = guess - offset * 3600_000;
    const shown = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Vienna', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t);
    if (shown === `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`) return t;
  }
  return guess - 3600_000;
}

// One form for both: a private plan that stays on the phone, or a suggestion for everyone
// that the team approves first.
export function AddEventSheet({ visible, onClose, city, today, day: initialDay }: {
  visible: boolean; onClose: () => void; city: CityId; today: string; day: string;
}) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const addMine = usePersonalEvents((s) => s.add);
  const [mode, setMode] = useState<'mine' | 'submit'>('mine');
  const [title, setTitle] = useState('');
  const [day, setDay] = useState(initialDay);
  const [time, setTime] = useState('19:00');
  const [place, setPlace] = useState('');
  const [url, setUrl] = useState('');
  const [kind, setKind] = useState<EventKind>('culture');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function reset() {
    setTitle(''); setTime('19:00'); setPlace(''); setUrl(''); setError(null); setKind('culture');
  }

  async function save() {
    const name = title.trim();
    if (name.length < 3) return setError(t('events.badTitle'));
    if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(time.trim())) return setError(t('events.badTime'));
    const link = url.trim();
    if (link && !/^https:\/\/\S+$/.test(link)) return setError(t('events.badUrl'));
    const at = viennaTime(day, time.trim().padStart(5, '0'));
    setError(null);
    if (mode === 'mine') {
      addMine({ title: name, time: at, place: place.trim() || undefined, url: link || undefined });
      feedback('success');
      reset();
      onClose();
      return;
    }
    setBusy(true);
    try {
      await submitEvent({ city, title: name, startsAt: new Date(at), place: place.trim() || undefined, url: link || undefined, kind });
      feedback('success');
      reset();
      onClose();
      Alert.alert(t('events.submitted'));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet visible={visible} title={t('events.addTitle')} onClose={onClose}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <SegmentedControl value={mode} onChange={setMode} options={[
            { value: 'mine', label: t('events.modeMine') },
            { value: 'submit', label: t('events.modeSubmit') },
          ]} />
          <AppText variant="secondary">{mode === 'mine' ? t('events.modeMineText') : t('events.modeSubmitText')}</AppText>
          <TextField label={t('events.fieldTitle')} value={title} onChangeText={setTitle} maxLength={120} />
          <View style={styles.field}>
            <AppText variant="label" style={{ color: colors.muted }}>{t('events.fieldDay')}</AppText>
            <DayStrip today={today} value={day} onChange={setDay} counts={{}} />
          </View>
          <TextField label={t('events.fieldTime')} value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" maxLength={5} />
          <TextField label={t('events.fieldPlace')} value={place} onChangeText={setPlace} maxLength={120} />
          <TextField label={t('events.fieldUrl')} value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" maxLength={500} />
          {mode === 'submit' ? (
            <View style={styles.field}>
              <AppText variant="label" style={{ color: colors.muted }}>{t('events.fieldKind')}</AppText>
              <View style={styles.kinds}>
                {kinds.map((k) => {
                  const selected = k === kind;
                  return (
                    <Pressable key={k} accessibilityRole="radio" accessibilityState={{ selected }} onPress={() => setKind(k)}
                      style={[styles.kind, { borderColor: selected ? kindColors[k] : colors.line, backgroundColor: selected ? kindColors[k] : 'transparent' }]}>
                      <AppText variant="label" style={{ color: selected ? posterText.strong : colors.text }}>{t(`calendar.filter.${k}`)}</AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
          {error ? <AppText variant="secondary" style={{ color: colors.text }} accessibilityRole="alert">{error}</AppText> : null}
          <Button title={mode === 'mine' ? t('events.saveMine') : t('events.submit')} loading={busy} onPress={save} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Sheet>
  );
}

// The next seven days of what you kept and planned, ready for your own calendar.
export function WeekSheet({ visible, onClose, today, items, onOpen }: {
  visible: boolean; onClose: () => void; today: string; items: Item[]; onOpen: (e: Item) => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const [busy, setBusy] = useState<'cal' | 'file' | null>(null);
  const groups = useMemo(() => {
    const map = new Map<string, Item[]>();
    for (const e of items) map.set(dayKey(e.time), [...(map.get(dayKey(e.time)) ?? []), e]);
    return [...map.entries()];
  }, [items]);
  const plan: PlanEvent[] = items.map((e) => ({ key: e.key, title: e.title, time: e.time, dayOnly: e.dayOnly, place: e.place, url: e.url || undefined }));

  async function toCalendar() {
    setBusy('cal');
    try {
      const count = await addToPhoneCalendar(plan);
      feedback('success');
      Alert.alert(t('events.exportDone', { count }));
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      Alert.alert(code === 'DENIED' ? t('events.exportDenied') : code === 'NO_CALENDAR' ? t('events.exportNoCalendar') : errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function toFile() {
    setBusy('file');
    try {
      await shareIcs(plan);
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Sheet visible={visible} title={t('events.week')} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.list}>
        {groups.length ? groups.map(([d, list]) => (
          <View key={d} style={styles.group}>
            <AppText variant="label" style={{ color: colors.muted }}>
              {d === today ? t('calendar.group.today') : new Date(list[0].time).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Vienna' })}
            </AppText>
            {list.map((e) => <EventRow key={e.key} event={e} today={today} onOpen={onOpen} />)}
          </View>
        )) : <AppText variant="secondary" style={styles.center}>{t('events.weekEmpty')}</AppText>}
      </ScrollView>
      {items.length ? (
        <View style={styles.footer}>
          {Platform.OS !== 'web' ? (
            <Button title={t('events.exportCalendar')} icon={<CalendarPlus size={18} color={colors.onDeep} />} loading={busy === 'cal'} onPress={toCalendar} />
          ) : null}
          <Button variant="secondary" title={t('events.exportFile')} icon={<Share2 size={18} color={colors.text} />} loading={busy === 'file'} onPress={toFile} />
          <AppText variant="label" style={[styles.center, { color: colors.muted }]}>{t('events.exportHint')}</AppText>
        </View>
      ) : null}
    </Sheet>
  );
}

const useStyles = makeStyles((c) => ({
  flex: { flex: 1 },
  form: { paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xxxl, gap: spacing.lg },
  field: { gap: spacing.sm },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  kind: { borderWidth: 1.5, borderRadius: radius.control, paddingHorizontal: spacing.md, minHeight: 36, justifyContent: 'center' },
  list: { paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xl, gap: spacing.lg },
  group: { gap: 2 },
  center: { textAlign: 'center', paddingVertical: spacing.md },
  footer: { paddingHorizontal: layout.screenPadding, paddingTop: spacing.md, gap: spacing.sm, borderTopWidth: 1, borderTopColor: c.line },
}));
