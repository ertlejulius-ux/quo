import { useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useChoices } from '@/hooks/choices';
import { type Picked, useAppPicker } from '@/hooks/useAppPicker';
import { useLock } from '@/hooks/useLock';
import { type AppCount, dropDraft, total } from '@/lib/lock/phone';
import { untilWords } from '@/lib/lock/words';
import { closeCompletely, endClosed, lockAgain, lockSupported, openUntilMidnight, saveChosenApps, turnLockOff, turnLockOn } from '@/store/lock';

import { Button } from './Button';
import { ClosedSheet } from './ClosedSheet';
import { LockSheet } from './LockSheet';
import { SettingsRow } from './SettingsRow';

type Props = { onWanted: (wanted: boolean) => void };

// The app lock under "your rules": on and off, which apps, and open for today.
export function LockSection(props: Props) {
  const { t } = useTranslation();
  return lockSupported ? <Lock {...props} /> : <SettingsRow label={t('lock.title')} description={t('lock.none')} />;
}

function Lock({ onWanted }: Props) {
  const { t } = useTranslation();
  const { on, status, left, count, until, complete } = useLock();
  const day = useChoices().data;
  const [mode, setMode] = useState<'open' | 'remove' | 'complete'>('open');
  const [sheet, setSheet] = useState(false);
  const [closing, setClosing] = useState(false);
  const [draft, setDraft] = useState<AppCount>();
  const { pick, picker, asking } = useAppPicker(onPicked);

  const attempt = (job: () => Promise<void>) => job().catch(() => Alert.alert(t('lock.failed')));

  function onPicked({ count: next, removed }: Picked) {
    if (on && removed && status !== 'lost') {
      setDraft(next);
      setMode('remove');
      setSheet(true);
    } else if (total(next) === 0) {
      dropDraft();
    } else {
      void attempt(async () => {
        await saveChosenApps();
        if (on && status !== 'lost') return;
        await turnLockOn();
        onWanted(true);
      });
    }
  }

  function off() {
    setSheet(false);
    void attempt(turnLockOff);
    onWanted(false);
  }

  function saveFewer() {
    setSheet(false);
    if (draft && total(draft) > 0) void attempt(saveChosenApps);
    else { dropDraft(); off(); }
  }

  const text = status === 'off' ? t('lock.off')
    : status === 'lost' ? t('lock.lost')
    : status === 'paused' ? t('lock.paused')
    : status === 'shut' && until ? t(complete ? 'lock.complete.on' : 'lock.hours.now', { time: untilWords(until) })
    : status === 'open' ? t('lock.left', { count: left })
    : day && day.done >= day.max ? t('lock.usedUp')
    : t(day?.rules.minutes === 0 ? 'lock.closedZero' : 'lock.closed');
  const chosen = [
    count.apps ? t('lock.count.apps', { count: count.apps }) : null,
    count.groups ? t('lock.count.groups', { count: count.groups }) : null,
    count.sites ? t('lock.count.sites', { count: count.sites }) : null,
  ].filter(Boolean).join(', ');

  return (
    <>
      <SettingsRow label={t('lock.title')} description={status === 'lost' ? undefined : text} value={on}
        onValueChange={(next) => {
          if (asking) return;
          if (next) void pick();
          else if (status === 'lost') off(); // iOS already opened everything
          else { setMode('open'); setSheet(true); }
        }} />
      {status === 'lost' ? <SettingsRow label={text} onPress={() => { if (!asking) void pick(); }} /> : null}
      {on && status !== 'lost' ? (
        <SettingsRow label={t('lock.choose')} description={chosen} onPress={() => { if (!asking) void pick(); }} />
      ) : null}
      {on && status !== 'lost' ? (
        <SettingsRow label={t('lock.complete.title')} description={t(complete ? 'lock.complete.stop' : 'lock.complete.row')}
          onPress={() => { if (complete) { setMode('complete'); setSheet(true); } else setClosing(true); }} />
      ) : null}
      {status === 'paused' ? <Button title={t('lock.again')} variant="secondary" onPress={() => void attempt(lockAgain)} /> : null}
      {picker}
      <ClosedSheet visible={closing} onClose={() => setClosing(false)}
        onConfirm={(end) => { setClosing(false); void attempt(() => closeCompletely(end)); }} />
      <LockSheet
        visible={sheet}
        mode={mode}
        onClose={() => { if (mode === 'remove') dropDraft(); setSheet(false); }}
        onToday={mode === 'open' && status !== 'paused' ? () => { setSheet(false); void attempt(openUntilMidnight); } : undefined}
        onOff={mode === 'open' ? off : undefined}
        onEnd={mode === 'complete' ? () => { setSheet(false); void attempt(endClosed); } : undefined}
        onRemove={mode === 'remove' ? saveFewer : undefined}
      />
    </>
  );
}
