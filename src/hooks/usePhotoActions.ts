import { useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';

import { archivePhoto, deletePhoto } from '@/api/photos';
import type { SheetOption } from '@/components/ActionSheet';
import { errorMessage } from '@/lib/errors';
import { feedback } from '@/lib/haptics';

// Everything that shows own photos.
const SHOWN_IN = ['feed', 'photoMap', 'myPhotos', 'archive', 'completion', 'weekReview', 'profile', 'friendsMap'];

// The menu for an own photo: put it away, bring it back or delete it. `then` runs once it is done.
export function usePhotoActions(then?: () => void) {
  const { t } = useTranslation();
  const client = useQueryClient();

  async function run(action: () => Promise<void>) {
    try {
      await action();
      feedback('tick');
      then?.();
      await Promise.all(SHOWN_IN.map((key) => client.invalidateQueries({ queryKey: [key] })));
    } catch (e) {
      Alert.alert(errorMessage(e));
    }
  }

  return (photo: { id: string; archived?: boolean }): SheetOption[] => [
    photo.archived
      ? { label: t('archive.restore'), onPress: () => run(() => archivePhoto(photo.id, false)) }
      : {
          label: t('archive.put'),
          onPress: () => Alert.alert(t('archive.ask'), t('archive.askText'), [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('archive.put'), onPress: () => run(() => archivePhoto(photo.id, true)) },
          ]),
        },
    {
      label: t('archive.delete'),
      destructive: true,
      onPress: () => Alert.alert(t('archive.deleteAsk'), t('archive.deleteText'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('archive.deleteYes'), style: 'destructive', onPress: () => run(() => deletePhoto(photo.id)) },
      ]),
    },
  ];
}
