import { useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Times } from '@/lib/lock/block';
import { setTimes, useLockStore } from '@/store/lock';
import { useUserId } from '@/store/session';
import { useSettingsStore } from '@/store/settings';

import { Button } from './Button';
import { StepPage } from './StepPage';
import { nightTimes, TimesPicker } from './TimesPicker';

// Asks for fixed hours once: while setting up, or later for people who had the app before.
export function HoursStep({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const userId = useUserId();
  const setAsked = useSettingsStore((s) => s.setAsked);
  const [times, set] = useState<Times>(() => useLockStore.getState().block.times ?? nightTimes);
  function finish(next?: Times) {
    if (userId) setAsked(userId, { hours: true });
    if (next) setTimes(next).catch(() => Alert.alert(t('lock.failed')));
    onDone();
  }
  return (
    <StepPage title={t('lock.hours.askTitle')} text={t('lock.hours.askText')} footer={
      <>
        <Button title={t('common.save')} onPress={() => finish(times)} />
        <Button title={t('lock.hours.none')} variant="secondary" onPress={() => finish()} />
      </>
    }>
      <TimesPicker value={times} onChange={set} />
    </StepPage>
  );
}
