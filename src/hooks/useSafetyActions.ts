import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';

import { blockUser, removeFriend, report } from '@/api/social';
import type { ReportReason, ReportTarget } from '@/api/types';
import type { SheetOption } from '@/components/ActionSheet';
import { errorMessage } from '@/lib/errors';

const REASONS: ReportReason[] = ['inappropriate', 'harassment', 'privacy', 'spam', 'other'];

// Report / block / remove, used on the feed, comments and friends list.
// Returns the state for one <ActionSheet>.
export function useSafetyActions() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [sheet, setSheet] = useState<{ title?: string; options: SheetOption[] } | null>(null);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['feed'] });
    queryClient.invalidateQueries({ queryKey: ['friends'] });
    queryClient.invalidateQueries({ queryKey: ['duels'] });
    queryClient.invalidateQueries({ queryKey: ['comments'] });
    queryClient.invalidateQueries({ queryKey: ['blocked'] });
  };

  async function run(action: () => Promise<void>, successMessage: string) {
    try {
      await action();
      refresh();
      Alert.alert(successMessage);
    } catch (e) {
      Alert.alert(errorMessage(e));
    }
  }

  function openReport(target: ReportTarget, targetId: string) {
    setSheet({
      title: t('report.title'),
      options: REASONS.map((reason) => ({
        label: t(`report.reasons.${reason}`),
        onPress: () => run(() => report(target, targetId, reason), t('report.thanks')),
      })),
    });
  }

  function confirmBlock(userId: string, name: string) {
    Alert.alert(t('block.confirmTitle', { name }), t('block.confirmText', { name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('block.confirm'),
        style: 'destructive',
        onPress: () => run(() => blockUser(userId), t('block.done', { name })),
      },
    ]);
  }

  function confirmRemove(userId: string, name: string) {
    Alert.alert(t('friends.removeConfirm', { name }), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('friends.remove'),
        style: 'destructive',
        onPress: () => run(() => removeFriend(userId), t('friends.removed', { name })),
      },
    ]);
  }

  return {
    sheet,
    closeSheet: () => setSheet(null),
    openMenu: (title: string | undefined, options: SheetOption[]) => setSheet({ title, options }),
    openReport,
    confirmBlock,
    confirmRemove,
  };
}
