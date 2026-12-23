// `today` is the day in Vienna, for example the date of the choices.
const DAY = 24 * 3600_000;
const weekday = (date: string) => new Date(date + 'T12:00Z').getUTCDay();

export function reviewDay(today: string): 'sunday' | 'monday' | null {
  const day = weekday(today);
  return day === 0 ? 'sunday' : day === 1 ? 'monday' : null;
}

export const lastWeek = (today: string) => new Date(Date.parse(today + 'T12:00Z') - 7 * DAY).toISOString().slice(0, 10);

// Which photos go on the card: up to six, spread over the week.
export function pickPhotos<T>(photos: T[], max = 6): T[] {
  if (photos.length <= max) return photos;
  return Array.from({ length: max }, (_, i) => photos[Math.round((i * (photos.length - 1)) / (max - 1))]);
}

// Rows of the card for one to six photos: how many stand side by side.
export const rowsFor = (count: number): number[] => [[], [1], [1, 1], [1, 2], [2, 2], [2, 1, 2], [2, 2, 2]][count] ?? [2, 2, 2];
