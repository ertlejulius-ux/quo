import snapshot from './campusCache.json';
import feeds from './campusFeeds.json';
import { publicEvents } from './publicEvents';
import { readProgramme, dayKey, plusDays } from './vienna';
import type { CityId } from './types';

export type Calendar = { city: CityId; name: string; url: string; kind: 'campus' | 'music' | 'culture' | 'market' | 'film' | 'personal'; format?: 'venue' | 'bremen' | 'schema' | 'tribe' | 'film' | 'ics' | 'market' | 'jazz' | 'club' | 'sass'; home: string };
const tribe = '/wp-json/tribe/events/v1/events';
export const calendars: Calendar[] = [
  ...(feeds as Calendar[]),
  {city:'vienna',kind:'film',name:'Filmcasino & Filmhaus',format:'film',home:'https://www.filmcasino.at/',url:'https://www.filmcasino.at/programm/?show=films&sday=1'},
  {city:'vienna',kind:'music',name:'Weberknecht',home:'https://weberknecht.at/',url:'https://weberknecht.at'+tribe},
  {city:'vienna',kind:'music',name:'Viper Room',format:'ics',home:'https://www.viper-room.at/',url:'https://www.viper-room.at/events.ics'},
  {city:'vienna',kind:'music',name:'Tunnel',format:'ics',home:'https://www.tunnel-vienna-live.at/',url:'https://www.tunnel-vienna-live.at/events.ics'},
  {city:'vienna',kind:'culture',name:'Metalab',format:'ics',home:'https://metalab.at/calendar/',url:'https://metalab.at/calendar/export/ical/'},
  {city:'graz',kind:'culture',name:'Graz Social',format:'ics',home:'https://events.graz.social/',url:'https://events.graz.social/feed/instance/ics'},
  {city:'vienna',kind:'music',name:'Porgy & Bess',format:'jazz',home:'https://www.porgy.at/',url:'https://www.porgy.at/events/upcoming'},
  {city:'vienna',kind:'music',name:'SASS',format:'sass',home:'https://www.sassvienna.com/',url:'https://www.sassvienna.com/'},
  {city:'vienna',kind:'music',name:'ohschonhell',format:'club',home:'https://ohschonhell.at/',url:'https://ohschonhell.at/'},
  {city:'vienna',kind:'market',name:'flohmarkt.at',format:'market',home:'https://www.flohmarkt.at/maerkte/wien',url:'https://www.flohmarkt.at/maerkte/wien'},

  { city: 'vienna', name: 'HTU Wien', kind: 'campus', home: 'https://events.htu.at/', url: 'https://events.htu.at/feed/instance/ics' },
  { city: 'graz', name: 'HTU Graz', kind: 'campus', home: 'https://htugraz.at/eventkalender', url: 'https://cloud.htugraz.at/remote.php/dav/public-calendars/grzwkGAa8JSkmH9H?export' },
  { city: 'vienna', name: 'FLEX', kind: 'music', home: 'https://flex.at/', url: 'https://flex.at' + tribe },
  { city: 'graz', name: 'graz.events', kind: 'culture', home: 'https://graz.events/', url: 'https://graz.events' + tribe },
  { city: 'graz', name: 'ppc', kind: 'music', home: 'https://popculture.at/', url: 'https://popculture.at' + tribe },
  { city: 'graz', name: 'Gancio', kind: 'culture', home: 'https://gancio.graz.events/', url: 'https://gancio.graz.events/api/events' },
  { city: 'vienna', name: 'ESN Uni Wien', kind: 'campus', home: 'https://tickets.esnuniwien.com/uw/', url: 'https://tickets.esnuniwien.com/uw/events/ical/' },
];

export type Listing = { personalId?: string; pending?: boolean; saved?: boolean; venue?: string; kind?: Calendar['kind']; title: string; time: number; end?: number; url: string; source: Calendar; dayOnly?: boolean };

// Without an end we count two hours, like the server does.
export const EVENT_HOURS = 2;
export const eventEnd = (e: { time: number; end?: number }) => e.end ?? e.time + EVENT_HOURS * 3600000;
// An end only counts when it can be true: after the start and within a day.
export const cleanEnd = (time: number, end: number) => (end > time && end - time <= 24 * 3600000 ? end : undefined);
const STARTED = 6 * 3600000; // events that are running right now stay in the list
const vienna = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Vienna', hourCycle: 'h23', hour: '2-digit' });
function start(raw: string) {
  const match = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)(Z?)$/.exec(raw);
  if (!match) return NaN;
  const [,y,m,d,h,min,sec,z] = match;
  const utc = Date.UTC(+y,+m-1,+d,+h,+min,+sec);
  if (z) return utc;
  for (const offset of [1,2]) {
    const time = utc - offset * 3600000;
    if (Number(vienna.format(time)) === +h) return time;
  }
  return NaN;
}

export function parseCalendar(source: Calendar, body: string, now = Date.now()) {
  if (source.format==='venue' || source.format==='bremen' || source.format==='schema' || source.format==='tribe') return publicEvents(source,body,now);
  const out: Listing[] = [];
  function add(title: string, time: number, url?: string, dayOnly = false, end = NaN) {
    if (!title || !Number.isFinite(time) || time < now || /abgesagt|verschoben|cancelled|postponed/i.test(title)) return;
    const clean = title.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&').replace(/\\([,;])/g, '$1').trim();
    out.push({ source, time, end: dayOnly ? undefined : cleanEnd(time, end), dayOnly, title: clean.replace(/&#x27;/g, "'"), url: url?.startsWith('https://'+new URL(source.home).host+'/') ? url : source.home });
  }
  if (source.format && source.format !== 'ics') {
    readProgramme(source,body,now,(name,raw,url,dayOnly)=>add(name,start(raw),url,dayOnly));
  } else if (source.kind === 'campus' || source.format === 'ics') {
    if (!body.includes('BEGIN:VCALENDAR')) throw Error('calendar');
    for (const block of body.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1)) {
      const fields = block.split('END:VEVENT')[0].split('BEGIN:VALARM')[0].split(/\r?\n/);
      const get = (key: string) => {
        const line = fields.find(f => f.startsWith(key + ':') || f.startsWith(key + ';')) ?? '';
        return line.slice(line.indexOf(':')+1);
      };
      if (get('STATUS') !== 'CANCELLED') add(get('SUMMARY'), start(get('DTSTART')), get('URL'), false, start(get('DTEND')));
    }
  } else {
    const data = JSON.parse(body);
    if (Array.isArray(data)) {
      for (const item of data) add(item.title, item.start_datetime * 1000, source.home + 'event/' + encodeURIComponent(item.slug), false, (item.end_datetime ?? NaN) * 1000);
    } else {
      for (const item of data.events) {
        if (item.venue?.city && !/^(graz|wien|vienna)$/i.test(item.venue.city.trim())) continue;
        add(item.title, Date.parse(item.utc_start_date.replace(' ', 'T') + 'Z'), item.url, false, Date.parse(String(item.utc_end_date).replace(' ', 'T') + 'Z'));
      }
    }
  }
  return out.sort((a,b) => a.time-b.time);
}

// The release snapshot covers the first week. On-device updates expire after 72 hours.
type Saved = { now:number; rows: Omit<Listing,'source'>[] };
const bundled = snapshot.cache as Record<string,Saved['rows']>;
export function cachedCalendar(source:Calendar, saved?:Saved, now=Date.now()):Listing[] {
  const local = saved && now-saved.now < 72*3600000;
  const rows = local ? saved.rows : (now - snapshot.now < 7*86400000 ? bundled[source.url] : []);
  return (rows ?? []).filter(e=>e.dayOnly ? dayKey(e.time)>=dayKey(now) : eventEnd(e)>now)
    .map(e=>({...e,source,saved:true}));
}

export async function fetchCalendar(source: Calendar, signal: AbortSignal) {
  const today = dayKey(Date.now());
  const urls = [source.url];
  if (source.format === 'market') {
    for (const offset of [15,30,45]) urls.push('https://www.flohmarkt.at/flohmaerkte/wien/'+offset);
  }
  if (source.format === 'club') {
    for (let i=1;i<=7;i++) urls.push(source.home+'day/'+plusDays(today,i));
  }
  const controller = new AbortController();
  const stop = () => controller.abort();
  if (signal.aborted) stop();
  signal.addEventListener('abort',stop);
  const timeout = setTimeout(stop, 14000);
  const pages = await Promise.allSettled(urls.map(async url => {
    const response = await fetch(url, { signal:controller.signal, credentials:'omit' });
    if (!response.ok) throw Error(source.name);
    return parseCalendar(source, await response.text(), Date.now() - STARTED);
  }));
  clearTimeout(timeout);
  signal.removeEventListener('abort',stop);
  if (signal.aborted) throw Error('cancelled');
  const storage = (await import('@react-native-async-storage/async-storage')).default;
  const key = 'calendar-v1:' + source.url;
  if (pages.every(p=>p.status==='rejected')) {
    const saved:Saved|undefined = await storage.getItem(key).then(s=>s ? JSON.parse(s) : undefined).catch(()=>undefined);
    const fallback = cachedCalendar(source,saved);
    if (fallback.length) return fallback;
    throw Error(source.name);
  }
  const events = pages.flatMap(p=>p.status==='fulfilled'?p.value:[]);
  const rows = events.slice(0,100).map(({source:_,...row})=>row);
  void storage.setItem(key,JSON.stringify({now:Date.now(),rows})).catch(()=>undefined);
  return events;
}
