const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const file = require.resolve('../src/lib/cities.ts');
const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
}).outputText;
const api = {};
new Function('require', 'exports', code)(require('node:module').createRequire(file), api);
const {cities, searchCities} = api;
assert.equal(cities.size, require('../src/lib/dach.json').length);
const sql = fs.readFileSync(require.resolve('../supabase/migrations/20261223000000_dach.sql'), 'utf8');
const ids = new Set(['vienna','graz',...Array.from(sql.matchAll(/\('((?:de|at|ch)-\d+)',\x27Europe/g), m => m[1])]);
assert.deepEqual(new Set(cities.keys()), ids);
for (const city of cities.values()) {
  assert(city.latitude > 45 && city.latitude < 56 && city.longitude > 5 && city.longitude < 18);
}
for (const label of ['München','Muenchen','Munich','Munchen']) assert.equal(searchCities(label)[0],'de-2867714');
for (const label of ['Wien','Graz','Zürich','Zurich','Zuerich','Genf','Geneva','Lausanne','Bern','Lugano','Basel','Luzern','St. Gallen','Fribourg','Winterthur','Neuchâtel','Konstanz','Hamburg','Münster','Köln','Dresden','Hannover','Berlin','Frankfurt am Main','Frankfurt (Oder)','Tübingen','Bamberg','Bremen','Aachen','Bochum','Göttingen','Bonn','Würzburg','Freiburg im Breisgau','Düsseldorf','Heidelberg','Heilbronn','Karlsruhe','Mannheim','Darmstadt','Trier','Siegen','Erlangen','Nürnberg','Leipzig','Dortmund','Stuttgart','Oldenburg','Saarbrücken','Kiel','Halle','Duisburg','Essen','Mainz','Regensburg','Bayreuth','Gießen','Jena','Marburg','Linz','Salzburg','Innsbruck','St. Pölten','Leoben','Klagenfurt','Krems','Wiener Neustadt','Eisenstadt','Kufstein','Dornbirn','Hagenberg']) {
  assert(searchCities(label).length, label);
}
assert.equal(searchCities('KeinTrefferXYZ').length,0);
console.log(cities.size,'locations checked');
import('./import-events.mjs').then(({normalizeEvent}) => {
  for (const [city,country,expected] of [['Vienna','AT','vienna'],['Munich','DE','de-2867714'],['Zürich','CH','ch-2657896'],['Wien','US',undefined]]) {
    const venue = {name:'Test', city:{name:city},country:{countryCode:country}};
    const event = {id:'Test',name:'Test',url:'https://example.com/',dates:{start:{dateTime:'2026-09-10T18:00:00Z'}},_embedded:{venues:[venue]}};
    assert.equal(normalizeEvent(event)?.city_id,expected,city);
  }
  console.log('Event mapping checked');
});
