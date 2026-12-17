import { useEffect } from 'react';

import type { Progress } from '@/api/types';
import { cancelAllReminders, scheduleReminders } from '@/lib/notifications';
import { useSettingsStore } from '@/store/settings';

// Keeps the scheduled reminders in line with today's progress.
export function useReminderSync(progress: Progress | undefined) {
  const enabled = useSettingsStore((s) => s.remindersEnabled);
  const completedToday = progress?.completed_today;
  const streak = progress?.current_streak;

  useEffect(() => {
    if (completedToday === undefined || streak === undefined) return;
    if (!enabled) {
      cancelAllReminders().catch(() => {});
      return;
    }
    scheduleReminders({ completedToday, currentStreak: streak }).catch(() => {});
  }, [enabled, completedToday, streak]);
}
