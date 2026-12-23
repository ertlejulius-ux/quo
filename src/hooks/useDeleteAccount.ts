import { useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';

import { deleteMyAccount } from '@/api/profile';
import { getAppleCode, signOut, usesApple } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { forgetDay } from '@/lib/lastDay';
import { cancelAllReminders } from '@/lib/notifications';
import { forgetVisitsOf } from '@/store/outbox';
import { useUserId } from '@/store/session';
import { usePlansStore } from '@/store/plans';
import { useSettingsStore } from '@/store/settings';

// Deletes the account on the server and everything this phone knew about it.
export function useDeleteAccount() {
  const { t } = useTranslation();
  const userId = useUserId();
  const [deleting, setDeleting] = useState(false);

  async function run() {
    setDeleting(true);
    try {
      const apple = await getAppleCode();
      if (apple === 'cancelled') return;
      await deleteMyAccount(apple);
      if (userId) {
        await forgetVisitsOf(userId);
        useSettingsStore.getState().forgetUser(userId);
        usePlansStore.getState().forgetUser(userId);
      }
      await forgetDay();
      await cancelAllReminders().catch(() => {});
      await signOut();
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setDeleting(false);
    }
  }

  const ask = async () => {
    const text = [t('settings.deleteText'), (await usesApple()) ? t('settings.deleteApple') : null].filter(Boolean).join(' ');
    Alert.alert(t('settings.deleteTitle'), text, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('settings.deleteConfirm'), style: 'destructive', onPress: () => void run() },
    ]);
  };
  return { ask, deleting };
}
