import i18n from './index';

// Formats dates and numbers in the user's language,
// e.g. de: "17. Dezember 2026", "1.250" / en: "December 17, 2026", "1,250".

export function formatDate(date: Date, options: Intl.DateTimeFormatOptions = { dateStyle: 'long' }) {
  return new Intl.DateTimeFormat(i18n.language, { timeZone: 'Europe/Vienna', ...options }).format(date);
}

export function formatNumber(value: number, options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(i18n.language, options).format(value);
}
