import i18n from '@/i18n';
import { formatDate } from '@/i18n/format';

const DAY = 24 * 3600_000;
const zone = { timeZone: undefined }; // the phone's own clock, like the lock

// "16:00 Uhr", "morgen", "morgen um 8:00 Uhr", "Samstag", "14. Jänner": for sentences with "bis".
export function untilWords(until: number, now = Date.now()) {
  const date = new Date(until);
  const start = new Date(now).setHours(0, 0, 0, 0);
  const days = Math.round((new Date(until).setHours(0, 0, 0, 0) - start) / DAY);
  const time = i18n.t('lock.clock', { time: formatDate(date, { hour: 'numeric', minute: '2-digit', ...zone }) });
  if (days === 0) return time;
  const day = days === 1 ? i18n.t('lock.tomorrow')
    : days < 7 ? formatDate(date, { weekday: 'long', ...zone }) : formatDate(date, { day: 'numeric', month: 'long', ...zone });
  return date.getHours() === 0 && date.getMinutes() === 0 ? day : i18n.t('lock.dayAt', { day, time });
}

export const dayWords = (time: number) => formatDate(new Date(time), { weekday: 'long', day: 'numeric', month: 'long', ...zone });
