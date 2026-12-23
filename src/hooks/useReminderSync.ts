import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import type { Choices } from '@/api/choices';
import { useMyPlans } from '@/hooks/usePlans';
import { formatDate } from '@/i18n/format';
import { placeOf, remindAt } from '@/lib/events';
import { planReminders } from '@/lib/notifications';
import { useSettingsStore } from '@/store/settings';

// Keeps the reminders in line with the settings and with the events someone goes to. Nobody
// gets the daily one on a day that is already done or off.
export function useReminderSync(day: Choices | undefined) {
  const { t } = useTranslation();
  const enabled = useSettingsStore((s) => s.remindersEnabled);
  const hour = useSettingsStore((s) => s.reminderHour);
  const language = useSettingsStore((s) => s.language);
  const plans = useMyPlans();
  const known = !!day;
  const todayOff = !!day && (day.done > 0 || day.free_day);
  useEffect(() => {
    if (!known && enabled) return;
    const events = plans.map(({ event }) => ({
      title: event.title,
      body: [
        event.dayOnly ? t('events.reminderToday') : t('events.reminderAt', { time: formatDate(new Date(event.time), { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Vienna' }) }),
        placeOf(event),
      ].filter(Boolean).join(' · '),
      at: remindAt(event),
    }));
    planReminders(enabled ? hour : null, todayOff, events).catch(() => {});
  }, [enabled, hour, language, known, todayOff, day?.date, plans, t]);
}
