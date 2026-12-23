import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import i18n from '@/i18n';
import { getConfig } from '@/store/remote';

// The one reminder a day is scheduled ON THE PHONE (local notification). No server and
// no push token needed, and it works in Expo Go. The app sends nothing else.

// Default time; the team can change it in the admin area (config "reminders").
export const REMINDER_HOUR = 10;

function reminderTime() {
  const match = /^(\d{1,2}):(\d{2})$/.exec(getConfig<{ morning?: string }>('reminders', {}).morning ?? '');
  if (!match) return { hour: REMINDER_HOUR, minute: 0 };
  return { hour: Math.min(23, Number(match[1])), minute: Math.min(59, Number(match[2])) };
}

const CHANNEL_ID = 'reminders';

// Show reminders also while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: i18n.t('notifications.channelName'),
      // eslint-disable-next-line import/namespace -- exported, the lint rule can't follow the re-export
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

export async function cancelAllReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

export async function scheduleReminder() {
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.scheduleNotificationAsync({
    content: { title: i18n.t('notifications.dailyTitle'), body: i18n.t('notifications.dailyBody') },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, ...reminderTime(), channelId: CHANNEL_ID },
  });
}
