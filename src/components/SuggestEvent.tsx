import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { type EventKind, submitEvent } from '@/api/eventSubmissions';
import type { CityId } from '@/api/types';
import { formatDate } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';
import { feedback } from '@/lib/haptics';
import { kindColors } from '@/lib/tierColors';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Pressable } from './Pressable';
import { Sheet } from './Sheet';
import { TextField } from './TextField';

const KINDS: EventKind[] = ['party', 'market', 'music', 'culture', 'campus', 'sport', 'film'];
const DAYS = 30;

// Stalls and small parties are in no calendar. Members add them, the team approves them.
export function SuggestEvent({ city, visible, onClose }: { city: CityId; visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Sheet visible={visible} title={t('events.addTitle')} onClose={onClose}>
      {visible ? <Form city={city} onClose={onClose} /> : null}
    </Sheet>
  );
}

function Form({ city, onClose }: { city: CityId; onClose: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const [days] = useState(() => Array.from({ length: DAYS }, (_, i) => {
    const day = new Date();
    day.setHours(12, 0, 0, 0);
    day.setDate(day.getDate() + i);
    return day;
  }));
  const [title, setTitle] = useState('');
  const [place, setPlace] = useState('');
  const [link, setLink] = useState('');
  const [time, setTime] = useState('18:00');
  const [day, setDay] = useState(0);
  const [kind, setKind] = useState<EventKind>('party');
  const [busy, setBusy] = useState(false);

  const clock = /^([01]?\d|2[0-3])[:.]([0-5]\d)$/.exec(time.trim());
  const url = link.trim();
  const badLink = !!url && !/^https:\/\/\S+$/.test(url);

  async function send() {
    if (!clock) return Alert.alert(t('events.addBadTime'));
    const start = new Date(days[day]);
    start.setHours(+clock[1], +clock[2], 0, 0);
    setBusy(true);
    try {
      await submitEvent({ city, title: title.trim(), startsAt: start, place: place.trim(), url: url || undefined, kind });
      feedback('tick');
      onClose();
      Alert.alert(t('events.addThanks'), t('events.addThanksText'));
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const chip = (on: boolean, color: string = colors.text) => [styles.chip, on && { backgroundColor: color, borderColor: color }];
  return (
    <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <AppText variant="secondary">{t('events.addHint')}</AppText>
      <TextField label={t('events.addName')} placeholder={t('events.addNamePlaceholder')} value={title} onChangeText={setTitle} maxLength={120} />
      <View style={styles.row}>
        {KINDS.map((k) => (
          <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: k === kind }} onPress={() => setKind(k)} style={chip(k === kind, kindColors[k])}>
            <AppText variant="bodyStrong" style={{ color: k === kind ? '#FFFFFF' : colors.text }}>{t(`calendar.filter.${k}`)}</AppText>
          </Pressable>
        ))}
      </View>
      <View style={styles.group}>
        <AppText variant="label">{t('events.addDay')}</AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
          {days.map((d, i) => (
            <Pressable key={d.getTime()} accessibilityRole="button" accessibilityState={{ selected: i === day }} onPress={() => setDay(i)} style={chip(i === day)}>
              <AppText variant="bodyStrong" style={{ color: i === day ? colors.bg : colors.text }}>
                {i === 0 ? t('calendar.group.today') : i === 1 ? t('calendar.group.tomorrow') : formatDate(d, { weekday: 'short', day: 'numeric', month: 'numeric' })}
              </AppText>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <TextField label={t('events.addTime')} value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" maxLength={5} />
      <TextField label={t('events.addPlace')} placeholder={t('events.addPlacePlaceholder')} value={place} onChangeText={setPlace} maxLength={120} />
      <TextField label={t('events.addLink')} placeholder="https://" value={link} onChangeText={setLink} error={badLink && url.length > 8 ? t('events.addBadLink') : null}
        autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={500} />
      <Button title={t('events.addSend')} loading={busy} disabled={title.trim().length < 3 || badLink} onPress={send} />
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  form: { gap: spacing.lg, paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xxxl },
  group: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  days: { gap: spacing.sm },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line },
}));
