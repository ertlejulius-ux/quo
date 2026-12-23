import { useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';

import { type AppCount, askPermission, DRAFT, readDraft, screenTime, startDraft } from '@/lib/lock/phone';

export type Picked = { count: AppCount; removed: boolean };

// Apple's own list for choosing apps. `picker` has to be rendered somewhere on the page.
export function useAppPicker(onPicked: (picked: Picked) => void) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);

  async function pick() {
    setAsking(true);
    const allowed = await askPermission();
    setAsking(false);
    if (allowed) {
      startDraft();
      setOpen(true);
      return;
    }
    Alert.alert(t('lock.denied'), t('lock.deniedText'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('lock.tryAgain'), onPress: () => { void pick(); } },
    ]);
  }

  async function onDone() {
    const picked = await readDraft();
    setOpen(false);
    onPicked(picked);
  }

  const List = open ? screenTime().DeviceActivitySelectionSheetViewPersisted : null;
  const picker = List ? (
    <List familyActivitySelectionId={DRAFT} includeEntireCategory={false} onDismissRequest={onDone}
      style={{ position: 'absolute', width: 1, height: 1 }} />
  ) : null;
  return { pick, picker, asking: asking || open };
}
