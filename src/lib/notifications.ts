import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import i18n from '@/i18n';
import { getConfig } from '@/store/remote';

// Reminders are scheduled ON THE PHONE (local notifications). No server and
// no push token needed, and they work in Expo Go.
//   * every day at 10:00: "Your quest is waiting"
//   * at 19:00 on days without a completed quest: "Your streak is in danger"

// Default times; the team can change them in the admin area (config "reminders").
export const REMINDER_HOUR = 10;
export const EVENING_HOUR = 19;

type ReminderConfig = { morning?: string; evening?: string; evening_enabled?: boolean };

function parseTime(value: string | undefined, fallbackHour: number) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value ?? '');
  if (!match) return { hour: fallbackHour, minute: 0 };
  const hour = Math.min(23, Number(match[1]));
  const minute = Math.min(59, Number(match[2]));
  return { hour, minute };
}

function reminderTimes() {
  const cfg = getConfig<ReminderConfig>('reminders', {});
  return {
    morning: parseTime(cfg.morning, REMINDER_HOUR),
    evening: parseTime(cfg.evening, EVENING_HOUR),
    eveningEnabled: cfg.evening_enabled !== false,
  };
}
const EVENING_DAYS_AHEAD = 7;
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

// Call after app start and after every completed quest.
export async function scheduleReminders(options: {
  completedToday: boolean;
  currentStreak: number;
}) {
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return;

  await Notifications.cancelAllScheduledNotificationsAsync();
  const times = reminderTimes();

  await Notifications.scheduleNotificationAsync({
    content: {
      title: i18n.t('notifications.dailyTitle'),
      body: i18n.t('notifications.dailyBody'),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: times.morning.hour,
      minute: times.morning.minute,
      channelId: CHANNEL_ID,
    },
  });

  if (!times.eveningEnabled) return;

  // Evening reminders for the next days. Today only if not done yet.
  const now = new Date();
  for (let dayOffset = 0; dayOffset < EVENING_DAYS_AHEAD; dayOffset++) {
    if (dayOffset === 0 && options.completedToday) continue;
    const date = new Date(now);
    date.setDate(now.getDate() + dayOffset);
    date.setHours(times.evening.hour, times.evening.minute, 0, 0);
    if (date <= now) continue;

    // Only for today we know the streak; later days get the general text.
    const streak = dayOffset === 0 ? options.currentStreak : 0;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: i18n.t('notifications.eveningTitle'),
        body:
          streak > 0
            ? i18n.t('notifications.eveningBodyStreak', { count: streak })
            : i18n.t('notifications.eveningBody'),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: CHANNEL_ID,
      },
    });
  }
}
