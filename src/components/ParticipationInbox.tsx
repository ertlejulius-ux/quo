import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { answerParticipation, type Participation, useParticipations } from '@/api/discovery';
import { useLanguage } from '@/hooks/queries';
import { formatDate } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';
import { useFlag } from '@/store/remote';
import { spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { ErrorView, LoadingView } from './StateViews';
import { TextField } from './TextField';

export function ParticipationInbox({ proof }: { proof?: string }) {
  const { t } = useTranslation();
  const enabled = useFlag('together');
  const inbox = useParticipations();
  if (!enabled) return null;
  if (inbox.isError) return <ErrorView error={inbox.error} onRetry={() => inbox.refetch()} />;
  if (inbox.isPending) return proof ? <LoadingView /> : null;
  const items = inbox.data.filter((item) => (!proof || item.proof === proof));
  if (!items.length) return null;
  return (
    <View style={{ gap: spacing.md }}>
      <AppText variant="heading" accessibilityRole="header">{t('together.title')}</AppText>
      {items.map((item) => <Confirmation key={item.id} item={item} />)}
    </View>
  );
}

function Confirmation({ item }: { item: Participation }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const client = useQueryClient();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  const lock = useRef(false);

  async function answer(accept: boolean) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const xp = await answerParticipation(item.id, accept ? code : null, lang);
      if (xp < 0) {
        setCode('');
        Alert.alert(t('together.wrong'));
      } else if (accept) {
        Alert.alert(xp > 0 ? t('together.credit', { xp }) : t('together.confirmed'));
        for (const key of ['today','progress','friends','feed','profile','duels','leaderboard','achievements','memories','outings','challenges','invite']) {
          void client.invalidateQueries({ queryKey: [key] });
        }
      }
    } catch (error) {
      Alert.alert(errorMessage(error));
    } finally {
      await client.invalidateQueries({ queryKey: ['together'] });
      setBusy(false);
      lock.current = false;
    }
  }

  return (
    <Card>
      <AppText variant="bodyStrong">{item.title} · {item.name}</AppText>
      <AppText variant="secondary">{t('together.until', {
        date: formatDate(new Date(item.expires), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
      })}</AppText>
      {item.host ? (
        <>
          <AppText variant="secondary">{t('together.showTo', { name: item.name })}</AppText>
          {visible ? <AppText variant="title" selectable>{item.code}</AppText> : null}
          <Button title={visible ? t('together.hide') : t('together.show')} variant="secondary" onPress={() => setVisible(!visible)} />
        </>
      ) : (
        <>
          <AppText variant="body">{t('together.ask', { name: item.name })}</AppText>
          <AppText variant="secondary">{item.xp ? t('together.reward', { xp: item.xp, day: item.day }) : t('together.already')}</AppText>
          <TextField
            label={t('together.code')}
            value={code}
            onChangeText={(value) => setCode(value.toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, 6))}
            autoCorrect={false}
            autoCapitalize="characters"
            editable={!busy}
          />
          <Button title={t('together.accept')} disabled={code.length !== 6} loading={busy} onPress={() => answer(true)} />
          <Button title={t('together.decline')} variant="ghost" disabled={busy} onPress={() => answer(false)} />
        </>
      )}
    </Card>
  );
}
