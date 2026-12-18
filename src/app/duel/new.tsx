import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { challengeDuel } from '@/api/social';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ChoiceCard } from '@/components/ChoiceCard';
import { ModalHeader } from '@/components/ModalHeader';
import { LoadingView } from '@/components/StateViews';
import { useFriends } from '@/hooks/queries';
import { errorMessage } from '@/lib/errors';
import { layout, makeStyles, spacing } from '@/theme';

export default function NewDuelScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const friends = useFriends();
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const myFriends = (friends.data ?? []).filter((f) => f.status === 'friends');

  async function onSend() {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      await challengeDuel(selected);
      await queryClient.invalidateQueries({ queryKey: ['duels'] });
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <ModalHeader title={t('duel.newTitle')} />
        <AppText variant="secondary">{t('duel.newText')}</AppText>
        {friends.isPending ? (
          <LoadingView />
        ) : (
          myFriends.map((f) => (
            <ChoiceCard
              key={f.user_id}
              title={f.display_name}
              description={`@${f.username} · ${t('friends.friendMeta', { level: f.level, count: f.current_streak })}`}
              selected={selected === f.user_id}
              onPress={() => setSelected(f.user_id)}
            />
          ))
        )}
        {error ? (
          <AppText variant="bodyStrong" style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
      </ScrollView>
      <Button title={t('duel.send')} onPress={onSend} loading={busy} disabled={!selected} style={styles.button} />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: {
    paddingHorizontal: layout.screenPadding,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  error: { color: colors.warm },
  button: {
    marginHorizontal: layout.screenPadding,
    marginBottom: spacing.lg,
  },
}));
