import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useMemories } from '@/api/discovery';
import { formatDate } from '@/i18n/format';
import { useFlag } from '@/store/remote';
import { spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { ProofPhoto } from './ProofPhoto';
import { ErrorView, LoadingView } from './StateViews';

function shift(month: string, delta: number) {
  const d = new Date(month + 'T12:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + delta);
  return d.toISOString().slice(0, 10);
}

export function MemoryJournal({ current, joined }: { current: string; joined: string }) {
  const { t } = useTranslation();
  const enabled = useFlag('memories');
  const [month, setMonth] = useState<string | null>(null);
  if (!enabled) return null;
  const first = formatDate(new Date(joined), { year: 'numeric', month: 'numeric' });
  const isFirst = month && formatDate(new Date(month), { year: 'numeric', month: 'numeric' }) === first;
  return (
    <View style={{ gap: spacing.sm }}>
      <Button title={month ? t('memories.close') : t('memories.open')} variant="secondary" onPress={() => setMonth(month ? null : current)} />
      {month ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            <Button title={t('memories.previous')} variant="ghost" disabled={!!isFirst} onPress={() => setMonth(shift(month,-1))} />
            <Button title={t('memories.next')} variant="ghost" disabled={month >= current} onPress={() => setMonth(shift(month,1))} />
          </View>
          <Month key={month} month={month} />
        </>
      ) : null}
    </View>
  );
}

function Month({ month }: { month: string }) {
  const { t } = useTranslation();
  const memories = useMemories(month);
  const [limit, setLimit] = useState(4);
  if (memories.isPending) return <LoadingView />;
  if (memories.isError) return <ErrorView error={memories.error} onRetry={() => memories.refetch()} />;
  return (
    <View style={{ gap: spacing.lg }}>
      <AppText variant="heading">{formatDate(new Date(month), { month: 'long', year: 'numeric' })}</AppText>
      {!memories.data.length ? <AppText variant="secondary">{t('memories.empty')}</AppText> : null}
      {memories.data.slice(0,limit).map((entry) => (
        <View key={entry.id} style={{ gap: spacing.sm }}>
          <AppText variant="bodyStrong">{entry.title}</AppText>
          <AppText variant="secondary">{formatDate(new Date(entry.day), { weekday: 'short', day: 'numeric', month: 'short' })} · +{entry.xp} XP</AppText>
          {entry.back && entry.front ? (
            <ProofPhoto questTitle={entry.title} backPath={entry.back} frontPath={entry.front} />
          ) : <AppText variant="secondary">{t('memories.guest')}</AppText>}
        </View>
      ))}
      {memories.data.length > limit ? <Button title={t('memories.more')} variant="ghost" onPress={() => setLimit(limit + 4)} /> : null}
    </View>
  );
}
