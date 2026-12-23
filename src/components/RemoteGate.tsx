import * as Linking from 'expo-linking';
import { useEffect, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useTranslation } from 'react-i18next';

import { links } from '@/config/links';
import { signOut } from '@/lib/auth';
import { refreshRemote, useRemoteStore } from '@/store/remote';
import { useSessionStore } from '@/store/session';

import { Button } from './Button';
import { GateScreen } from './GateScreen';
import { LockEscape } from './LockEscape';

// Loads the remote settings and blocks the app when the team says so:
//   * this app version is too old -> update from the store
//   * maintenance mode is on
//   * this account is banned
export function RemoteGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const bootstrap = useRemoteStore((s) => s.bootstrap);
  const userId = useSessionStore((s) => s.session?.user.id ?? null);

  // At start, after login/logout and whenever the app comes back.
  useEffect(() => {
    refreshRemote(true);
  }, [userId]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshRemote();
    });
    return () => sub.remove();
  }, []);

  if (bootstrap?.force_update) {
    return (
      <GateScreen title={t('gate.updateTitle')} text={t('gate.updateText')}>
        {bootstrap.store_url ? (
          <Button title={t('gate.updateButton')} variant="light" onPress={() => Linking.openURL(bootstrap.store_url!)} />
        ) : null}
        <LockEscape onDark />
      </GateScreen>
    );
  }

  if (bootstrap?.maintenance?.enabled) {
    return (
      <GateScreen title={t('gate.maintenanceTitle')} text={bootstrap.maintenance.message ?? t('gate.maintenanceText')}>
        <Button title={t('common.retry')} variant="light" onPress={() => refreshRemote(true)} />
        <LockEscape onDark />
      </GateScreen>
    );
  }

  if (userId && bootstrap?.banned) {
    return (
      <GateScreen title={t('gate.bannedTitle')} text={t('gate.bannedText')}>
        <Button title={t('gate.writeUs')} variant="light" onPress={() => void Linking.openURL(links.support)} />
        <Button title={t('settings.signOut')} variant="ghostLight" onPress={signOut} />
      </GateScreen>
    );
  }

  return <>{children}</>;
}
