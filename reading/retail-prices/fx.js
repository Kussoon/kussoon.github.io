import { line, fmt, dateLabel, comparable, esc, formatRatio } from "./charts.js?v=1.1.1";
import {longPriceContext,nominalComparison} from "./price-menu.js?v=1.1.1";

const time = t => t.length === 4 ? +t : +t.slice(0,4)*12 + Number(t.slice(5))-1;
const ratio = n => n == null ? "比較不可" : formatRatio(n)+"倍";
function asRows(values, key, unit) {
  return values.map(([t,v]) => ({t, raw:v, val:v, id:key, c:key, a:"ref", unit, target:unit, hold:""}));
}
export function fxRows(data, freq) {
  return asRows(data[freq], "fx-"+freq, "円／米ドル");
}
export function fxIndex(rows, base) {
  const b=rows.find(p=>p.t===base)?.val;
  return rows.map(p=>({...p,y:b>0?p.val/b:null}));
}
export function commodityIndex(rows,base,latest="2025"){
  const b=rows.find(p=>p.t===base),context=longPriceContext(rows,latest);
  return rows.map(p=>({...p,y:nominalComparison(context,b,p)?.ratio??null}));
}
export function converted(values, fx, freq, divisor=1) {
  const rates=new Map(fx.monthly);
  const month=values.flatMap(([t,v])=>rates.has(t)?[[t,v*rates.get(t)/divisor]]:[]);
  if(freq==="monthly") return month;
  const years=new Map();
  for(const [t,v] of month) {
    const y=t.slice(0,4);
    if(!years.has(y))years.set(y,[]);
    years.get(y).push(v);
  }
  return [...years].filter(([y,v])=>v.length===12).map(([y,v])=>[y,v.reduce((a,b)=>a+b,0)/12]);
}
export function wageRows(data, freq) {
  return data[freq] || [];
}
const descriptions={
  fx:"米国連邦準備制度理事会（FRB）・FRED",
  oil:"米国エネルギー情報局（EIA）・WTI現物価格",
  wage:"東京都 毎月勤労統計調査地方調査・年報",
  tuition:"文部科学省 私立大学の初年度学生納付金等の推移"
};
const urls={
  oil:"https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=RWTC&f=M",
  wage:"https://www.toukei.metro.tokyo.lg.jp/maikin/mk-index.htm",
  tuition:"https://www.mext.go.jp/content/20251226-mxt_sigakujo-000046463_4.pdf",
  cpi:"https://www.e-stat.go.jp/stat-search/files?stat_infid=000040482829"
};
export function fxView({data,refs,rows,st,select,btn,width,name,city,latest="2025"}) {
  const rates=fxRows(data,st.freq);
  const context=longPriceContext(rows,latest);
  const series=[
    {key:"product",i:0,label:name+"（"+city+"）",rows},
    {key:"fx",i:4,label:"ドルの対円価値",unit:"円／米ドル",rows:rates,url:data.urls[st.freq]},
    {key:"oil",i:1,label:"原油（WTI・円換算）",unit:"円／バレル",rows:asRows(converted(refs.oil,data,st.freq),"oil","円／バレル"),url:urls.oil},
    {key:"wage",i:2,label:"東京都平均賃金（賞与含む）",unit:"円／月",rows:asRows(wageRows(refs.wage,st.freq),"wage","円／月"),url:urls.wage},
    {key:"tuition",i:5,label:"私立大学授業料（全国）",unit:"円／年度",rows:asRows(refs.tuition[st.freq]||[],"tuition","円／年度"),url:urls.tuition},
    {key:"cpi",i:6,label:"消費者物価指数（全国総合）",unit:"指数（2025年＝100）",rows:asRows(refs.cpi?.[st.freq]||[],"cpi","指数"),url:urls.cpi}
  ].filter(g=>{
    if(st.freq!=="annual")return true;
    if(g.key==="product")return !!nominalComparison(context,context?.year2000,context?.now);
    return g.rows.some(p=>p.t==="2000"&&p.raw>0)&&g.rows.some(p=>p.t===latest&&p.raw>0);
  });
  const all=[...new Set(series.flatMap(g=>g.rows.filter(p=>p.raw!=null).map(p=>p.t)))].sort();
  const first=all[0],end=all.at(-1);
  let lo=first,hi=end;
  if(st.period==="start")lo=all.find(t=>t>=(st.freq==="annual"?"2000":"2000-01"))||first;
  else if(st.period==="custom"){lo=all.includes(st.from)?st.from:first;hi=all.includes(st.to)?st.to:end;}
  else if(st.period!=="all"){const span=+st.period*(st.freq==="annual"?1:12);lo=all.find(t=>time(t)>time(hi)-span)||first;}
  st.from=lo;st.to=hi;
  const ranges=[["start","2000年～最近"],["1","直近1年"],["5","5年"],["10","10年"],["20","20年"],["30","30年"],["all","全期間"],["custom","期間指定"]];
  let html='<h2>物価と参考指標</h2><p class="muted">基準時点を1.00倍として比較します。ドルの対円価値は1米ドルあたりの円で、円安ほど大きくなります。原油は円換算です。平均賃金は東京都全域、私立大学授業料は全国の値です。品目は同じ量の公表価格の参考倍率で、規格の変更箇所は線を分割します。</p><div class="chips">'+ranges.map(([k,s])=>btn('data-period="'+k+'"',s,'aria-pressed="'+(st.period===k)+'"')).join("")+'</div>';
  const options=all.map(t=>[t,dateLabel(t)]);
  if(st.period==="custom")html+='<div class="controls two">'+select("from","開始",options,lo)+select("to","終了",options,hi)+'</div>';
  if(lo>hi)return {html:html+"<p>終了を開始以降にしてください。</p>",visible:[]};
  const visible=all.filter(t=>t>=lo&&t<=hi);
  const enabled=series.filter(g=>g.key==="product"?st.fxShow:g.rows.length>0&&!st.refHidden.has(g.key));
  const baseOptions=visible.map(t=>[t,dateLabel(t)]);
  if(!visible.includes(st.base))st.base=visible.includes("2000")?"2000":visible[0];
  if(!visible.includes(st.point))st.point=visible.at(-1);
  html+='<div class="controls two">'+select("base","基準時点",baseOptions,st.base)+select("point","詳細を見る時点",baseOptions,st.point)+'</div>';
  html+='<fieldset class="ref-legend"><legend>表示する指標</legend>'+series.map(g=>'<label style="color:var(--c'+g.i+')"><input type="checkbox" '+(g.key==="product"?'id="fxShow"':'data-ref="'+g.key+'"')+' '+(enabled.includes(g)?'checked':'')+(!g.rows.length&&g.key!=="product"?' disabled':'')+'> '+esc(g.label)+(!g.rows.length&&g.key!=="product"?'（年別のみ）':'')+'</label>').join("")+'</fieldset>';
  const groups=enabled.map(g=>({...g,plot:(g.key==="product"?commodityIndex(g.rows,st.base,latest):fxIndex(g.rows,st.base)).filter(p=>p.t>=lo&&p.t<=hi)}));
  const drawn=groups.filter(g=>g.plot.some(p=>p.y!=null));
  html+='<h3>'+dateLabel(st.base)+'＝1.00倍</h3>';
  if(drawn.length)html+=line(drawn,visible,"index",st.point,width);
  else html+='<p>この基準時点には比較できる数値がありません。</p>';
  const unavailable=groups.filter(g=>!drawn.includes(g));
  if(unavailable.length)html+='<p class="warning">基準時点に比較可能な数値がない指標：'+unavailable.map(g=>esc(g.label)).join("・")+'。基準時点を変更してください。</p>';
  html+='<h3>'+dateLabel(st.point)+'の詳細</h3><div class="two">'+groups.map(g=>{
    const p=g.rows.find(p=>p.t===st.point),b=g.rows.find(p=>p.t===st.base),ip=g.plot.find(p=>p.t===st.point);
    const value=p?.raw!=null?fmt(g.key==="product"?p.val:p.raw)+' '+esc(g.unit||("円／"+p.target)):"収録なし";
    const before=b?.raw!=null?fmt(g.key==="product"?b.val:b.raw)+' '+esc(g.unit||("円／"+b.target)):"収録なし";
    const url=(g.key==="wage"?refs.wageSources[st.point]:null)||g.url||p?.url;
    const baseUrl=(g.key==="wage"?refs.wageSources[st.base]:null)||g.url||b?.url;
    const link=(u,label)=>u?' <a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>':"";
    const sources=baseUrl&&baseUrl!==url?link(baseUrl,"基準年の出典")+link(url,"比較年の出典"):link(url,"出典");
    return '<div class="info"><b style="color:var(--c'+g.i+')">'+esc(g.label)+'</b><p><strong>'+ratio(ip?.y)+'</strong></p><p>'+before+' → '+value+'</p>'+(g.key==="wage"?'1人当たり月平均の額面給与（賞与・残業代含む）。':g.key==="tuition"?'初年度の授業料のみ。入学料等は含まない。':"")+sources+'</div>';
  }).join("")+'</div>';
  html+='<details class="guide"><summary>参考指標の定義・出典</summary><p>為替：'+descriptions.fx+'（'+(st.freq==="annual"?"AEXJPUS 公表年平均":"EXJPUS 月中平均")+'）。</p><p>原油：'+descriptions.oil+'。ドル建て月平均×ドル円月平均の概算。年平均は12か月がそろった年の月別換算額の単純平均です。国内の小売価格や日次円換算の平均とは異なります。</p><p>平均賃金：'+descriptions.wage+'。1998～2025年の確認できた年、東京都全域、事業所規模5人以上、調査産業計・常用労働者（パートタイムを含む）の現金給与総額の1人当たり月平均。賞与・残業代を含む額面で、調査対象の構成変化もあるため公式賃金指数とは異なります。月別は未収録。</p><p>授業料：'+descriptions.tuition+'。1975～2025年度、全国の私立大学入学者に係る初年度授業料平均（定員1人当たり）。入学料・施設整備費等を除きます。2022・2024年度は原表に値がなく補完しません。年別グラフの暦年と年度は対応する年番号で表示します。</p><p>CPI：総務省統計局の2025年基準全国総合接続指数、1970～2025年。全国2026年年平均は未公表。</p><p>賃金の追加確認：2027年1月2日。欠測年は補間しません。参考指標と物価の推移が一致しても因果関係は示しません。商品の倍率は同じ品目・量の公表価格の参考比較で、調査規格の変更箇所は線をつなぎません。</p></details>';
  return {html,visible};
}
