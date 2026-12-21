const fs = require('node:fs');
const assert = require('node:assert/strict');
const ts = require('typescript');
require.extensions['.ts'] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true }
}).outputText, f);
const {parseCalendar,cachedCalendar} = require('../src/api/calendars.ts');
const feeds = require('../src/api/campusFeeds.json');
const {cities} = require('../src/lib/cities.ts');
const campuses = require('../src/lib/campus.json');
const dir = process.argv[2];
const glyphs = require('../src/lib/emojis.json').map(r=>r[0]);
assert.equal(new Set(glyphs).size,3963);
const migration = fs.readFileSync(require.resolve('../supabase/migrations/20261224000100_reaction_picker.sql'),'utf8');
assert.deepEqual([...migration.matchAll(/\('([^']+)'\)/gu)].map(m=>m[1]),glyphs);
const files = dir && JSON.parse(fs.readFileSync(dir+'/sources.json','utf8'));
const cache = {};
const now = Date.now();
assert.equal(Object.keys(campuses).length,37);
for (const [id, campus] of Object.entries(campuses)) {
  const town = cities.get(id);
  assert(town && campus.uni && campus.home.startsWith('https://') && campus.agenda.startsWith('https://'));
  const sources = feeds.filter(f => f.city===id);
  assert(sources.length && sources.every(f=>f.url.startsWith('https://')));
  for(const [name,lat,lng] of campus.areas) {
    assert(name && Number.isFinite(lat) && Number.isFinite(lng));
    assert(Math.hypot((lat-town.latitude)*111,(lng-town.longitude)*73)<8);
  }
  assert(Math.hypot((campus.latitude-town.latitude)*111,(campus.longitude-town.longitude)*73)<7);
  const sample = JSON.stringify({name:'Filmabend',startDate:'2030-07-07T21:00:00',location:{address:{addressLocality:town.name}}});
  const schema = sources.find(f=>f.format==='schema');
  const parse = body=>parseCalendar(schema,'<script type="application/ld+json">'+body+'</script>',Date.UTC(2026,0,1));
  assert.equal(parse(sample.replace(town.name,'Not here')).length,0);
  assert.equal(parse(sample)[0].time,Date.parse('2030-07-07T19:00:00Z'));
  assert.equal(parse(sample)[0].kind,'film');
  const row = parse(sample)[0];
  const saved = {now:Date.UTC(2026,1,1),rows:[row]};
  assert(cachedCalendar(schema,saved,saved.now+1000)[0].saved);
  assert(!cachedCalendar(schema,saved,Date.UTC(2032,1,1)).length);
  assert.equal(parse(sample.replace('Filmabend','Abgesagt')).length,0);
  assert.equal(parse(sample.replace('2030','2024')).length,0);
  if(files) {
    const counts = sources.map(s=>{
      try {
        const rows = parseCalendar(s,fs.readFileSync(dir+'/'+files[s.url],'utf8'),now);
        if(rows.length) cache[s.url] = rows.map(({source,...event})=>event);
        return rows.length;
      } catch(e) { console.error(s.url,e.message);return 0; }
    });
    assert(counts.every(n=>n>0),town.name);
    console.log(town.name,counts.join(','));
  }
}
console.log(Object.keys(campuses).length, 'cities', feeds.length, 'endpoints checked');
if (dir) {
  console.log(Object.keys(cache).length, 'with upcoming events',Object.values(cache).flat().length,'events');
  if(process.argv.includes('--snapshot')) {
    for(const url in cache) {
      cache[url]=cache[url].sort((a,b)=>a.time-b.time).slice(0,12);
    }
    fs.writeFileSync('src/api/campusCache.json',JSON.stringify({now,cache},null,1)+'\n');
  }
}
