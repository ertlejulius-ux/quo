import type { Calendar } from './calendars';

const dateKey = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Vienna',year:'numeric',month:'2-digit',day:'2-digit' });
export function dayKey(time: number) { return dateKey.format(time); }
export function plusDays(day: string, count: number) {
  return new Date(Date.parse(day+'T12:00Z')+count*86400000).toISOString().slice(0,10);
}
export function inWindow(day: string, today: string, filter: number) {
  if (!filter) return true;
  if (filter<3) return day === plusDays(today,filter-1);
  const weekday = new Date(today+'T12:00Z').getUTCDay() || 7;
  return day >= plusDays(today, Math.max(0,5-weekday)) && day <= plusDays(today,7-weekday);
}
const months=['jan','feb','mär','apr','mai','jun','jul','aug','sep','okt','nov','dez'];
function stamp(date:string, time:string, now:number) {
  const match=/(\d{1,2})\.\s*(\p{L}+)[.]?\s*(\d{4})?/u.exec(date);
  if (!match) return '';
  const month=months.indexOf(match[2].slice(0,3).toLowerCase().replace('jän','jan').replace('mar','mär'))+1;
  if (!month) return '';
  const today=dayKey(now);
  const year=match[3] || String(+today.slice(0,4)+(month<3 && +today.slice(5,7)>10 ? 1 : 0));
  return year+String(month).padStart(2,'0')+match[1].padStart(2,'0')+'T'+time.replace(':','').padStart(4,'0')+'00';
}

// Keep source attribution and links. Calendar pages may change independently.
export function readProgramme(source:Calendar,body:string,now:number,add:(title:string,stamp:string,link:string,dayOnly?:boolean)=>void) {
  if (source.format==='film') {
    for (const article of body.split('<div class="article-wrapper daynr').slice(1)) {
      const film = /href="(https:\/\/www\.filmcasino\.at\/film\/[^"]+)" aria-label="Detailinfos ([^"]+)"/.exec(article);
      if (!film) continue;
      for (const show of article.matchAll(/aria-label="Tickets (Filmcasino|Filmhaus Spittelberg) \S+ (\d{1,2})\.(\d{1,2})\. (\d\d:\d\d)"/g)) {
        const date = show[2]+'. '+months[Number(show[3])-1];
        add(film[2]+' · '+show[1],stamp(date,show[4],now),film[1]);
      }
    }
  } else if (source.format==='market') {
    for(const entry of body.matchAll(/([^<>\n]*\d{4})<br>\s*<div class="terminTitel"><a href="([^"]+)">([^<]+)/gu)) {
      const [from,to] = entry[1].split(' - ');
      const first=stamp(from,'23:59',now).slice(0,8);
      const last=to ? stamp(to,'23:59',now).slice(0,8) : first;
      if (!first || !last) continue;
      const iso=first.slice(0,4)+'-'+first.slice(4,6)+'-'+first.slice(6);
      for (let d=0; d<31; d++) {
        const key=plusDays(iso,d).replace(/-/g,'');
        if (key>last) break;
        add(entry[3].replace(/&nbsp;/g,' '),key+'T235900',entry[2],true);
      }
    }
  } else if (source.format==='jazz') {
    for(const item of body.split('<div class="date">').slice(1)) {
      const hour=/class="time">\s*(\d\d?:\d\d)/.exec(item);
      const event=/<a href="(\/events\/\d+\/)">([^<]+)/.exec(item);
      if (hour && event) add(event[2],stamp(item.split('<')[0],hour[1],now),new URL(event[1],source.home).href);
    }
  } else if (source.format==='sass') {
    for(const item of body.split('<a class="eventlink" href="').slice(1)) {
      const date=/class="start_date">([^<]+)/.exec(item);
      const time=/class="start_time">(\d\d?:\d\d)/.exec(item);
      const title=/<h3>([^<]+)/.exec(item);
      if (date && time && title) add(title[1],stamp(date[1],time[1],now),new URL(item.split('"')[0],source.home).href);
    }
  } else if (source.format==='club') {
    for(const item of body.split('href="/date/').slice(1)) {
      const date=/showEventDetail\('(\d{4}-\d\d-\d\d)'/.exec(item);
      const title=/title="Details zu (.*?) anzeigen"/.exec(item);
      if (date && title) add(title[1],date[1].replace(/-/g,'')+'T235900',source.home+'date/'+item.split('"')[0],true);
    }
  }
}
