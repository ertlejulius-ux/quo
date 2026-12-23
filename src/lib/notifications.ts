import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import i18n from '@/i18n';

// The one reminder a day is scheduled ON THE PHONE (local notification). No server and
// no push token needed, and it works in Expo Go. On top of it comes one before every event
// someone said they are going to. The app sends nothing else.

const DAYS = 14; // someone who has not opened the app for that long is left alone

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

export type EventReminder = { title: string; body: string; at: number };

// One notification for each of the next days, so that a finished day can be left out.
// `hour` null switches them off. Calls wait for each other, or days would double.
let last: Promise<unknown> = Promise.resolve();
export function planReminders(hour: number | null, skipToday: boolean, events: EventReminder[]): Promise<void> {
  const next = last.then(() => plan(hour, skipToday, events));
  last = next.catch(() => {});
  return next;
}

async function plan(hour: number | null, skipToday: boolean, events: EventReminder[]) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if ((hour === null && !events.length) || !(await Notifications.getPermissionsAsync()).granted) return;
  for (const event of events) {
    if (event.at <= Date.now()) continue;
    await Notifications.scheduleNotificationAsync({
      content: { title: event.title, body: event.body, data: { type: 'event', path: '/events' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(event.at), channelId: CHANNEL_ID },
    });
  }
  if (hour === null) return;
  for (let i = skipToday ? 1 : 0; i < DAYS; i++) {
    const date = new Date();
    date.setDate(date.getDate() + i);
    date.setHours(hour, 0, 0, 0);
    if (date.getTime() <= Date.now()) continue;
    await Notifications.scheduleNotificationAsync({
      content: { title: i18n.t('notifications.dailyTitle'), body: i18n.t('notifications.dailyBody') },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL_ID },
    });
  }
}
