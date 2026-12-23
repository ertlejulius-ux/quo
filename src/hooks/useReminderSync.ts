import { useEffect } from 'react';

import { cancelAllReminders, scheduleReminder } from '@/lib/notifications';
import { useSettingsStore } from '@/store/settings';

// Keeps the one daily reminder in line with the setting.
export function useReminderSync() {
  const enabled = useSettingsStore((s) => s.remindersEnabled);
  useEffect(() => {
    (enabled ? scheduleReminder() : cancelAllReminders()).catch(() => {});
  }, [enabled]);
}
