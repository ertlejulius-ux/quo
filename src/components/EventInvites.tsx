import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Listing } from '@/api/calendars';
import { answerEventInvite, type EventInvite } from '@/api/together';
import type { usePlans } from '@/hooks/usePlans';
import { errorMessage } from '@/lib/errors';
import { feedback } from '@/lib/haptics';
import { requestNotificationPermission } from '@/lib/notifications';
import { makeStyles, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { EventRow, useDayName } from './EventRow';

type Props = { invites: EventInvite[]; now: number; plans: ReturnType<typeof usePlans>; onOpen: (event: Listing) => void; onAnswered: () => Promise<unknown> };

// Invitations that still wait for an answer.
export function EventInvites({ invites, now, plans, onOpen, onAnswered }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const dayName = useDayName(now);
  const [busy, setBusy] = useState<string | null>(null);
  const open = invites.filter((i) => !i.mine && i.coming === null);
  if (!open.length) return null;

  async function answer(invite: EventInvite, coming: boolean) {
    setBusy(invite.id);
    try {
      // A yes also puts it under "you're going", with its reminder.
      if (coming) await requestNotificationPermission().catch(() => false);
      await answerEventInvite(invite.id, coming);
      if (coming) plans.join(invite.event);
      feedback('tick');
      await onAnswered();
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={styles.wrap}>
      <AppText variant="heading" accessibilityRole="header">{t('events.invitedTitle')}</AppText>
      {open.map((i) => (
        <View key={i.id} style={styles.card}>
          <AppText variant="label">{t('events.invitedBy', { name: i.display_name })}</AppText>
          <EventRow event={i.event} friends={[]} day={dayName(i.event)} onPress={() => onOpen(i.event)} />
          <View style={styles.answers}>
            <Button title={t('events.coming')} style={styles.answer} loading={busy === i.id} onPress={() => answer(i, true)} />
            <Button title={t('events.notComing')} variant="secondary" style={styles.answer} disabled={busy === i.id} onPress={() => answer(i, false)} />
          </View>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { gap: spacing.sm },
  card: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  answers: { flexDirection: 'row', gap: spacing.sm },
  answer: { flex: 1, minHeight: 44 },
}));
