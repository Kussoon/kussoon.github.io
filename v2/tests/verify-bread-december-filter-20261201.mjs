import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const html=fs.readFileSync(root+'/v2/verification/bread-integration/20261201/index.html','utf8');
for(const [i,m] of [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].entries())if(!m[1].includes('application/json'))new vm.Script(m[2],{filename:'inline-'+i});
const raw=JSON.parse(html.match(/<script id="bread-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const ctx={Set,selectedCities:new Set(['西宮市','芦屋市','尼崎市','宝塚市','伊丹市']),term:'',kind:'all'};
vm.createContext(ctx);
vm.runInContext("const $=()=>({value:term});const categoryValue=()=>kind;"+html.match(/function publicEligible\(s\)\{[^\n]+/)[0]+html.match(/function norm\(s\)\{[^\n]+/)[0]+html.match(/function categoryOf\(s\)\{[^\n]+/)[0]+html.match(/function matches\(s\)\{[^\n]+/)[0],ctx);
const rows=raw.map(s=>({...s,store_name:s['店名'],brand_name:s['屋号'],store_kana:s['読み'],address:s['住所'],facility_name:s['施設']}));
const filter=()=>rows.filter(s=>{ctx.s=s;return vm.runInContext('matches(s)',ctx)});
assert.equal(filter().length,265);assert(!filter().some(s=>s['No.']===135));
for(const city of ['西宮市','芦屋市','尼崎市','宝塚市','伊丹市']){ctx.selectedCities=new Set([city]);assert.equal(filter().length,rows.filter(s=>s.city===city&&s.status!=='閉店履歴').length);}
ctx.selectedCities=new Set(['西宮市','芦屋市','尼崎市','宝塚市','伊丹市']);
ctx.term='杭瀬本町1-1-1';assert(filter().some(s=>s['No.']===196));
ctx.term='BAKEY';assert(filter().some(s=>s['No.']===238));
ctx.term='SAILOR';assert.equal(filter().length,0);
ctx.term='';ctx.kind='施設内ベーカリー';assert(filter().every(s=>s.type_group==='施設内ベーカリー'));
for(const status of ['閉店履歴','対象外','除外']){ctx.s={status};assert.equal(vm.runInContext('publicEligible(s)',ctx),false);}
console.log('PASS: inline JS syntax; five-city/search/type filters; closed/excluded eligibility. Node VM only; no browser/render claim.');
