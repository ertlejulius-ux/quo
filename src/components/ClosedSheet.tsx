import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatDate } from '@/i18n/format';
import { feedback } from '@/lib/haptics';
import { closedFor } from '@/lib/lock/block';
import { dayWords } from '@/lib/lock/words';
import { layout, makeStyles, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Pressable } from './Pressable';
import { Sheet } from './Sheet';
import { Wheel } from './Wheel';

const choices = ['tomorrow', 'days', 'week', 'date'] as const;
const length = { tomorrow: 1, days: 3, week: 7 };
const FAR = 60; // days ahead at most

// For how long the apps stay closed completely. Until then a quest opens nothing.
export function ClosedSheet({ visible, onClose, onConfirm }: { visible: boolean; onClose: () => void; onConfirm: (until: number) => void }) {
  const { t } = useTranslation();
  return (
    <Sheet visible={visible} title={t('lock.complete.title')} onClose={onClose}>
      {visible ? <Form onConfirm={onConfirm} /> : null}
    </Sheet>
  );
}

function Form({ onConfirm }: { onConfirm: (until: number) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [choice, setChoice] = useState<(typeof choices)[number]>('days');
  const [day, setDay] = useState(13); // two weeks
  const [now] = useState(() => Date.now());
  const until = closedFor(now, choice === 'date' ? day + 1 : length[choice]);
  const dates = Array.from({ length: FAR }, (_, i) =>
    formatDate(new Date(closedFor(now, i + 1)), { weekday: 'short', day: 'numeric', month: 'short', timeZone: undefined }));

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="body">{t('lock.complete.text')}</AppText>
        <View style={styles.list} accessibilityRole="radiogroup">
          {choices.map((id) => {
            const on = id === choice;
            return (
              <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: on }}
                onPress={() => { if (!on) feedback('tick'); setChoice(id); }} style={[styles.item, on && styles.on]}>
                <AppText variant="bodyStrong" style={on ? styles.onText : undefined}>{t(`lock.complete.for.${id}`)}</AppText>
              </Pressable>
            );
          })}
        </View>
        {choice === 'date' ? <Wheel small values={dates} index={day} onChange={setDay} label={t('lock.complete.for.date')} /> : null}
        <AppText variant="secondary">{t('lock.complete.after', { day: dayWords(until) })}</AppText>
      </ScrollView>
      <View style={styles.footer}>
        {/* Counted again: the sheet may have been open over midnight. */}
        <Button title={t('lock.complete.confirm')} onPress={() => onConfirm(Math.max(until, closedFor(Date.now(), 1)))} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.screenPadding, gap: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.xl },
  list: { gap: spacing.sm },
  item: {
    minHeight: 52, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.control,
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface,
  },
  on: { backgroundColor: colors.brand, borderColor: colors.brand },
  onText: { color: colors.onDeep },
  footer: { paddingHorizontal: layout.screenPadding, paddingVertical: spacing.md },
}));
