import { esc, fmt, dateLabel, comparable, formatRatio, perUnit, displayProse, yoyLabel, sourceSpec, specLegend } from "./charts.js?v=1.1.2";
import { canCompare, livingNote } from "./living.js?v=1.1.2";
import { retailMenuPair } from "./price-menu.js?v=1.1.2";

const ICONS = {"1001":"rice","2102":"ramen","1712":"cake","1021":"bread","1341":"eggs","7301":"gas"};
export function overviewCards(top) {
  return top.map(([code,title,unit,x,y])=>({code,title,unit,x,y,ratio:y/x,icon:ICONS[code]}))
    .sort((a,b)=>b.ratio-a.ratio);
}

export function recentConclusion(cards) {
  if (!cards.length) return "";
  const rises = cards.filter(c=>c.ratio>1).length;
  const first = cards[0];
  const lead = rises===cards.length ? cards.length+"品すべて値上がり" : rises+"品が値上がり";
  const name = first.code==="1001" ? "米" : first.title;
  return lead+"。"+name+"は"+formatRatio(first.ratio)+"倍。";
}

const cpiSource="https://www.stat.go.jp/data/cpi/1.htm";
function cpiRatio(rows, first, last) {
  const m=new Map(rows);
  const x=m.get(first), y=m.get(last);
  return Number.isFinite(x)&&x>0&&Number.isFinite(y)&&y>0 ? y/x : null;
}
export function recentCpi(rows, latest) {
  const ratio=cpiRatio(rows,"2020",latest);
  if(ratio===null) return "";
  return '<span>同じ期間の<a href="'+cpiSource+'" target="_blank" rel="noopener noreferrer">消費者物価指数（全国・総合）</a></span><strong>'+formatRatio(ratio)+'倍</strong>';
}

// Highlight only verified comparable observations, selected from the published
// long-term tariff records. Use Showa-era years for all six headline cards.
const FEES = [
  {id:"bath-tokyo",title:"銭湯（東京都）",year:"1970",icon:"bath",unit:"大人1回",meta:"東京都・年末の公定上限"},
  {id:"post-ordinary_postcard_jpy",title:"通常はがき",year:"1970",icon:"postcard",unit:"1通",meta:"全国・年末料金"},
  {id:"bus",title:"都営バス（現金）",year:"1974",icon:"bus",unit:"大人片道",meta:"東京23区・年末料金"},
  {id:"taxi3",title:"タクシー（3km）",year:"1964",icon:"taxi",unit:"3km",meta:"東京23区・武蔵野市・三鷹市（計算）"},
  {id:"water-13",title:"水道料金（口径13mm）",year:"1966",icon:"water",unit:"1か月",meta:"東京23区・月20m³（計算）"},
  {id:"uni-private-university-tuition",title:"私立大学授業料",year:"1975",icon:"university",unit:"1年",meta:"全国・学部新入生の平均",yearSuffix:"年度"}
];
const CONTRASTS = [
  {id:"pension-premium",title:"国民年金保険料",year:"1970",unit:"1か月",meta:"全国・定額保険料",yearSuffix:"年度"},
];
// Keep the featured explanation concise and in natural polite sentences.
function featuredFeeNote(s){
  let note=livingNote(s);
  if(s.id==="bus")note=note.replace("23区の一般系統・大人均一運賃。古い年は業界資料等、年末価格を長期統計と照合。","東京23区の一般系統の大人均一運賃です。古い年は業界資料などと長期統計を照合しています。");
  if(s.id==="water-13")note=note.replace("月20m³・上水道のみ。夏季の基本料金軽減や下水道を含まない。","月20m³を使用した場合の上水道料金です。夏季の基本料金軽減や下水道料金は含みません。");
  if(s.id==="taxi3")note=note.replace("東京特別区・武三地区。旧中型／普通車上限。固定距離は加算距離に基づくモデル計算（時間・深夜・迎車等なし）。2007年車両区分変更。1989～91年の外税未確認値は省略。初乗り距離変更時は直接比較不可。","旧中型車・普通車の上限運賃を基に3kmの料金を算出しています。時間加算・深夜・迎車料金などは含みません。2007年に車両区分が変わりました。1989～91年の外税未確認値は省略しています。初乗り距離が異なる場合、初乗り料金だけでは比較できません。");
  if(s.id==="pension-premium")note=note.replace("第1号被保険者の定額保険料（月額）、付加保険料・免除なし。","第1号被保険者の定額保険料（月額）です。付加保険料や免除は含みません。").replace("1970年度は7月改定後の年齢統一額。","1970年度は7月改定後の年齢統一額です。").replace(/(月額[\d,]+円)。/g,"$1です。");
  return note;
}
function feePair(cfg,living) {
  const s=living?.series?.find(x=>x.id===cfg.id);
  if(!s)return null;
  const old=s.points.find(p=>p[0]===cfg.year),now=s.points.filter(p=>/^\d{4}$/.test(p[0])).at(-1);
  if(!canCompare(s,old,now)||+now[0]-+old[0]<20)return null;
  const p=a=>({t:a[0],raw:a[1],url:living.sources[a[3]]});
  return {...cfg,kind:"living",group:s.group,old:p(old),now:p(now),x:old[1],y:now[1],ratio:now[1]/old[1],spec:featuredFeeNote(s)};
}
export function longTermCards(living) {
  return FEES.map(c=>feePair(c,living)).filter(Boolean).sort((a,b)=>b.ratio-a.ratio);
}
function retailContrast(code,title,retail){
  const {old,now}=retailMenuPair(retail.get(code));
  if(!old||!now)return null;
  return {id:code,title,unit:now.unit,meta:"東京都区部・年平均",spec:old.spec===now.spec?now.spec+"です。":code==="1021"?"旧・新ともに普通品（1kg）です。":code==="1412"?"旧資料では「ばれいしょ」、新資料では「じゃがいも」と表記されています。ともに1kgあたりの価格です。":"旧："+old.spec+"。新："+now.spec+"。",old:{t:old.t,raw:old.value,url:old.url},now:{t:now.t,raw:now.value,url:now.url},x:old.value,y:now.value,ratio:now.value/old.value};
}
// Independent, source-linked observations rather than an invented continuous
// series. These three examples replace the recently based comparison rows.
// The calculator comparison is explicitly a product example, not identical
// models or a quality-adjusted index.
const STABLE_EXAMPLES=[
  {id:"contrast-banana",title:"バナナ",unit:"1kg",meta:"東京都区部・年平均",
    spec:"1965年はバナナ1kg（産地指定なし）、2025年はフィリピン産（高地栽培などを除く）1kgです。産地指定は異なりますが、同じ果実の同じ重量の公表額です。",
    old:{t:"1965",raw:264,url:"https://www.stat.go.jp/data/kouri/doukou/zuhyou/kubu_chouki.xls"},
    now:{t:"2025",raw:353,url:"https://www.e-stat.go.jp/stat-search/file-download?statInfId=000040446318&fileKind=0"}},
  {id:"contrast-fixed-call",title:"固定電話の通話料",unit:"3分",meta:"固定電話から固定電話・市内通話",
    spec:"1976年は東京都区部の市内3分、2026年はNTT東日本の加入電話の税込3分通話料（全国一律）です。回線基本料は含みません。2027年4月から10.45円への改定が予定されています。",
    old:{t:"1976",raw:10,url:"https://www.stat.go.jp/data/kouri/doukou/zuhyou/kubu_chouki.xls"},
    now:{t:"2026",raw:9.35,url:"https://www.ntt-east.co.jp/release/detail/20260930_02.html"}},
  {id:"contrast-calculator",title:"家庭用電卓",unit:"1台",meta:"カシオの製品例（異なる機種）",
    spec:"1972年発売の6桁表示カシオミニの発売時価格と、2027年1月1日に確認した8桁表示LC-797Aの税込メーカー希望小売価格です。四則計算機能のある異なる機種の例で、同一型番の価格比較・平均価格・品質調整済みの指数ではありません。",
    old:{t:"1972",raw:12800,url:"https://www.casio.co.jp/company/history/chapter01/"},
    now:{t:"2027",label:"2027年1月時点",raw:1210,url:"https://www.casio.com/jp/basic-calculators/product.LC-797A/"}}
];
export function contrastRows(living,retail=new Map()) {
  const stable=STABLE_EXAMPLES.map(c=>({...c,x:c.old.raw,y:c.now.raw,ratio:c.now.raw/c.old.raw}));
  return [...CONTRASTS.map(c=>feePair(c,living)),retailContrast("1412","じゃがいも",retail),retailContrast("1021","食パン",retail),...stable].filter(Boolean).sort((a,b)=>b.ratio-a.ratio);
}
function ratioClass(c){return c.ratio>1?"rise":c.ratio<1?"fall":"flat"}
function year(c,p){return p.label||dateLabel(p.t,c.yearSuffix)}
export function longTermCardBody(c) {
  const side=(p,label,value)=>'<span class="card-price-side"><span class="card-era">'+label+'</span><span class="card-year">'+esc(year(c,p))+'</span><span class="unit">'+esc(perUnit(c.unit))+'</span><span class="card-amount">'+fmt(value)+'<small>円</small></span></span>';
  return '<span class="classic-card-title"><b>'+esc(c.title)+'</b></span>'+
    '<span class="classic-card-art"><svg aria-hidden="true"><use href="goods.svg?v=1.1.2#'+esc(c.icon)+'"/></svg><span class="tag '+ratioClass(c)+'">'+formatRatio(c.ratio)+'倍</span></span>'+
    '<span class="card-meta">'+esc(c.meta)+'</span>'+
    '<span class="card-prices">'+side(c.old,"昔の価格",c.x)+'<span class="card-separator" aria-hidden="true">→</span>'+side(c.now,"最近の価格",c.y)+'</span>'+
    '<span class="mini" aria-label="昔と最近の価格の比"><i style="width:'+(100*c.x/Math.max(c.x,c.y))+'%"></i><i style="width:'+(100*c.y/Math.max(c.x,c.y))+'%"></i></span>';
}
export function featuredHistoryView(rows,cards=[]) {
  const cell=(c,p)=>'<td><small class="history-year">'+esc(year(c,p))+'</small><small class="history-unit">'+esc(perUnit(c.unit))+'</small><a href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc(c.title+" "+year(c,p)+" "+fmt(p.raw)+"円 原典")+'">'+fmt(p.raw)+'円</a></td>';
  const table=group=>'<table class="history-table featured-history"><thead><tr><th scope="col">品目・料金</th><th scope="col">昔</th><th scope="col">最近</th></tr></thead><tbody>'+
    group.map(c=>'<tr><th scope="row">'+esc(c.title)+'<small>'+esc(c.meta)+'</small><span class="history-ratio '+ratioClass(c)+'">'+formatRatio(c.ratio)+'倍</span></th>'+cell(c,c.old)+cell(c,c.now)+'</tr>').join("")+'</tbody></table>';
  let out='<h2>大きく値上がりしたもの</h2>'+table(rows.filter(c=>c.ratio>=1.5));
  out+='<h2 class="contrast-heading">値上がりが小さい・値下がりしたもの</h2>'+table(rows.filter(c=>c.ratio<1.5));
  // Preserve the sources and conditions for the six cards, too.
  out+='<details class="guide"><summary>冒頭のカードと表の比較条件・出典</summary>'+[...cards,...rows].map(c=>'<h3>'+esc(c.title)+'</h3><p>'+esc(displayProse(c.meta))+'／'+esc(displayProse(c.spec))+'</p><p>'+[c.old,c.now].map(p=>'<a href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer">'+esc(year(c,p))+'の出典 ↗</a>').join("　")+'</p>').join("")+'</details>';
  return out;
}
export function longTermCpi(rows,latest) {
  const start="1970",ratio=cpiRatio(rows,start,latest);
  if(ratio===null) return "";
  return '<span>'+start+'年 → '+esc(latest)+'年の<a href="'+cpiSource+'" target="_blank" rel="noopener noreferrer">消費者物価指数（全国・総合）</a></span><strong>'+formatRatio(ratio)+'倍</strong>';
}

// Present the observed raw price and its original sales unit. Do not calculate a
// ratio across historical differences in the survey specifications or units.
function observedUnit(p) {
  if (p.c==="1001" && p.unit==="1袋" && /5kg入り/.test(p.spec)) return "5kg";
  if (p.c==="1341" && p.unit==="1パック" && /10個入り/.test(p.spec)) return "10個";
  return p.unit;
}

function riceHalf(p, newest) {
  // A quantity-only conversion, not an assertion that the survey specs match.
  // Never infer a weight for a package whose contents are unspecified.
  return p?.c==="1001" && p.unit==="10kg" && !p.hold &&
    Number.isFinite(p.raw) && p.raw>0 && newest?.raw!=null &&
    observedUnit(newest)==="5kg" ? Math.round(p.raw/2) : null;
}

function historicalCell(p,year,title,previous,newest) {
  if (!p || p.raw==null) return '<td><span class="history-missing">―</span><small>収録なし</small></td>';
  const amount=fmt(p.raw)+"円";
  const unit=observedUnit(p);
  const changed=previous?.raw!=null && observedUnit(previous)!==unit;
  const convertible=changed && riceHalf(previous,p)!==null;
  const cls=changed ? (convertible ? ' class="history-unit-change"' : ' class="history-incomparable"') : "";
  const badge=changed ? '<small class="history-badge">'+(convertible?"単位変更":"比較不可")+'</small>' : "";
  const half=riceHalf(p,newest);
  const conversion=half===null ? "" :
    '<small class="history-conversion">5kg換算<br><b>約'+fmt(half)+'円</b><br>（単純換算）</small>';
  return '<td'+cls+'><small class="history-unit">'+esc(unit)+'あたり'+(p.hold?'・比較保留':'')+'</small><a href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc(title+" "+year+"年 "+amount+" 原統計表")+'">'+esc(amount)+'</a>'+badge+conversion+'</td>';
}

export function historicView(cards, series, cpi, latest) {
  const years=["1980","2000",latest];
  const start=years[0];
  let out='<table class="history-table"><thead><tr><th scope="col">品目</th>'+years.map(t=>'<th scope="col">'+esc(t)+'年</th>').join("")+'</tr></thead><tbody>';
  out+=cards.map(({code,title})=>{
    const rows=series.get(code)||[];
    const points=years.map(t=>rows.find(p=>p.t===t));
    return '<tr><th scope="row">'+esc(title)+'</th>'+points.map((p,i)=>historicalCell(p,years[i],title,points[i-1],points.at(-1))).join("")+'</tr>';
  }).join("");
  out+='<tr class="history-cpi"><th scope="row"><a href="'+cpiSource+'" target="_blank" rel="noopener noreferrer">CPI（全国）</a><small>1980年＝1</small></th>'+
    years.map(t=>{const ratio=cpiRatio(cpi,start,t);return '<td>'+(ratio===null?"―":formatRatio(ratio)+"倍")+'</td>';}).join("")+'</tr>';
  out+='</tbody></table><p class="muted history-note">価格は小売物価統計調査の公表値のままの価格です（各価格から原統計表へ）。米の5kg換算は重量だけの単純換算で、規格差を考慮した比較ではありません。橙色の「比較不可」は販売単位が変わった箇所です。品種・販売方法等も異なるため、ここでは品目の倍率を算出していません。CPIは全国の物価全体の比較です。</p>';
  out+='<details class="guide"><summary>各時点の調査規格</summary>'+cards.map(({code,title})=>{
    const rows=series.get(code)||[];
    return '<h3>'+esc(title)+'</h3>'+years.map(t=>{
      const p=rows.find(x=>x.t===t);
      return '<p><b>'+esc(t)+'年：</b> '+(p&&p.raw!=null?esc(p.name)+"　"+esc(p.spec)+"（"+esc(observedUnit(p))+"あたり）"+(p.hold?"　比較保留："+esc(p.hold):""):"収録なし")+'</p>';
    }).join("");
  }).join("")+'</details>';
  return out;
}

// Keep both date-specific sources, but present the shared wording once.
// In case of any difference or hold, fall back to each original detail panel.
export function sharedComparison(left,right) {
  if(!comparable(left,right)||left.name!==right.name||left.spec!==right.spec||
     left.unit!==right.unit||left.factor!==right.factor) return "";
  const period=p=>dateLabel(p.t)+(p.t.length===4?"平均":"");
  const refs=[left,right].map(p=>'<span><a href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer">'+esc(period(p))+'の出典 ↗</a>'+
    (p.yoy!=null?' <small>'+yoyLabel(p.t)+' '+formatRatio(1+p.yoy/100)+'倍</small>':"")+'</span>').join("");
  return '<div class="info shared-info"><b>調査規格（両時点共通）</b><div>'+esc(sourceSpec(left))+'</div>'+(specLegend(left)?'<small>'+specLegend(left)+'</small>':'')+'<div class="shared-sources">'+refs+'</div></div>';
}
