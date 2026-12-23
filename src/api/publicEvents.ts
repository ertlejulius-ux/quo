import { type Calendar, cleanEnd, type Listing } from './calendars';
import { CALLED_OFF, cleanText, daysBetween } from './calendarText';
import { cities } from '../lib/cities';
import { dayKey } from './vienna';

const names:Record<string,string[]> = {
  'Frankfurt am Main':['Frankfurt'], 'Freiburg':['Freiburg im Breisgau'], Wien:['Vienna'],
  München:['Munich'], Köln:['Cologne'], Hannover:['Hanover'], Nürnberg:['Nuremberg'],
};
const fold = (s:string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss').toLowerCase().trim();
const hour = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Vienna',hour:'2-digit',hourCycle:'h23'});

function localTime(raw:string) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(raw)) return Date.parse(raw);
  for(const delta of [1,2]) {
    const ms = Date.parse(raw+'Z')-delta*3600000;
    if (Number.isFinite(ms) && hour.format(ms)===raw.slice(11,13)) return ms;
  }
  return NaN;
}
function category(title:string, fallback:Calendar['kind']) {
  if (/flohmarkt|trödel|vintage market|kleidertausch|marché aux puces|flea market/i.test(title)) return 'market';
  if (/kino|filmfest|cin[eé]ma|screening|filmabend|movie night|kurzfilm/i.test(title)) return 'film';
  if (/campus|student|studier|hochschul|semester|university|erasmus|\buni\b|étudiant/i.test(title)) return 'campus';
  if (/party|concert|konzert|rave|techno|\bdj\b|nightclub|\bdisco\b/i.test(title)) return 'music';
  return fallback;
}

type Entry = {name?:string;startDate?:string;endDate?:string;url?:string;eventStatus?:string;
  location?:{name?:string;address?:{addressLocality?:string};geo?:{latitude?:string;longitude?:string}}};

export function publicEvents(source: Calendar, body:string, now:number) {
  const town = cities.get(source.city)!;
  const aliases = [town.name,...names[town.name]??[]].map(fold);
  const out:Listing[] = [];
  let recognized = false;
  function accept(event:Entry) {
    if(typeof event.name!=='string' || typeof event.startDate!=='string') return;
    recognized=true;
    const title = cleanText(event.name);
    if (!title || /\bonline\b|\bwebinar\b|^belegt\b/i.test(title) || CALLED_OFF.test(title+' '+(event.eventStatus??''))) return;
    const place=event.location;
    const locality=place?.address?.addressLocality;
    if(locality && (typeof locality!=='string' || !aliases.includes(fold(locality)))) return;
    if(!locality && source.format==='schema' && source.kind!=='campus') return;
    const coords=place?.geo;
    if(coords?.latitude && coords.longitude &&
      Math.hypot((Number(coords.latitude)-town.latitude)*111,(Number(coords.longitude)-town.longitude)*73)>28) return;
    const dayOnly=event.startDate.length===10;
    const time=localTime(event.startDate);
    const until=typeof event.endDate==='string'?localTime(event.endDate):NaN;
    // A festival or an exhibition: one entry for each of its days.
    const long=Number.isFinite(until) && until-time>(dayOnly?0:24*3600000);
    if(!Number.isFinite(time) || (long ? until<now-24*3600000 : dayOnly ? event.startDate<dayKey(now) : time<now)) return;
    let url=source.home;
    try {
      const target=new URL(event.url ?? source.home,source.home);
      const host=target.hostname.replace(/^www\./,'');
      if(target.protocol==='https:' && (host===new URL(source.home).hostname.replace(/^www\./,'') ||
         (source.name==='Eventbrite' && /^eventbrite\.(com|de|ch|at|it|fr|co\.uk|es|nl|ie)$/.test(host)) ||
         (source.name==='stura-tuebingen.de' && host==='vs-tuebingen.de'))) url=target.href;
    } catch { /* use the source's home page */ }
    const rest={title,url,source,kind:category(title,source.kind),venue:typeof place?.name==='string'?cleanText(place.name).slice(0,120):undefined};
    if(long) {
      const last=dayKey(dayOnly ? until+12*3600000 : until-1);
      for(const day of daysBetween(dayKey(time),last,now)) out.push({...rest,time:Date.parse(day+'T11:00Z'),dayOnly:true,end:undefined});
      return;
    }
    out.push({...rest,time,dayOnly,end:dayOnly || typeof event.endDate!=='string' || event.endDate.length===10 ? undefined : cleanEnd(time,until)});
  }
  if(source.format==='tribe'){
    const page=JSON.parse(body);
    if(!Array.isArray(page.events)) throw Error('events');
    for(const ev of page.events) if(ev && ev.status!=='cancelled' && typeof ev.utc_start_date==='string') accept({
      name:ev.title,url:ev.url,
      startDate:ev.all_day && typeof ev.start_date==='string'?ev.start_date.slice(0,10):ev.utc_start_date.replace(' ','T')+'Z',
      endDate:ev.all_day && typeof ev.end_date==='string'?(ev.end_date.slice(0,10)>ev.start_date?.slice(0,10)?ev.end_date.slice(0,10):undefined)
        :typeof ev.utc_end_date==='string'?ev.utc_end_date.replace(' ','T')+'Z':undefined,
      location:{name:ev.venue?.venue,address:{addressLocality:ev.venue?.city}},
    });
    return out;
  }
  if(source.format==='bremen') {
    // The university lists upcoming events in order, without the year.
    const today = dayKey(now);
    const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
    for(const block of body.split('class="vevent"').slice(1)) {
      const match = block.match(/title="(\d{1,2})\. (\w+)"/);
      const time = block.match(/class="event-time">\s*(\d{1,2}):(\d\d)/);
      if(!match || !time || !months.includes(match[2])) continue;
      const month=months.indexOf(match[2])+1;
      const year=+today.slice(0,4)+Number(month<=3 && +today.slice(5,7)>9);
      const date=year+'-'+String(month).padStart(2,'0')+'-'+match[1].padStart(2,'0');
      accept({name:block.match(/class="event-title summary description">\s*([^<]+)/)?.[1],
        startDate:date+'T'+time[1].padStart(2,'0')+':'+time[2],
        location:{name:block.match(/class="location">([^<]+)/)?.[1]},url:block.match(/class="more-link url" href="([^"]+)"/)?.[1]});
    }
  }
  if(source.format==='venue') {
    for(const block of body.split(/itemtype=["']https?:\/\/schema\.org\/(?:Music)?Event["']/).slice(1)) {
      const date=block.match(/itemprop=["']startDate["']\s+(?:datetime|content)=["']([^"']+)["']/)?.[1];
      const time=block.match(/Beginn:\s*(\d\d:\d\d)/)?.[1];
      accept({name:block.match(/itemprop=["']name["']\s*>\s*(?:<span>)?([^<]+)/)?.[1],
        startDate:date && time ? date.slice(0,10)+'T'+time : date,url:block.match(/href=["']([^"']+)["']/)?.[1]});
    }
  }
  for(const block of body.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)){
    try {
      const raw=JSON.parse(block[1]);
      const list=Array.isArray(raw)?raw:raw.itemListElement ?? raw['@graph'] ?? [raw];
      for(const row of list) try { accept(row.item ?? row); } catch { /* one broken entry */ }
    } catch { /* unrelated structured data */ }
  }
  if(source.kind==='campus'){
    for(const block of body.split(/itemtype="https?:\/\/schema.org\/Event"/).slice(1)){
      const raw=block.match(/itemprop="startDate"(?: content="|>\s*)([0-9T.:+Z-]+)/)?.[1];
      const title=block.match(/itemprop="(?:name|headline)"[^>]*>\s*([^<]+)/)?.[1];
      accept({name:title,startDate:raw,url:block.match(/href=["']([^"']+)["']/)?.[1]});
    }
  }
  if(!recognized) throw Error(source.name);
  return out;
}
