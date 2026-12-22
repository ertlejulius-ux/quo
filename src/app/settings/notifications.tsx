import { useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';

import { saveNotificationPrefs } from '@/api/growth';
import type { NotificationCategory, NotificationPrefs } from '@/api/types';
import { Card } from '@/components/Card';
import { SettingsRow } from '@/components/SettingsRow';
import { SubScreen } from '@/components/SubScreen';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { useNotificationPrefs } from '@/hooks/queries';
import { errorMessage } from '@/lib/errors';
import { requestNotificationPermission } from '@/lib/notifications';
import { registerForPush } from '@/lib/push';
import { queryKeys } from '@/lib/queryClient';
import { useFlag } from '@/store/remote';

const CATEGORIES: NotificationCategory[] = ['social', 'friends', 'duels', 'nudges', 'news'];

// Which push messages someone wants. The in-app bell always shows everything.
export default function NotificationSettingsScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const prefs = useNotificationPrefs();
  const duelsEnabled = useFlag('duels');

  async function onToggle(category: NotificationCategory, value: boolean) {
    const previous = prefs.data;
    queryClient.setQueryData<NotificationPrefs>(queryKeys.notificationPrefs, (old) =>
      old ? { ...old, [category]: value } : old,
    );
    try {
      if (value) {
        const granted = await requestNotificationPermission();
        if (granted) registerForPush();
      }
      const saved = await saveNotificationPrefs({ [category]: value });
      queryClient.setQueryData(queryKeys.notificationPrefs, saved);
    } catch (e) {
      queryClient.setQueryData(queryKeys.notificationPrefs, previous);
      Alert.alert(errorMessage(e));
    }
  }

  return (
    <SubScreen title={t('settings.pushCategories')}>
      {prefs.isPending ? (
        <LoadingView />
      ) : prefs.isError ? (
        <ErrorView error={prefs.error} onRetry={() => prefs.refetch()} />
      ) : (
        <Card>
          {CATEGORIES.filter((c) => c !== 'duels' || duelsEnabled).map((c) => (
            <SettingsRow
              key={c}
              label={t(`settings.push.${c}`)}
              description={t(`settings.push.${c}Text`)}
              value={prefs.data[c] !== false}
              onValueChange={(v) => onToggle(c, v)}
            />
          ))}
        </Card>
      )}
    </SubScreen>
  );
}
