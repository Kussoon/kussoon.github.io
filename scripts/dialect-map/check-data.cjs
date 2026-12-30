const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../reading/dialect-map');
const main=JSON.parse(fs.readFileSync(path.join(root,'dialects.json'))),sa=JSON.parse(fs.readFileSync(path.join(root,'hatoma-cc-by-sa.json')));
const all=[...main.records,...sa.records];assert.equal(all.length,1407);assert.equal(sa.records.length,6);assert.equal(main.items.length,60);assert.equal(main.prefectures.length,47);
assert.equal(new Set(all.map(r=>r.key)).size,all.length);assert.equal(new Set(all.map(r=>r.item)).size,60);assert.equal(new Set(all.map(r=>r.pref)).size,47);
assert.equal(Object.keys(main.prefPoints).length,47);
const keys=['key','item','form','pref','location','meaning','era','type','source','url','sourceType','position','precision','lon','lat','linkMode'].sort();
for(const r of all){assert.deepEqual(Object.keys(r).sort(),keys);assert(r.form&&r.location&&r.meaning&&r.source&&r.era);assert.equal(new URL(r.url).protocol,'https:');assert(!r.url.includes('github.com/Kussoon'));assert(r.lon>120&&r.lon<154&&r.lat>23&&r.lat<46);assert(main.items.some(i=>i.id===r.item));assert(main.prefectures.some(p=>p.code===r.pref));assert(['text','top','direct'].includes(r.linkMode));assert(!/[ァ-ヶA-Za-z]/.test(r.form),r.form);}
assert(sa.records.every(r=>r.sourceType.includes('CC BY-SA')));assert(main.records.every(r=>!r.sourceType.includes('CC BY-SA')));
assert(sa.license.url.includes('by-sa/3.0'));assert(sa.license.attribution&&sa.license.changes);
const geo=JSON.parse(fs.readFileSync(path.join(root,'../../maps/data/national/2026-common/national-2026-pilot/prefectures-overview.geojson')));assert.equal(geo.features.length,47);
assert(all.some(r=>r.item===1&&r.pref==='27'&&r.form==='あかん'));
assert(all.some(r=>r.item===3&&r.pref==='27'&&r.form==='やかましい'));
assert(all.some(r=>r.item===3&&r.form.includes('うっせぇ')));
assert.equal(new Set(all.filter(r=>r.item===3).map(r=>r.pref)).size,38);
console.log('Validated 1407 display records, 60 items, 47 prefectures, 47 geometry features, and separate SA data.');

const site=path.resolve(__dirname,'../..');
for(const p of ['index.html','reading/index.html','sitemap/index.html'])assert(fs.readFileSync(path.join(site,p),'utf8').includes('href="/reading/dialect-map/"'),p);
assert(fs.readFileSync(path.join(site,'sitemap.xml'),'utf8').includes('<loc>https://kussoon.com/reading/dialect-map/</loc>'));
assert(fs.readFileSync(path.join(site,'sources/index.html'),'utf8').includes('href="/reading/dialect-map/#source-heading"'));
const page=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert(page.includes('Version 1.0.0')&&page.includes('datetime="2026-12-30"')&&page.includes('href="https://kussoon.com/reading/dialect-map/"')&&!page.includes('noindex')&&!page.includes('検証版'));
assert(page.includes('footer-links.js')&&page.includes('href="/privacy/"')&&page.includes('href="/reading/"')&&page.includes('href="#top"'));
for(const p of ['index.html','app.js','style.css','dialects.json','hatoma-cc-by-sa.json'])assert(!/kussoon-v2-preview|weekly-preview-links|research\/japanese-dialects|\/enter\/[0-9a-f]{48}\//i.test(fs.readFileSync(path.join(root,p),'utf8')),p);
assert.equal(main.version,'2026-12-30-v1.0.0');
console.log('Formal links, version, source credits, and publication boundary verified.');
