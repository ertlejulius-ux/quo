import { useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useLock } from '@/hooks/useLock';
import { openUntilMidnight } from '@/store/lock';

import { Button } from './Button';
import { LockSheet } from './LockSheet';

// When the app itself cannot be used (no server, update needed), nobody can earn time.
// The way to open the locked apps must still be there.
export function LockEscape({ onDark = false }: { onDark?: boolean }) {
  const { t } = useTranslation();
  const { status } = useLock();
  const [open, setOpen] = useState(false);
  if (status !== 'closed' && status !== 'shut') return null;
  return (
    <>
      <Button title={t('lock.escape')} variant={onDark ? 'ghostLight' : 'ghost'} onPress={() => setOpen(true)} />
      <LockSheet visible={open} mode="open" onClose={() => setOpen(false)}
        onToday={() => { setOpen(false); openUntilMidnight().catch(() => Alert.alert(t('lock.failed'))); }} />
    </>
  );
}
