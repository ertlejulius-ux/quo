// Small date helpers that don't depend on the phone's time zone.

// Builds "YYYY-MM-DD" from day/month/year input, or null if the date doesn't exist.
export function toIsoDate(day: string, month: string, year: string): string | null {
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (!Number.isInteger(d) || !Number.isInteger(m) || !Number.isInteger(y)) return null;
  if (y < 1900 || m < 1 || m > 12 || d < 1) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCDate() !== d || date.getUTCMonth() !== m - 1) return null; // e.g. 31.02.
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

// Age in full years on a given day (default: today). Only used for a quick
// hint in the app; the real check happens in the database.
export function ageOn(isoBirthdate: string, today = new Date()): number {
  const [y, m, d] = isoBirthdate.split('-').map(Number);
  let age = today.getFullYear() - y;
  const monthDiff = today.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < d)) age--;
  return age;
}
