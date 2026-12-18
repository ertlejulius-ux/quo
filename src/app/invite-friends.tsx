import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { redeemInvite } from '@/api/growth';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { InviteCard } from '@/components/InviteCard';
import { ModalHeader } from '@/components/ModalHeader';
import { TextField } from '@/components/TextField';
import { useInviteInfo } from '@/hooks/queries';
import { errorMessage } from '@/lib/errors';
import { layout, makeStyles, spacing } from '@/theme';

// Invite friends + enter a friend's code (only once, in the first days).
export default function InviteFriendsScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const invite = useInviteInfo();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  async function onRedeem() {
    setBusy(true);
    try {
      const result = await redeemInvite(code);
      setCode('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['invite'] }),
        queryClient.invalidateQueries({ queryKey: ['friends'] }),
      ]);
      Alert.alert(t('invite.redeemedTitle'), t('invite.redeemedText', { name: result.display_name, xp: result.reward_xp }));
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const i = invite.data;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ModalHeader title={t('invite.title')} />
        <InviteCard />
        {i ? (
          <Card>
            <AppText variant="heading" accessibilityRole="header">
              {t('invite.howTitle')}
            </AppText>
            <Step n={1} text={t('invite.how1')} />
            <Step n={2} text={t('invite.how2', { xp: i.invitee_xp })} />
            <Step
              n={3}
              text={
                i.inviter_freezes > 0
                  ? t('invite.how3Freezes', { xp: i.inviter_xp, count: i.inviter_freezes })
                  : t('invite.how3', { xp: i.inviter_xp })
              }
            />
          </Card>
        ) : null}
        {i?.can_redeem ? (
          <Card>
            <AppText variant="heading" accessibilityRole="header">
              {t('invite.redeemTitle')}
            </AppText>
            <TextField
              label={t('invite.redeemLabel')}
              hint={t('invite.redeemHint')}
              value={code}
              onChangeText={setCode}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={20}
            />
            <Button title={t('invite.redeemButton')} onPress={onRedeem} loading={busy} disabled={code.trim().length < 3} />
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Step({ n, text }: { n: number; text: string }) {
  const styles = useStyles();
  return (
    <View style={styles.step}>
      <View style={styles.stepDot}>
        <AppText variant="label" style={styles.stepNumber}>
          {n}
        </AppText>
      </View>
      <AppText variant="body" style={styles.flex}>
        {text}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: layout.screenPadding, gap: spacing.lg },
  step: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumber: { color: colors.bg },
  flex: { flex: 1 },
}));
