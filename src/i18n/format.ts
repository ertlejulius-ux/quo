import i18n from './index';

// German here is Austrian German: "Jänner".
const locale = () => (i18n.language.startsWith('de') ? 'de-AT' : i18n.language);

// Formats dates and numbers in the user's language,
// e.g. de: "17. Dezember 2026", "1.250" / en: "December 17, 2026", "1,250".

export function formatDate(date: Date, options: Intl.DateTimeFormatOptions = { dateStyle: 'long' }) {
  return new Intl.DateTimeFormat(locale(), { timeZone: 'Europe/Vienna', ...options }).format(date);
}

export const formatTime = (iso: string) => formatDate(new Date(iso), { hour: '2-digit', minute: '2-digit' });

export function formatNumber(value: number, options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(locale(), options).format(value);
}

// "14:05" for today, "gestern 14:05" / "yesterday 2:05 PM", else "12. Dez." / "Dec 12".
export function formatPostTime(iso: string): string {
  const date = new Date(iso);
  const dayKey = (d: Date) => formatDate(d, { year: 'numeric', month: '2-digit', day: '2-digit' });
  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const time = formatDate(date, { hour: '2-digit', minute: '2-digit' });
  if (dayKey(date) === dayKey(now)) return time;
  if (dayKey(date) === dayKey(yesterday)) return `${i18n.t('common.yesterday')} ${time}`;
  return formatDate(date, { day: 'numeric', month: 'short' });
}
