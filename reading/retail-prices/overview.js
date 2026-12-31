import { esc, fmt, dateLabel, comparable } from "./charts.js";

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
  return lead+"。"+name+"は"+first.ratio.toFixed(2)+"倍。";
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
  return '<span>同じ期間の<a href="'+cpiSource+'" target="_blank" rel="noopener noreferrer">消費者物価指数（全国・総合）</a></span><strong>'+ratio.toFixed(2)+'倍</strong>';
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
  return '<td'+cls+'><a href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc(title+" "+year+"年 "+amount+" 原統計表")+'">'+esc(amount)+'</a><small class="history-unit">'+esc(unit)+'あたり'+(p.hold?'・比較保留':'')+'</small>'+badge+conversion+'</td>';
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
    years.map(t=>{const ratio=cpiRatio(cpi,start,t);return '<td>'+(ratio===null?"―":ratio.toFixed(2)+"倍")+'</td>';}).join("")+'</tr>';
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
  const refs=[left,right].map(p=>'<span><a href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer">'+esc(period(p))+'の統計表 ↗</a>'+
    (p.yoy!=null?' <small>前年同月比 '+(1+p.yoy/100).toFixed(2)+'倍</small>':"")+'</span>').join("");
  return '<div class="info shared-info"><b>調査規格（両時点共通）</b><div>'+esc(left.name)+'　'+esc(left.spec)+'</div><div class="shared-sources">'+refs+'</div></div>';
}
