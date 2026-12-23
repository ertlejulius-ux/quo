import { useEffect } from 'react';

import type { Choices } from '@/api/choices';
import { planReminders } from '@/lib/notifications';
import { useSettingsStore } from '@/store/settings';

// Keeps the reminders in line with the settings. Nobody is reminded on a day that is
// already done or off.
export function useReminderSync(day: Choices | undefined) {
  const enabled = useSettingsStore((s) => s.remindersEnabled);
  const hour = useSettingsStore((s) => s.reminderHour);
  const language = useSettingsStore((s) => s.language);
  const known = !!day;
  const todayOff = !!day && (day.done > 0 || day.free_day);
  useEffect(() => {
    if (known || !enabled) planReminders(enabled ? hour : null, todayOff).catch(() => {});
  }, [enabled, hour, language, known, todayOff, day?.date]);
}
