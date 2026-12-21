import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

import { type Outing, useOutings } from '@/api/discovery';
import { formatDate } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';
import { makeStyles, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { ProgressBar } from './ProgressBar';
import { ErrorView } from './StateViews';

const sections = ['city_events', 'weekend', 'campus'] as const;

export function Outings({ day, dailyDone }: { day: string; dailyDone: boolean }) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useStyles();
  const outings = useOutings(day);
  const [selected, setSelected] = useState<Outing['kind'] | null>(null);
  if (outings.isError) return <ErrorView error={outings.error} onRetry={() => outings.refetch()} />;
  if (!outings.items.length) return null;
  return (
    <View>
      {sections.map((kind) => {
        const items = outings.items.filter((item) => item.kind === kind);
        if (!items.length) return null;
        const count = items.filter((item) => item.done).length;
        const expanded = kind === selected;
        const Chevron = expanded ? ChevronUp : ChevronDown;
        return (
          <View key={kind} style={styles.section}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              onPress={() => setSelected(expanded ? null : kind)}
              style={styles.row}
            >
              <AppText variant="bodyStrong" style={styles.grow}>{t(`outings.${kind}`)}</AppText>
              <AppText variant="secondary">
                {kind === 'campus' ? t('outings.progress', { total: items.length, done: count }) : items.length}
              </AppText>
              <Chevron size={18} color={colors.muted} />
            </Pressable>
            {expanded ? (
              <View style={styles.list}>
                {kind === 'campus' ? (
                  <View style={styles.entry}>
                    <AppText variant="bodyStrong">{count === items.length ? t('outings.complete') : t('outings.welcome')}</AppText>
                    <ProgressBar value={count / items.length} accessibilityLabel={t('outings.progress', { done: count, total: items.length })} />
                  </View>
                ) : null}
                <AppText variant="secondary">{dailyDone ? t('outings.tomorrow') : t('outings.slot')}</AppText>
                {items.map((item) => <OutingRow key={item.quest.id} item={item} dailyDone={dailyDone} />)}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function OutingRow({ item, dailyDone }: { item: Outing; dailyDone: boolean }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const date = (value: string) => formatDate(new Date(value), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const { quest, url } = item;
  return (
    <View style={styles.entry}>
      {item.partner ? <AppText variant="label">{item.partner}</AppText> : null}
      <AppText variant="heading">{quest.title}</AppText>
      {item.place ? <AppText variant="bodyStrong">{item.place}</AppText> : null}
      {item.start && item.end ? <AppText variant="secondary">{date(item.start)} – {date(item.end)}</AppText> : null}
      <AppText variant="body">{quest.description}</AppText>
      <AppText variant="secondary">{t('quest.minutes', { count: quest.duration_minutes ?? 0 })} · {quest.boosted_xp ?? quest.xp} XP</AppText>
      {item.done ? <AppText variant="bodyStrong">{t('today.done')}</AppText> : !dailyDone && item.open ? (
        <Button
          title={t('outings.start')}
          variant="secondary"
          onPress={() => router.push({ pathname: '/quest/[id]', params: { id: quest.id, outing: '1' } })}
        />
      ) : null}
      {url ? (
        <Button
          title={item.kind === 'campus' ? t('outings.club') : t('outings.details')}
          variant="ghost"
          onPress={() => Linking.openURL(url).catch((err) => Alert.alert(errorMessage(err)))}
        />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  section: { borderTopWidth: 1, borderTopColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: spacing.sm },
  grow: { flex: 1 },
  list: { gap: spacing.xl, paddingBottom: spacing.lg },
  entry: { gap: spacing.sm },
}));
