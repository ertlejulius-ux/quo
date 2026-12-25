import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { useTranslation } from 'react-i18next';

import { redeemInvite } from '@/api/growth';
import { useGroups } from '@/hooks/choices';
import { useLockSync } from '@/hooks/useLock';
import { ownLock } from '@/store/lock';
import { useUserId } from '@/store/session';
import { errorMessage, getErrorCode } from '@/lib/errors';
import { openNotificationTarget, unregisterForPush } from '@/lib/push';
import { useInviteStore } from '@/store/invite';
import { cleanLoosePhotos, sendWaiting } from '@/store/outbox';
import { useFlag } from '@/store/remote';

// Background jobs that run while the main app is open (logged in + onboarded):
// reloading after a break, opening tapped notifications, redeeming invite links.
export function AppEffects() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const invitesEnabled = useFlag('invites');
  const pendingCode = useInviteStore((s) => s.pendingCode);
  const setPendingCode = useInviteStore((s) => s.setPendingCode);
  const lastResponse = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useLockSync();
  useGroups(); // kept on the phone, for quests without internet
  const userId = useUserId();
  useEffect(() => { if (userId) void ownLock(userId).catch(() => {}); }, [userId]);
  const [returns, setReturns] = useState(0); // back from the background: try again
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') setReturns((n) => n + 1); });
    return () => sub.remove();
  }, []);

  // Back from the background (maybe after midnight): reload today's quests and progress,
  // so the choice and the week are never a day old.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      queryClient.invalidateQueries({ queryKey: ['choices'] });
      queryClient.invalidateQueries({ queryKey: ['progress'] });
      queryClient.invalidateQueries({ queryKey: ['eventInvites'] });
    });
    return () => sub.remove();
  }, [queryClient]);

  // Photos that could not be sent yet.
  useEffect(() => {
    void sendWaiting(true).then(cleanLoosePhotos).catch(() => {});
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') void sendWaiting(true); });
    return () => sub.remove();
  }, []);

  // Phones that were signed up by an older version.
  useEffect(() => { unregisterForPush().catch(() => {}); }, []);

  // A push arrived while the app is open: refresh the bell and the feed.
  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener(() => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['progress'] });
    });
    return () => sub.remove();
  }, [queryClient]);

  // The user tapped a push message: open the right screen.
  useEffect(() => {
    if (!lastResponse) return;
    const id = lastResponse.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    const data = lastResponse.notification.request.content.data as Record<string, unknown> | undefined;
    if (!data || typeof data.type !== 'string') return; // e.g. a local reminder: stay on Today
    openNotificationTarget({ type: data.type, data });
  }, [lastResponse]);

  // Opened through an invite link: become friends with the inviter.
  useEffect(() => {
    if (!pendingCode || !invitesEnabled) return;
    let cancelled = false;
    redeemInvite(pendingCode)
      .then((result) => {
        if (cancelled) return;
        queryClient.invalidateQueries({ queryKey: ['friends'] });
        queryClient.invalidateQueries({ queryKey: ['invite'] });
        const sent = result.status === 'request_sent';
        Alert.alert(t(sent ? 'invite.requestTitle' : 'invite.redeemedTitle'),
          t(sent ? 'invite.requestText' : 'invite.redeemedText', { name: result.display_name }));
        setPendingCode(null);
      })
      .catch((e) => {
        if (cancelled) return;
        const code = getErrorCode(e);
        // No internet or a server hiccup: keep the code and try again later.
        if (code === null || code === 'NETWORK') return;
        Alert.alert(errorMessage(e));
        setPendingCode(null);
      });
    return () => {
      cancelled = true;
    };
  }, [pendingCode, invitesEnabled, queryClient, setPendingCode, t, returns]);

  return null;
}
