import type { WeekDay } from '@/api/types';

export type WeekStatus = 'complete' | 'today' | 'missed' | 'frozen' | 'future' | 'before';

// Status of one day in the week line.
// Dates are Vienna calendar days as 'YYYY-MM-DD', so plain string comparison is correct.
// A future day is never missed. A day before the account existed is never missed either.
export function weekStatus(day: WeekDay, today: string): WeekStatus {
  if (day.done) return 'complete';
  if (day.date === today) return 'today';
  if (day.date > today) return 'future';
  if (day.frozen) return 'frozen';
  if (day.joined === false) return 'before';
  return 'missed';
}
