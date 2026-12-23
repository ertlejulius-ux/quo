import { Check, ChevronRight, Coffee, Images, SlidersHorizontal, House } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Choices, RingDay } from '@/api/choices';
import { useWeekReview } from '@/hooks/choices';
import { formatDate } from '@/i18n/format';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Pressable } from './Pressable';
import { Sheet } from './Sheet';
import { WeekRing } from './WeekRing';

type Props = {
  visible: boolean;
  data: Choices;
  busy: boolean;
  onClose: () => void;
  onFreeDay: () => void;
  onSick: () => void;
  onRules: () => void;
  onReview: () => void;
};

// The week in full, and what to do on a day without a quest.
export function WeekSheet({ visible, data, busy, onClose, onFreeDay, onSick, onRules, onReview }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { goal, done, days } = data.week;
  const photos = useWeekReview(null).data?.photos.length; // undefined while unknown
  return (
    <Sheet visible={visible} title={t('ring.title')} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.ring}>
          <WeekRing goal={goal} done={done} size={168} showCount />
          <AppText variant="body" style={styles.centered}>{t('ring.progress', { done, count: goal })}</AppText>
          {data.month ? <AppText variant="secondary" style={styles.centered}>{t('ring.month', { count: data.month })}</AppText> : null}
        </View>
        <View style={styles.days}>
          {days.map((day) => <Day key={day.date} day={day} today={data.date} />)}
        </View>
        <View>
          {done > 0 && photos !== 0 ? <Row icon={<Images size={20} color={colors.text} />} title={t('review.title')} text={t('review.row')} onPress={onReview} /> : null}
          <Row icon={<Coffee size={20} color={colors.text} />} title={t('ring.free')}
            text={data.free_day ? t('ring.freeOn') : t('ring.freeLeft', { count: data.free_left })}
            disabled={busy || data.free_day || data.free_left === 0 || data.done > 0} onPress={onFreeDay} />
          <Row icon={<House size={20} color={colors.text} />} title={t('ring.sick')}
            text={data.sick ? t('ring.sickOn') : t('ring.sickText')}
            disabled={busy || data.sick} onPress={onSick} />
          <Row icon={<SlidersHorizontal size={20} color={colors.text} />} title={t('rules.title')} text={t('ring.rulesText')} onPress={onRules} />
        </View>
      </ScrollView>
    </Sheet>
  );
}

function Day({ day, today }: { day: RingDay; today: string }) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const date = new Date(day.date + 'T12:00:00');
  const state = day.done > 0 ? 'done' : day.free ? 'free' : day.sick ? 'sick' : null;
  return (
    <View style={styles.day} accessible
      accessibilityLabel={[formatDate(date, { weekday: 'long' }), state ? t(`ring.state.${state}`) : null].filter(Boolean).join(', ')}>
      <AppText variant="label" style={{ color: day.date === today ? colors.text : colors.muted }}>
        {formatDate(date, { weekday: 'short' }).replace('.', '')}
      </AppText>
      <View style={[styles.dot, day.date === today && { borderColor: colors.accent }, state === 'done' && { backgroundColor: colors.brand, borderColor: colors.brand }]}>
        {state === 'done' ? <Check size={16} color={colors.onDeep} strokeWidth={2.5} /> : null}
        {state === 'free' ? <Coffee size={15} color={colors.muted} /> : null}
        {state === 'sick' ? <House size={15} color={colors.muted} /> : null}
      </View>
    </View>
  );
}

function Row({ icon, title, text, disabled, onPress }: { icon: ReactNode; title: string; text: string; disabled?: boolean; onPress: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.row, (pressed || disabled) && { opacity: 0.5 }]}>
      {icon}
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="secondary">{text}</AppText>
      </View>
      {disabled ? null : <ChevronRight size={18} color={colors.muted} />}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xxxl, gap: spacing.xxl },
  ring: { alignItems: 'center', gap: spacing.lg, paddingTop: spacing.md },
  centered: { textAlign: 'center' },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: spacing.xs },
  dot: { width: 34, height: 34, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, minHeight: 68, borderTopWidth: 1, borderTopColor: colors.line },
  flex: { flex: 1 },
}));
