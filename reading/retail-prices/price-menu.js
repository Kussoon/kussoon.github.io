import {esc,fmt,comparable,dateLabel,retailName,displayUnit} from "./charts.js?v=1.1.2";
import {canCompare,livingUnit,livingSuffix,livingNumber,livingArea} from "./living.js?v=1.1.2";

// Use a pair of actual observations, never substitute another brand/area or
// imply a comparison across changes in the comparison segment or sale unit.
export function retailDisplayUnit(p){
 if(p.c==="1001"||p.c==="1002"||p.c==="1003"){
   if(p.unit==="1袋"&&/5kg入り/.test(p.spec))return "5kg";
 }
 if(["1611","1632"].includes(p.c)&&p.unit==="1袋"&&/1kg/.test(p.spec))return "1kg";
 if(p.c==="1341"&&p.unit==="1パック"&&/10個入り/.test(p.spec))return "10個";
 return p.unit;
}
export function retailMenuPair(rows=[]){
 const observed=rows.filter(p=>p.raw!=null&&Number.isFinite(p.raw));
 const rawNow=observed.filter(p=>!p.hold).at(-1)||observed.at(-1);
 if(!rawNow)return {};
 const rawOld=observed.find(p=>p.t<rawNow.t&&comparable(p,rawNow)&&p.factor===rawNow.factor&&retailDisplayUnit(p)===retailDisplayUnit(rawNow));
 const val=p=>p?{t:p.t,unit:retailDisplayUnit(p),value:p.raw,suffix:"円",url:p.url,spec:p.spec,reference:!!p.hold}:null;
 return {old:val(rawOld),now:val(rawNow)};
}

// Long-view catalogue endpoints: reviewed individually against the Tokyo
// annual source specifications. These are historical price observations,
// not a new like-for-like price-index connection. The comparison/detail
// engine still decides whether a difference or multiplier is valid.
// Data-collection boundaries alone must not force the catalogue to 2020.
// The segment IDs guard against silently reusing a pair after a future
// material definition change. No cross-product or guessed price conversion.
const HISTORICAL_ENDPOINTS={
 "2102":["1970","a01","a07"],
 "2133":["1970","a01","a07"],
 "2162":["1970","a01","a07"],
 "1021":["1970","a03","a05"],
 "1401":["1970","a01","a03"],
 "1761":["1975","a06","a27","100g換算"],
 "1321":["1970","a02","a09","100g換算"],
 "1402":["1973","a01","a02"],
 "1403":["1970","a01","a03"],
 "1406":["1973","a01","a02"],
 "1412":["1970","a01","a03"],
 "1414":["1970","a01","a02"],
 "1415":["1973","a01","a02"],
 "1417":["1973","a01","a05"],
 "1434":["1973","a01","a02"],
 "2121":["1970","a01","a06"],
 "1611":["1970","a01","a05","1kg"],
 "1632":["1970","a01","a03","1kg"],
 "1701":["1970","a01","a05"],
 // Same item and sale unit from the original historical Tokyo table.
 "9511":["1970","a01","a05"],
 "7301":["1970","a01","a06"],
};
// Showa 45 (1970) and nearby years. Only 1979-or-earlier observations
// are eligible; keep a genuinely recent observed endpoint.
const LAST_HISTORIC_YEAR=1979;
export function longFoodPair(rows=[],latest="2025"){
 const strict=retailMenuPair(rows);
 const cfg=HISTORICAL_ENDPOINTS[rows[0]?.c];
 const now=rows.filter(p=>p.raw!=null&&Number.isFinite(p.raw)&&!p.hold).at(-1);
 let historic;
 if(cfg&&now&&now.id===now.c+"-13100-"+cfg[2]){
   const old=rows.find(p=>p.t===cfg[0]&&p.id===now.c+"-13100-"+cfg[1]&&p.raw!=null&&Number.isFinite(p.raw)&&!p.hold);
   if(old&&old.a===now.a&&old.c===now.c&&old.target===now.target){
     const normalized=cfg[3]==="100g換算";
     // For the one approved cup-noodle comparison use the exact, existing
     // weight conversion (rather than comparing two different pack sizes).
     if(normalized?old.target==="100g"&&Number.isFinite(old.factor)&&old.factor>0&&Number.isFinite(now.factor)&&now.factor>0:old.factor===now.factor&&retailDisplayUnit(old)===retailDisplayUnit(now)){
       const unit=cfg[3]||retailDisplayUnit(now);
       const val=(p)=>({t:p.t,unit:normalized?(p.unit==="100g"?"100g":"100g換算"):unit,value:normalized?p.raw*p.factor:p.raw,suffix:"円",url:p.url,spec:p.spec,reference:false});
       historic={old:{...val(old),historical:!comparable(old,now)},now:val(now)};
     }
   }
 }
 const valid=p=>p?.old&&p.now&&+p.old.t<=LAST_HISTORIC_YEAR&&+p.now.t>=+latest-2&&!p.old.reference&&!p.now.reference;
 return [strict,historic].filter(valid).sort((a,b)=>a.old.t.localeCompare(b.old.t))[0]||null;
}

// 2000 endpoints checked against the source descriptions and quantities for
// every displayed historical retail item. Only the reviewed segments may
// be used for an explicitly marked nominal-price comparison across a break.
const YEAR_2000_SEGMENTS={
 "2102":"a03","2133":"a03","2162":"a03","2121":"a01",
 "1761":"a13","1701":"a02","1021":"a05","1321":"a06",
 "1401":"a03","1402":"a01","1412":"a01","1414":"a01",
 "1611":"a02","1632":"a02","7301":"a05","9511":"a03"
};
const observed=p=>p&&Number.isFinite(p.raw)&&p.raw>0&&Number.isFinite(p.val)&&p.val>0&&!p.hold&&Number.isFinite(p.factor)&&p.factor>0&&Math.abs(p.raw*p.factor-p.val)<1e-6*Math.max(1,p.val);
export function longPriceContext(rows=[],latest="2025"){
 const pair=longFoodPair(rows,latest);
 if(!pair)return null;
 const old=rows.find(p=>p.t===pair.old.t),now=rows.find(p=>p.t===pair.now.t);
 if(!observed(old)||!observed(now)||old.target!==now.target)return null;
 const year2000=rows.find(p=>p.t==="2000"&&p.id===p.c+"-13100-"+YEAR_2000_SEGMENTS[p.c]&&observed(p)&&p.target===now.target&&p.a===now.a&&p.c===now.c);
 return {pair,old,now,year2000,segments:new Set([old.id,now.id,year2000?.id].filter(Boolean))};
}
// A *nominal observed-price ratio*, not an assertion of unchanged quality.
// Preserve strict comparison elsewhere; only original collected points in the
// explicitly reviewed segments may be used. Charts retain the breaks.
export function nominalComparison(context,a,b){
 if(!observed(a)||!observed(b)||a.c!==b.c||a.a!==b.a||a.target!==b.target)return null;
 const strict=comparable(a,b);
 if(!strict&&!(context&&a.t.length===4&&b.t.length===4&&
   a.c===context.now.c&&a.a===context.now.a&&a.target===context.now.target&&
   context.segments.has(a.id)&&context.segments.has(b.id)))return null;
 return {x:a.val,y:b.val,ratio:b.val/a.val,unit:a.target,historical:!strict};
}
export function longRanking(retail,latest="2025"){
 const result=[];
 for(const [code,rows] of retail){
  if(!listedRetailCode(code))continue;
  const context=longPriceContext(rows,latest);
  if(!context)continue;
  for(const year of ["1970","2000"]){
   const a=year==="2000"?context.year2000:context.old.t===year?context.old:null;
   const b=context.now;
   if(!a||b.t!==latest)continue;
   const p=nominalComparison(context,a,b);
   // Where either price was converted numerically to the comparison
   // quantity, state this in the ranking as well as in the catalogue.
   if(p){
     const unit=[a,b].some(q=>q.factor!==1)&&!p.unit.endsWith("換算")?p.unit+"換算":p.unit;
     result.push([year+"-"+b.t,a.a,code,(p.ratio-1)*100,unit,p.x,p.y,p.historical]);
   }
  }
 }
 return result;
}

function livingPoint(s,p){
 if(!p)return null;
 const unit=livingUnit(s,p),suffix=livingSuffix(s);
 return {t:p[0],unit,value:p[1],suffix,reference:!!p[5],yearSuffix:s.kind.includes("年度")?"年度":"年",formatted:livingNumber(p[1])};
}
export function livingMenuPair(s){
 const points=s.points.filter(p=>Number.isFinite(p[1]));
 const now=points.filter(p=>!p[5]).at(-1)||points.at(-1);
 if(!now)return {};
 // Bond yields are observed levels, not a price multiplier. Keep approved
 // like-for-like comparison rules for every other type of series.
 const eligible=p=>p[0]<now[0]&&(canCompare(s,p,now)||s.unit==="％"&&!p[5]&&!now[5]&&p[2]===now[2]);
 const old=s.id==="uni-national-university-tuition"?points.find(p=>p[0]==="1970"&&eligible(p)):points.find(eligible);
 const before=livingPoint(s,old);
 if(before&&old[2]!==now[2])before.historical=true;
 return {old:before,now:livingPoint(s,now)};
}
function date(p){
 return dateLabel(p.t,p.yearSuffix)+(p.reference||p.historical?" ※":"");
}
function menuPairView(pair){
 if(!pair?.old||!pair?.now)return "";
 const side=(p)=>'<span class="menu-value"><small class="menu-year">'+esc(date(p))+'</small><small class="menu-unit">'+esc(displayUnit(p.unit))+'</small><strong>'+esc((p.formatted??fmt(p.value))+p.suffix)+'</strong></span>';
 return '<span class="menu-pair" aria-label="昔と最近の収録値">'+side(pair.old)+side(pair.now)+'</span>';
}
function preferRetail(codes,retail,food,latest){
 const options=codes.map(id=>({id,pair:longFoodPair(retail.get(id),latest)})).filter(x=>x.pair?.old&&x.pair?.now);
 // Most recently observed brand first; within a shared latest year prefer
 // one that has a comparable earlier observation.
 return options.sort((a,b)=>(b.pair.now?.t||"").localeCompare(a.pair.now?.t||"")||Number(!!b.pair.old)-Number(!!a.pair.old))[0];
}

// The user chooses a category first; retail groups then expose their existing
// brand/spec selector, and living-cost entries open their exact series.
const S=[
 ["food","食品類","食料品・パン・お菓子・外食"],
 ["utilities","水道","水道料金"],
 ["transport","運輸","電車・バス・飛行機・燃料"],
 ["communication","通信・郵便","新聞・郵便・宅配便・受信料"],
 ["essentials","日用品","トイレットペーパーなど"],
 ["education","教育","大学授業料"],
 ["service","サービス","散髪・銭湯・レジャー"],
 ["medical","年金・制度","年金保険料"],
 ["reference","参考指標","賃金・物価指数・金利・金相場"],
];
function retailCategory(i,cat){
 const c=cat.categories[i.cat]||"";
 if(c!=="暮らし・日用品")return ["food",c||"その他"];
 if(i.name==="ガソリン")return ["transport","自動車・燃料"];
 if(i.name==="新聞代")return ["communication","新聞"];
 if(i.name==="散髪代")return ["service","散髪"];
 return ["essentials","日用品"];
}
function livingCategory(s){
 const id=s.id;
 switch(s.group){
 case "交通":return ["transport",id.startsWith("air-")||id.startsWith("ana-")?"航空運賃":id.startsWith("car-")?"自動車・燃料":"鉄道・バス"];
 case "光熱・住居":return ["utilities",id.startsWith("rent")?"家賃":id.startsWith("water")?"水道":"都市ガス"];
 case "通信・郵便":return ["communication",id.startsWith("newspaper-")?"新聞":id.startsWith("post-")||id.startsWith("yu")||id.startsWith("parcel")?"郵便・宅配便":id.startsWith("nhk")?"放送受信料":"携帯電話・端末"];
 case "教育":return ["education",id.startsWith("uni-")?"大学":id.startsWith("lunch")?"学校給食":"幼稚園・保育所"];
 case "旅行・娯楽":return ["service",id.startsWith("hotel")?"宿泊":id.startsWith("hall")?"ホール使用料":"銭湯・レジャー"];
 case "医療・制度":return ["medical",id.startsWith("pension")?"年金保険料":"医療費"];
 default:return ["reference","各種指標"];
 }
}

// Owner's explicit catalogue selection (2027-01-01). Keep the archived
// observations; only the public-facing selection is pruned. Do not show
// lodging comparisons ending in 2002 or other superseded lodging series.
const EXCLUDED_LIVING=new Set([
 // Taxi 3 km and postcard are already accessible from the headline cards.
 "taxi3","taxi5","rail-ic","bus-ic","post-ordinary_postcard_jpy",
 "post-letter50_fixed_jpy","post-lightest_regular_letter_jpy","parcel-monthly",
 "bath-hyogo",
 "cpi-national_excluding_imputed_rent","cpi-tokyo_wards_all_items","cpi-tokyo_wards_excluding_imputed_rent",
 "jgb-monthly","parttime","pension-benefit","population",
 "util-3605-年平均","util-3605-月別","water-20","water-survey","yupack","parcel-annual"
]);
export function listedLivingSeries(s){
 const id=s.id;
 if(EXCLUDED_LIVING.has(id))return false;
 if(id.startsWith("air-")||id.startsWith("ana-"))return id==="air-jal-tokyo-osaka";
 if(id.startsWith("hotel-"))return false;
 return !["util-3511-","rent-","kg-","lunch-","cinema-","hall-","medical-"].some(prefix=>id.startsWith(prefix));
}

const EXCLUDED_RETAIL=new Set(["4413","1403","1406","1415","1417","1434","9201","9202","9203"]);
export function listedRetailCode(c){return !EXCLUDED_RETAIL.has(c);}

export function priceMenuSections(cat,living,retail=new Map()){
 const sections=S.map(([id,label,hint])=>({id,label,hint,groups:[]}));
 const byId=new Map(sections.map(s=>[s.id,s]));
 const add=(id,group,entry)=>{
   const section=byId.get(id);let g=section.groups.find(g=>g.title===group);
   if(!g){g={title:group,entries:[]};section.groups.push(g)}
   g.entries.push(entry);
 };
 for(const i of cat.items){
   const codes=i.codes.filter(c=>listedRetailCode(c)&&cat.areas[c]?.includes("13100")&&longPriceContext(retail.get(c),cat.dates.annual));
   if(!codes.length)continue;
   const [id,group]=retailCategory(i,cat);
   const chosen=preferRetail(codes,retail,id==="food",cat.dates.annual);
   if(!chosen)continue;
   add(id,group,{kind:"retail",id:chosen.id,title:retailName(cat,chosen.id),subtitle:"東京都区部",codes,pair:chosen.pair});
 }
 for(const s of living.series||[]){
   if(!listedLivingSeries(s))continue;
   const [id,group]=livingCategory(s);
   const pair=livingMenuPair(s);
   if(!pair.old||!pair.now||+pair.old.t.slice(0,4)>2000||+pair.now.t.slice(0,4)<+cat.dates.annual-2)continue;
   const subtitle=s.id==="uni-national-university-tuition"?"全国・2004年度以降は標準額":s.id.startsWith("disney-")?"旧定価・現価格帯の比較":livingArea(s);
   add(id,group,{kind:"living",id:s.id,group:s.group,title:s.title,subtitle,pair});
 }
 return sections.filter(s=>s.groups.some(g=>g.entries.length));
}
export function priceMenu(sections){
 return sections.map(s=>'<details class="price-category" data-category="'+esc(s.id)+'"><summary><span class="category-title"><b>'+esc(s.label)+'</b><small>'+esc(s.hint)+'</small></span><span class="category-count">'+s.groups.reduce((n,g)=>n+g.entries.length,0)+'項目</span></summary>'+
 '<div class="price-category-body">'+s.groups.map(g=>'<div class="menu-group"><h3>'+esc(g.title)+'</h3><div class="menu-options">'+g.entries.map(e=>{
 const attr=e.kind==="living"?'data-living-card="'+esc(e.id)+'" data-living-group="'+esc(e.group)+'"':e.kind==="retail"?'data-pick="'+esc(e.id)+'"':'data-menu-tab="'+esc(e.id)+'"';
 const dates=e.pair?.old&&e.pair?.now?' data-from-year="'+esc(e.pair.old.t)+'" data-to-year="'+esc(e.pair.now.t)+'"':"";
 return '<button type="button" '+attr+dates+'><span class="menu-label"><b>'+esc(e.title)+'</b><small>'+esc(e.subtitle)+'</small></span>'+menuPairView(e.pair)+'<span class="menu-detail-link">詳細</span></button>';
 }).join("")+'</div></div>').join("")+'</div></details>').join("");
}
