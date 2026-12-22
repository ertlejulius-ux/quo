import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import type { Href } from 'expo-router';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { registerPushToken, unregisterPushToken } from '@/api/growth';
import type { AppNotification, NotificationType } from '@/api/types';
import i18n from '@/i18n';
import { easProjectId, platform } from '@/lib/appInfo';
import { getFlag } from '@/store/remote';

// Push messages from the server (friend requests, flames, nudges, news ...).
// Sent by the Edge Function supabase/functions/push-dispatch.
// Needs a development or store build with an EAS project id; in Expo Go
// on Android push does not work, so we silently skip it there.

const TOKEN_KEY = 'quo-push-token';
const PUSH_CHANNEL_ID = 'social';

export async function registerForPush(): Promise<void> {
  if (!getFlag('push_notifications') || platform === 'web') return;
  const projectId = easProjectId();
  if (!projectId) return;
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return; // we ask in the settings / after the first quest
  try {
    if (platform === 'android') {
      // The server sends pushes on this channel (supabase/functions/push-dispatch).
      await Notifications.setNotificationChannelAsync(PUSH_CHANNEL_ID, {
        name: i18n.t('notifications.pushChannelName'),
        // eslint-disable-next-line import/namespace -- exported, the lint rule can't follow the re-export
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await registerPushToken(token, platform, i18n.language);
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Simulator, Expo Go or no network: try again on the next start.
  }
}

// Call before signing out, so the phone does not get messages of the old account.
export async function unregisterForPush(): Promise<void> {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (!token) return;
  await unregisterPushToken(token).catch(() => {});
  await AsyncStorage.removeItem(TOKEN_KEY);
}

// ---------- Where a notification leads ----------

type NotificationTarget = { type?: NotificationType | string; data?: Record<string, unknown> };

export function routeForNotification(n: NotificationTarget): Href | string | null {
  const data = n.data ?? {};
  const completionId = typeof data.completion_id === 'string' ? data.completion_id : null;
  switch (n.type) {
    case 'flame':
    case 'comment':
    case 'tagged':
      return completionId ? { pathname: '/completion/[id]', params: { id: completionId } } : '/friends';
    case 'friend_request':
    case 'friend_accepted':
    case 'duel_challenge':
    case 'duel_accepted':
    case 'referral_joined':
      return '/friends';
    case 'nudge':
    case 'challenge_reached':
      return '/';
    case 'achievement':
      return '/achievements';
    case 'referral_reward':
    case 'coop_bonus':
      return '/profile';
    case 'broadcast':
      return typeof data.url === 'string' && data.url ? data.url : '/notifications';
    default:
      return typeof data.path === 'string' ? data.path : '/notifications';
  }
}

export function openNotificationTarget(n: NotificationTarget | AppNotification) {
  const target = routeForNotification(n);
  if (!target) return;
  if (typeof target === 'string' && /^https?:\/\//.test(target)) {
    WebBrowser.openBrowserAsync(target).catch(() => {});
    return;
  }
  if (typeof target === 'string' && target.startsWith('tagesquest://')) {
    router.push(target.replace('tagesquest://', '/') as Href);
    return;
  }
  router.push(target as Href);
}
