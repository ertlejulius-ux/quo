import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Choices, QuestInvite } from '@/api/choices';
import { answerQuestInvite } from '@/api/together';
import { useLanguage } from '@/hooks/queries';
import { errorMessage } from '@/lib/errors';
import { feedback } from '@/lib/haptics';
import { makeStyles, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

// A friend asks to do a quest together.
export function QuestInvites({ invites, onAnswered }: { invites: QuestInvite[]; onAnswered: (next: Choices) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const lang = useLanguage();
  const [busy, setBusy] = useState<string | null>(null);

  async function answer(id: string, coming: boolean) {
    setBusy(id);
    try {
      onAnswered(await answerQuestInvite(id, coming, lang));
      feedback('tick');
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  // One at a time, the page stays calm.
  const invite = invites[0];
  if (!invite) return null;
  return (
    <View style={styles.box}>
      <AppText variant="bodyStrong">{t('pair.asks', { name: invite.name, title: invite.title })}</AppText>
      <View style={styles.answers}>
        <Button title={t('pair.yes')} style={styles.answer} loading={busy === invite.id} onPress={() => answer(invite.id, true)} />
        <Button title={t('pair.no')} variant="secondary" style={styles.answer} disabled={busy === invite.id} onPress={() => answer(invite.id, false)} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  box: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  answers: { flexDirection: 'row', gap: spacing.sm },
  answer: { flex: 1, minHeight: 44 },
}));
