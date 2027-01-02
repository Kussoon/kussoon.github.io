import {readFileSync,readdirSync} from "node:fs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {formatRatio,yoyLabel,retailName,specText,sourceSpec,specLegend,dateLabel,displayProse} from "../../reading/retail-prices/charts.js?v=1.1.2";
import {priceMenuSections,longPriceContext,nominalComparison,longRanking} from "../../reading/retail-prices/price-menu.js?v=1.1.2";
import {longTermCards,contrastRows,featuredHistoryView,sharedComparison} from "../../reading/retail-prices/overview.js?v=1.1.2";
import {livingView,livingNote,livingPointNote,livingUnit,livingNumber,plot} from "../../reading/retail-prices/living.js?v=1.1.2";
const root=new URL("../../reading/retail-prices/",import.meta.url);
const read=f=>JSON.parse(readFileSync(new URL("data/"+f+".json",root)));
const cat=read("catalog"),living=read("living");
const html=readFileSync(new URL("index.html",root),"utf8");
const retail=new Map();
const codes=["2102","2133","2162","2121","1761","1701","1021","1321","1401","1402","1412","1414","1611","1632","7301","9511"];
const ids=["water-13","rail","bus","air-jal-tokyo-osaka","newspaper-asahi","post-letter25_fixed_jpy","yupack-fixed-parcel","parcel-yamato-fixed","nhk-ground_color_or_ground_monthly_jpy","nhk-satellite_color_or_satellite_monthly_jpy","uni-national-university-tuition","uni-private-university-tuition","bath-tokyo","disney-下限","disney-上限","pension-premium","cpi-national_all_items","parttime-national","jgb-annual","gold-usgs"];
for(const c of codes){let d=read(c+"-13100-annual"),j=0;retail.set(c,d.points.map(([t,raw,val,k,yoy,src,note,factor])=>{while(d.changes[j+1]?.[0]<=t)j++;const [id,unit,target,hold]=d.segments[k],[,name,spec]=d.changes[j];return {a:"13100",c,t,raw,val,id,unit,target,hold,name,spec,note,yoy,factor,url:d.sources[src]}}))}
test("public data contains only the approved menu, featured cards and sources",()=>{
 assert.deepEqual(cat.items.flatMap(i=>i.codes).sort(),[...codes].sort());
 assert.deepEqual(living.series.map(s=>s.id).sort(),[...ids,"taxi3","post-ordinary_postcard_jpy"].sort());
 const files=readdirSync(new URL("data/",root)).sort();
 assert.deepEqual(files,[...codes.flatMap(c=>[c+"-13100-annual.json",c+"-13100-monthly.json"]),"catalog.json","fx.json","living.json","references.json"].sort());
 for(const s of living.series)for(const p of s.points){assert(Number.isFinite(p[1]));assert.match(living.sources[p[3]],/^https:\/\//)}
 for(const c of codes)for(const f of ["annual","monthly"]){const d=read(c+"-13100-"+f);for(const p of d.points)assert.match(d.sources[p[5]],/^https:\/\//);}
 for(const f of [...files.map(f=>"data/"+f),"app.js","charts.js","fx.js","living.js","overview.js","price-menu.js","index.html","style.css","goods.svg"]){
  const s=readFileSync(new URL(f,root),"utf8");assert(!/workers\.dev|github\.com\/Kussoon\/kussoon-v2-preview|\/enter\/[a-f0-9]{48}|href="\/v2\//.test(s),f);
 }
 const sections=priceMenuSections(cat,living,retail),entries=sections.flatMap(s=>s.groups.flatMap(g=>g.entries));
 assert.equal(entries.length,36);
 assert.deepEqual(entries.filter(e=>e.kind==="retail").map(e=>e.id).sort(),[...codes].sort());
 assert.deepEqual(entries.filter(e=>e.kind==="living").map(e=>e.id).sort(),[...ids].sort());
 for(const e of entries){assert(+e.pair.old.t.slice(0,4)<=2000,e.id);assert(+e.pair.now.t.slice(0,4)>=2024,e.id)}
 const cards=longTermCards(living),rows=contrastRows(living,retail);
 for(const e of entries.filter(e=>e.kind==="retail"))assert.equal(e.title,retailName(cat,e.id));
 assert.equal(cards.length,6);assert.equal(rows.length,6);
 assert.equal(rows.filter(c=>c.ratio>=1.5).length,3);
 assert.equal(rows.filter(c=>c.ratio<1.5).length,3);
 const featured=featuredHistoryView(rows,cards);
 assert.match(featured,/0\.94倍/);
 assert.match(featured,/2027年1月時点/);
 assert.match(featured,/<th scope="col">昔<\/th><th scope="col">最近<\/th>/);
 assert(!/最軽量区分|国立2004年度|普通品,1kg|以後/.test(featured));
 assert.equal(formatRatio(9.35/10),"0.94");
 for(const code of codes){const ctx=longPriceContext(retail.get(code));assert(ctx&&ctx.year2000);assert(nominalComparison(ctx,ctx.old,ctx.now));assert(nominalComparison(ctx,ctx.year2000,ctx.now));}
 const ranking=longRanking(retail);assert.equal(ranking.filter(r=>r[0]==="1970-2025").length,14);assert.equal(ranking.filter(r=>r[0]==="2000-2025").length,16);
});
test("official URL, version, only relevant tabs, links and sitemap",()=>{
 assert.match(html,/rel="canonical" href="https:\/\/kussoon\.com\/reading\/retail-prices\//);
 assert.match(html,/Version 1\.1\.3/);assert.match(html,/datetime="2027-01-02"/);
 assert.match(html,/昔はいくらだった？ ― 数字で見る暮らしの物価の移り変わり ―｜Kussoon/);
 assert.match(html,/<p>― 数字で見る暮らしの物価の移り変わり ―<\/p>/);
 for(const f of ["index.html","reading/index.html","sitemap/index.html","sources/index.html"])assert(readFileSync(new URL("../../"+f,import.meta.url),"utf8").includes("昔はいくらだった？ ― 数字で見る暮らしの物価の移り変わり ―"),f);
 assert.match(html,/name="robots" content="index,follow"/);
 assert.deepEqual([...html.matchAll(/data-tab="([^"]+)"/g)].map(m=>m[1]),["compare","trend","fx"]);
 assert.match(html,/data-menu-tab="rank"/);assert.match(html,/common\/footer-links\.js/);
 for(const f of ["index.html","reading/index.html","sitemap/index.html","sources/index.html","sitemap.xml"])assert.match(readFileSync(new URL("../../"+f,import.meta.url),"utf8"),/\/reading\/retail-prices\//);
 assert.match(readFileSync(new URL("../../sitemap.xml",import.meta.url),"utf8"),/<loc>https:\/\/kussoon\.com\/reading\/retail-prices\/<\/loc><lastmod>2027-01-02/);
});
test("item detail navigation keeps retail tabs on the chosen product and opens fees only from explicit selections",async()=>{
 const html=readFileSync(new URL("../../reading/retail-prices/index.html",import.meta.url),"utf8");
 const els=new Map(),events={};
 const el=id=>{
   if(!els.has(id))els.set(id,{innerHTML:"",textContent:"",hidden:false,children:[],clientWidth:390,attrs:new Map(),
     setAttribute(k,v){this.attrs.set(k,String(v))},removeAttribute(k){this.attrs.delete(k)},addEventListener(){},scrollIntoView(){}});
   return els.get(id);
 };
 el("tabs").children=[...html.matchAll(/data-tab="([^"]+)"/g)].map(m=>Object.assign(el("tab-"+m[1]),{dataset:{tab:m[1]}}));
 const originals={document:globalThis.document,window:globalThis.window,fetch:globalThis.fetch};
 const click=(dataset,inMenu=false)=>{
   const button={dataset,closest(selector){if(selector==="button")return this;if(selector==="#cards,#priceMenu")return inMenu?this:null;return null}};
   events.click({target:button});
 };
 const until=async predicate=>{
   for(let i=0;i<200;i++){if(predicate())return;await new Promise(resolve=>setImmediate(resolve))}
   assert.fail("Detail did not render");
 };
 const ready=()=>!el("view").attrs.has("aria-busy");
 try{
   globalThis.document={getElementById:el,addEventListener:(name,fn)=>{events[name]=fn}};
   globalThis.window={addEventListener(){}};
   globalThis.fetch=async path=>({ok:true,json:async()=>read(path.replace(/^data\//,"").replace(/\.json\?v=1\.1\.2$/,""))});
   await import("../../reading/retail-prices/app.js?v=1.1.2");
   await until(()=>el("priceMenu").innerHTML.includes('data-pick="2102"')&&ready()&&el("view").innerHTML.includes("6.29倍"));
   assert.equal(el("detailTitle").textContent,"ラーメン（中華そば）の詳細");
   // A real catalogue row for each of the 16 small retail price series.
   const retail=[...el("priceMenu").innerHTML.matchAll(/data-pick="([^"]+)" data-from-year="([^"]+)" data-to-year="([^"]+)"/g)];
   assert.equal(retail.length,16);
   for(const [,pick,fromYear,toYear] of retail){
     click({pick,fromYear,toYear},true);
     await until(()=>ready()&&el("selectors").innerHTML.includes('value="'+pick+'" selected')&&el("view").innerHTML.includes("比較元"));
     const heading=el("detailTitle").textContent;
     assert.equal(el("tabs").hidden,false);
     assert.equal(heading,retailName(cat,pick)+"の詳細");
     const detail=el("view").innerHTML;
     assert(!detail.split('<div class="latest">')[0].includes("前年同月比"),pick);
     if(["2121","1402","1412","1414","1611","1632"].includes(pick))assert(detail.includes("前年比")&&detail.split('<div class="latest">')[1].includes("前年同月比"),pick);
     if(["2121","1402","1412","1414","1611","1632","1701"].includes(pick))assert(detail.includes("同じ統計表に掲載"),pick);
     click({tab:"trend"});
     await until(()=>ready()&&el("view").innerHTML.includes("全期間"));
     assert.equal(el("detailTitle").textContent,heading);
     click({tab:"fx"});
     await until(()=>ready()&&el("view").innerHTML.includes("2000年＝1.00倍"));
     assert.equal(el("detailTitle").textContent,heading);
     // The former action must not change the view or reveal an unrelated taxi.
     click({tab:"living"});
     assert.equal(el("detailTitle").textContent,heading);
     assert(!el("view").innerHTML.includes("living-heading"));
   }
   const fees=[...el("priceMenu").innerHTML.matchAll(/data-living-card="([^"]+)" data-living-group="([^"]+)" data-from-year="([^"]+)" data-to-year="([^"]+)"/g)];
   assert.equal(fees.length,20);
   const living=read("living");
   for(const [,livingCard,livingGroup,fromYear,toYear] of fees){
     click({livingCard,livingGroup,fromYear,toYear},true);
     const expected=living.series.find(s=>s.id===livingCard);
     await until(()=>ready()&&el("view").innerHTML.includes('<div class="living-heading"><h2>'+expected.title+'</h2>'));
     assert.equal(el("tabs").hidden,true);
     assert.equal(el("selectors").innerHTML,"");
     assert(!/円<\/strong>\s*\/\s*円|％<\/strong>\s*\/\s*％/.test(el("view").innerHTML),livingCard);
     click({tab:"compare"});
     assert(el("view").innerHTML.includes('<div class="living-heading"><h2>'+expected.title+'</h2>'));
   }
   // Taxi is still accessible through its own headline card, not a retail tab.
   click({livingCard:"taxi3",livingGroup:"交通",fromYear:"1964",toYear:"2026"},true);
   await until(()=>ready()&&el("view").innerHTML.includes('<div class="living-heading"><h2>'+living.series.find(s=>s.id==="taxi3").title+'</h2>'));
   assert.equal(el("tabs").hidden,true);
   click({menuTab:"rank"});
   await until(()=>ready()&&el("view").innerHTML.includes("年平均価格の倍率"));
   assert.equal(el("detailTitle").textContent,"小売価格の倍率ランキング");
   assert.equal(el("tabs").hidden,true);
   assert(el("view").innerHTML.includes('data-pick="2102"'));
   click({pick:"2102"});
   await until(()=>ready()&&el("view").innerHTML.includes('id="left"')&&el("view").innerHTML.includes("6.29倍"));
   assert.equal(el("detailTitle").textContent,"ラーメン（中華そば）の詳細");
   assert.equal(el("tabs").hidden,false);
 } finally {
   Object.assign(globalThis,originals);
 }
});

const at=(code,t)=>retail.get(code).find(p=>p.t===t);
test("year-on-year labels respect frequency and original observations",()=>{
 const codes=["2121","1402","1412","1414","1611","1632"];
 for(const c of codes){
  const a=at(c,"2024"),b=at(c,"2025");
  assert.equal(b.yoy,Math.round((b.raw/a.raw-1)*10000)/100,c);
  assert.equal(yoyLabel(b.t),"前年比",c);
 }
 assert.equal(yoyLabel("2026-12"),"前年同月比");
 const a=at("2121","2024"),b=at("2121","2025");
 assert.match(sharedComparison(a,b),/前年比 1\.07倍/);
 assert(!sharedComparison(a,b).includes("前年同月比"));
 for(const c of ["1401","1402","1412","1414"]){
  const p=at(c,"2025");assert.equal(sourceSpec(p),specText(p.name),c);
  assert.equal(p.name,p.spec,c);
 }
 assert.match(sourceSpec(at("1761","2025")),/50～55g、/);
 assert.match(specLegend(at("1321","2025")),/商標名のみを指定/);
 assert.equal(specLegend(at("1401","2025")),"");
 const living=read("living"),get=id=>living.series.find(s=>s.id===id);
 const sat=get("nhk-satellite_color_or_satellite_monthly_jpy");
 assert(!livingNote(sat).includes("1984"));
 assert(livingNote(sat).includes("1989"));
 assert.equal(livingPointNote(sat,sat.points.at(-1)),"適用時点：2026年12月");
 assert.match(livingPointNote(get("yupack-fixed-parcel"),get("yupack-fixed-parcel").points.at(-1)),/重量上限：25kg/);
 assert(!livingPointNote(get("yupack-fixed-parcel"),get("yupack-fixed-parcel").points.at(-1)).includes("当時"));
});

test("slow and out-of-order item changes clear stale amounts, display loading, and only render latest response",async()=>{
 const els=new Map(),events={};
 const el=id=>{
   if(!els.has(id))els.set(id,{innerHTML:"",textContent:"",hidden:false,children:[],clientWidth:390,attrs:new Map(),
     setAttribute(k,v){this.attrs.set(k,String(v))},removeAttribute(k){this.attrs.delete(k)},addEventListener(){},scrollIntoView(){}});
   return els.get(id);
 };
 el("tabs").children=["compare","trend","fx"].map(t=>Object.assign(el("tab-"+t),{dataset:{tab:t}}));
 const originals={document:globalThis.document,window:globalThis.window,fetch:globalThis.fetch};
 const delayed=new Map();
 const defer=new Set(["2133-13100-monthly","2162-13100-monthly"]);
 const click=(pick)=>{const button={dataset:{pick,fromYear:"1970",toYear:"2025"},closest(s){return s==="button"||s==="#cards,#priceMenu"?this:null}};events.click({target:button});};
 const until=async predicate=>{
  for(let i=0;i<200;i++){if(predicate())return;await new Promise(resolve=>setImmediate(resolve))}
  assert.fail("Detail did not render");
 };
 const ready=()=>!el("view").attrs.has("aria-busy");
 try{
  globalThis.document={getElementById:el,addEventListener:(name,fn)=>{events[name]=fn}};
  globalThis.window={addEventListener(){}};
  globalThis.fetch=path=>{
   const key=path.replace(/^data\//,"").replace(/\.json\?v=1\.1\.2$/,"");
   const result={ok:true,json:async()=>read(key)};
   if(defer.has(key))return new Promise(resolve=>delayed.set(key,()=>resolve(result)));
   return Promise.resolve(result);
  };
  await import("../../reading/retail-prices/app.js?v=1.1.2&slow-proofreading");
  await until(()=>ready()&&el("view").innerHTML.includes("6.29倍"));
  click("2133");
  assert.equal(el("detailTitle").textContent,"カレーライスの詳細");
  assert(el("view").attrs.has("aria-busy"));
  assert.match(el("view").innerHTML,/データを読み込んでいます/);
  assert(!el("view").innerHTML.includes("604円"));
  assert(!el("selectors").innerHTML.includes("ラーメン"));
  await until(()=>delayed.has("2133-13100-monthly"));
  click("2162");
  assert.equal(el("detailTitle").textContent,"コーヒー・喫茶店の詳細");
  assert(el("view").attrs.has("aria-busy"));
  assert.match(el("view").innerHTML,/データを読み込んでいます/);
  await until(()=>delayed.has("2162-13100-monthly"));
  delayed.get("2162-13100-monthly")();
  await until(()=>ready()&&el("view").innerHTML.includes("613円"));
  const latest=el("view").innerHTML;
  delayed.get("2133-13100-monthly")();
  for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));
  assert.equal(el("view").innerHTML,latest);
  assert.equal(el("detailTitle").textContent,"コーヒー・喫茶店の詳細");
  // The six annual comparisons use their true frequency and preserve the
  // separate monthly box. All seven dual-frequency workbook links are valid.
  for(const c of ["2121","1402","1412","1414","1611","1632","1701"]){
    click(c);await until(()=>ready()&&el("view").innerHTML.includes("この年の年平均と月別の価格は、同じ統計表に掲載"));
    const [yearPart,monthPart]=el("view").innerHTML.split('<div class="latest">');
    assert(!yearPart.includes("前年同月比"),c);
    if(c!=="1701"){assert(yearPart.includes("前年比"),c);assert(monthPart.includes("前年同月比"),c);}
    assert(yearPart.includes("出典 ↗"),c);
    assert(monthPart.includes("出典 ↗"),c);
  }
 }finally{Object.assign(globalThis,originals);}
});

test("all approved proofreading notes and verified replacement source links",()=>{
 const get=id=>living.series.find(s=>s.id===id);
 assert(!livingNote(get("uni-national-university-tuition")).includes("私立"));
 assert(!livingNote(get("uni-private-university-tuition")).includes("国立"));
 assert(!livingNote(get("post-ordinary_postcard_jpy")).includes("最軽量区分"));
 assert(!livingNote(get("cpi-national_all_items")).includes("東京"));
 assert(!livingNote(get("disney-下限")).includes("2026"));
 assert.equal(livingUnit(get("uni-national-university-tuition")),"1年あたり");
 assert.equal(livingNumber(5.002),"5.002");
 assert.match(livingPointNote(get("parcel-yamato-fixed"),get("parcel-yamato-fixed").points[0]),/100cm以内/);
 assert(living.sources.includes("https://wwwtb.mlit.go.jp/kanto/content/000358060.pdf#page=5"));
 assert(living.sources.includes("https://wwwtb.mlit.go.jp/kanto/content/000369955.pdf#page=1"));
 assert(!living.sources.some(u=>/taxi-tokyo\.or\.jp/.test(u)));
 assert(!/maikin\/ma-index\.htm/.test(readFileSync(new URL("fx.js",root),"utf8")));
 assert.match(readFileSync(new URL("fx.js",root),"utf8"),/maikin\/mk-index\.htm/);
 assert.match(readFileSync(new URL("living.js",root),"utf8"),/https:\/\/info\.asahi\.com\/order-guide\//);
 assert(html.includes("月別の最終収録月は品目ごとに異なります"));
 assert(html.includes("商標名のみを指定"));
 assert(!html.includes("米とガソリン"));
 assert(html.indexOf('id="about"')<html.indexOf("ガソリンの値動きの背景"));
 assert(html.includes("v=1.1.2"));
});

test("final editorial polish preserves values, explains conversions and shows clean percentage ticks",()=>{
 const data=read("living");
 const featured=[...longTermCards(data),...contrastRows(data,retail)];
 assert.equal(featured.length,12);
 for(const c of featured)assert(/(?:です|ます|ません|ました)。$/.test(c.spec),c.title);
 assert.equal(featured.find(c=>c.id==="1021").spec,"旧・新ともに普通品（1kg）です。");
 assert.equal(sourceSpec(at("1401","1970")),"「キャベツ」1kg");
 assert.equal(sourceSpec(at("1401","2025")),"キャベツ");
 // Price values, ratio and the target unit are not modified; only the
 // display label distinguishes a numerically converted observation.
 const ranking=longRanking(retail);
 const butter=ranking.filter(r=>r[2]==="1321");
 assert.deepEqual(butter.map(r=>[r[0],r[4],r[5],r[6]]),[["1970-2025","100g換算",80,283.5],["2000-2025","100g換算",162.5,283.5]]);
 assert(ranking.some(r=>r[2]==="1761"&&r[4]==="100g"));
 const jgb=data.series.find(s=>s.id==="jgb-annual");
 let v=livingView(data,{group:jgb.group,id:jgb.id,left:"1987",right:"2025",range:"all"},390,{categoryMenu:true});
 assert.match(v.html,/5\.002％/);assert.match(v.html,/1\.543％/);
 assert(!/5\.002%|1\.543%/.test(v.html));
 const svg=plot(jgb,jgb.points,390,"2025");
 const ticks=[...svg.matchAll(/<text [^>]+>([^<]+％)<\/text>/g)].map(m=>m[1]);
 assert.deepEqual(ticks,["-2％","0％","2％","4％","6％","8％"]);
 assert(svg.includes("2025年 1.543％"));assert(svg.includes("1987年 5.002％"));
});
