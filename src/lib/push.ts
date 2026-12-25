import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Href } from 'expo-router';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { unregisterPushToken } from '@/api/growth';
import type { AppNotification, NotificationType } from '@/api/types';

import { inAppHref, TODAY } from './nav';

// The app sends one local reminder a day and nothing else (src/lib/notifications.ts).
// Older versions signed the phone up for push messages. This signs it off again.

const TOKEN_KEY = 'quo-push-token';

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
    case 'referral_joined':
      return '/friends';
    case 'nudge':
    case 'quest_invite':
    case 'quest_yes':
      return '/';
    case 'event_invite':
    case 'event_yes':
      return '/events';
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
  const href = typeof target === 'string' ? inAppHref(target) : target;
  if (href === TODAY) router.navigate(href);
  else router.push(href);
}
