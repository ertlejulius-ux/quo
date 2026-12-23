import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, ScrollView } from 'react-native';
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
      const sent = result.status === 'request_sent';
      Alert.alert(t(sent ? 'invite.requestTitle' : 'invite.redeemedTitle'),
        t(sent ? 'invite.requestText' : 'invite.redeemedText', { name: result.display_name }));
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const i = invite.data;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <ModalHeader title={t('invite.title')} />
        <InviteCard />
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

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: layout.screenPadding, gap: spacing.lg },
}));
