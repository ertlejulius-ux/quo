import * as Calendar from 'expo-calendar/legacy';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

// What we hand to a calendar: a planned event with a start time.
export type PlanEvent = { key: string; title: string; time: number; dayOnly?: boolean; place?: string; url?: string };

const HOUR = 3600_000;

// Writes the events into a calendar on the phone (the one synced with Google, iCloud, Outlook).
// Returns how many were added; throws 'DENIED' or 'NO_CALENDAR'.
export async function addToPhoneCalendar(events: PlanEvent[]): Promise<number> {
  const { status } = await Calendar.requestCalendarPermissionsAsync();
  if (status !== 'granted') throw new Error('DENIED');
  let calendarId: string | undefined;
  if (Platform.OS === 'ios') {
    calendarId = (await Calendar.getDefaultCalendarAsync().catch(() => null))?.id;
  }
  if (!calendarId) {
    const all = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
    calendarId = (all.find((c) => c.allowsModifications && c.isPrimary) ?? all.find((c) => c.allowsModifications))?.id;
  }
  if (!calendarId) throw new Error('NO_CALENDAR');
  let added = 0;
  for (const e of events) {
    const start = new Date(e.time);
    await Calendar.createEventAsync(calendarId, {
      title: e.title,
      startDate: start,
      endDate: new Date(e.time + (e.dayOnly ? 24 : 2) * HOUR),
      allDay: !!e.dayOnly,
      location: e.place,
      notes: e.url,
      url: e.url,
      timeZone: 'Europe/Vienna',
    });
    added++;
  }
  return added;
}

const stamp = (time: number) => new Date(time).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const day = (time: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(time).replace(/-/g, '');
// Commas, semicolons and line breaks must be escaped in calendar files.
const text = (value: string) => value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// A standard .ics file that Google Calendar, Outlook and Apple Calendar can import.
export function toIcs(events: PlanEvent[]): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//events//planner//DE', 'CALSCALE:GREGORIAN'];
  for (const e of events) {
    lines.push('BEGIN:VEVENT', `UID:${text(e.key).slice(0, 120)}@planner`, `DTSTAMP:${stamp(Date.now())}`);
    if (e.dayOnly) {
      lines.push(`DTSTART;VALUE=DATE:${day(e.time)}`, `DTEND;VALUE=DATE:${day(e.time + 24 * HOUR)}`);
    } else {
      lines.push(`DTSTART:${stamp(e.time)}`, `DTEND:${stamp(e.time + 2 * HOUR)}`);
    }
    lines.push(`SUMMARY:${text(e.title)}`);
    if (e.place) lines.push(`LOCATION:${text(e.place)}`);
    if (e.url) lines.push(`URL:${e.url}`, `DESCRIPTION:${text(e.url)}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export async function shareIcs(events: PlanEvent[], name = 'woche.ics') {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(toIcs(events));
  await Sharing.shareAsync(file.uri, { mimeType: 'text/calendar', UTI: 'com.apple.ical.ics', dialogTitle: name });
}
