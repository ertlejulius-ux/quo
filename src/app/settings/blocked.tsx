import { useQueryClient } from '@tanstack/react-query';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { unblockUser } from '@/api/social';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { SubScreen } from '@/components/SubScreen';
import { useBlockedUsers } from '@/hooks/queries';
import { errorMessage } from '@/lib/errors';
import { spacing } from '@/theme';

export default function BlockedUsersScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const blocked = useBlockedUsers();

  async function onUnblock(userId: string) {
    try {
      await unblockUser(userId);
      queryClient.invalidateQueries({ queryKey: ['blocked'] });
    } catch (e) {
      Alert.alert(errorMessage(e));
    }
  }

  return (
    <SubScreen title={t('settings.blockedUsers')}>
      <AppText variant="secondary">{t('settings.blockedText')}</AppText>
      {blocked.isPending ? (
        <LoadingView />
      ) : blocked.isError ? (
        <ErrorView error={blocked.error} onRetry={() => blocked.refetch()} />
      ) : blocked.data.length === 0 ? (
        <AppText variant="body">{t('settings.blockedEmpty')}</AppText>
      ) : (
        blocked.data.map((u) => (
          <View key={u.user_id} style={styles.row}>
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{u.display_name}</AppText>
              <AppText variant="label">@{u.username}</AppText>
            </View>
            <Button title={t('block.unblock')} variant="secondary" onPress={() => onUnblock(u.user_id)} />
          </View>
        ))
      )}
    </SubScreen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  flex: { flex: 1 },
});
