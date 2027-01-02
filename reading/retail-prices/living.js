import {esc,formatRatio,dateLabel,displayProse,displayUnit} from "./charts.js?v=1.1.2";

// Displayed observations retain their frequency, source, and comparison segment.
// A missing period is not substituted with the nearest date.
export function canCompare(series,a,b) {
  if(!(series.compare && a && b && !a[5] && !b[5] && a[1]>0 && Number.isFinite(b[1])))return false;
  if(a[2]===b[2])return true;
  // The national tuition benchmark was a uniform amount before 2004 and
  // a national standard thereafter. The two dated tariff observations
  // compare those government-set amounts, not fees at every university.
  // The adult one-day passport's fixed price is both its minimum and maximum
  // before variable pricing. Compare only that same defined bound, not
  // a mean, attendance-weighted value, or a particular day.
  const pair=new Set([a[2],b[2]]);
  if(series.id==="uni-national-university-tuition"&&series.unit==="円／年度")
    return pair.has("国立大学学部新入生の年額")&&pair.has("国立大学学部授業料標準額");
  if(["disney-下限","disney-上限"].includes(series.id)&&series.unit==="円／大人1日")
    return pair.has("年末時点の定価")&&pair.has("年末時点の設定価格帯");
  // Compare fixed consumer examples across specifically reviewed tariff
  // changes; never permit arbitrary connecting segments.
  if(series.id==="rail"&&series.unit==="円／片道")
    return pair.has("旧国鉄最低運賃")&&pair.has("main");
  if(series.id==="air-jal-tokyo-osaka"&&series.unit==="円／人・片道")
    return pair.has("旧普通運賃")&&pair.has("フレックス普通席タイプA");
  if(series.id==="yupack-fixed-parcel"&&series.unit==="円／個")
    return pair.has("市内重量制")&&pair.has("サイズ制60サイズ");
  if(series.id==="parcel-yamato-fixed"&&series.unit==="円／個")
    return pair.has("同一区域内の100cm・10kg")&&pair.has("同一都道府県内100サイズ");
  return false;
}
export const livingNumber = n => new Intl.NumberFormat("ja-JP",{maximumFractionDigits:4}).format(n);
export const livingSuffix = s => s.unit.startsWith("円")?"円":s.unit==="％"?"％":s.unit==="万人"?"万人":"";
// Normalize units only in the UI: the source/comparison keys remain intact.
export function livingUnit(s,p){
  if(s.id==="post-letter25_fixed_jpy"&&p)return p[0]>="2024"?"50g以下・1通":"25g以下・1通";
  if(s.unit==="％")return "年率";
  if(s.unit==="万人")return "";
  const u=s.unit.startsWith("円／")?s.unit.slice(2):s.unit;
  return displayUnit(u);
}
export function livingArea(s){
  return s.id.startsWith("disney-")&&s.id!=="disney-day"?"":displayProse(s.area);
}
export function livingNote(s){
  // These series used to share group-level notes. Present only the conditions
  // applicable to the selected series (including in the headline sources).
  const notes={
    "uni-national-university-tuition":"入学金・施設費を除く。2004年度以降は国が定める標準額（実際の授業料は大学により異なる）。未調査年は補いません。",
    "uni-private-university-tuition":"入学金・施設費は含みません。全国の学部新入生の授業料を入学定員で加重平均した額です。未調査年は補いません。",
    "post-ordinary_postcard_jpy":"通常はがき1通の国内郵便料金を各年末時点で比較しています。",
    "bath-tokyo":"一般公衆浴場の公定上限額です。サウナなどは別料金です。東京都の1988年以前の価格は東京都浴場組合の記録で補足しています。",
    "nhk-satellite_color_or_satellite_monthly_jpy":"衛星契約の通常期払いの月額換算。1989年の系列開始時から口座振替の料金で、2023年10月以降は支払方法による料金の違いがありません。年払い割引は含みません。",
    "disney-下限":"2020年までは定価、2021年以降は年末時点の設定価格帯の下限。年平均や年間最安値ではありません。施設内容は時代により異なります。",
    "disney-上限":"2020年までは定価、2021年以降は年末時点の設定価格帯の上限。年平均や年間最高値ではありません。施設内容は時代により異なります。"
  };
  let note=notes[s.id]??s.note;
  if(s.id==="cpi-national_all_items")note=note.replace(/東京2026年は速報、確報とは区別。|1962年以前の地域定義等にも注意。/g,"");
  return displayProse(note);
}
export function livingPointNote(s,p){
  let note=p[4]||"";
  if(s.id==="parcel-yamato-fixed")note=note.replaceAll("3辺合計1m以内","3辺合計100cm以内");
  if(s.id==="yupack-fixed-parcel")note=note.replace(/当時の上限 (\d+)kg/g,"重量上限：$1kg");
  if(s.id.startsWith("nhk-"))note=note.replace("当時の適用期：","適用時点：").replace(/適用時点：(\d{4})$/,"適用時点：$1年");
  return displayProse(note);
}
export function livingKind(s){
  // State the common measurement basis, without implying every historic
  // point was recorded on the latest research date.
  return displayProse(s.kind.replace(/^年末（\d{4}年\d+月\d+日）$/,"年末料金"));
}
const serial=t=>{
  const [y,m,d]=t.split("-").map(Number);
  return y+(m?(m-1)/12:0)+(d?(d-1)/366:0);
};
const groupOrder=["交通","光熱・住居","通信・郵便","教育","医療・制度","旅行・娯楽","参考指標"];
const sourceLink=(data,p)=>{
  const u=data.sources[p[3]];
  let links='<a target="_blank" rel="noopener noreferrer" href="'+esc(u)+'">出典 ↗</a>';
  // Keep the dated media rate book as evidence; offer the separately verified
  // official order guide when that PDF is unavailable.
  if(u==="https://adv.asahi.com/mb/english/pdf/RB2026_0326.pdf#page=3")
    links+='　<a target="_blank" rel="noopener noreferrer" href="https://info.asahi.com/order-guide/">公式購読案内 ↗</a>';
  return links;
};
const select=(id,label,opts,value)=>'<label>'+esc(label)+'<select id="'+id+'">'+opts.map(([v,l])=>'<option value="'+esc(v)+'"'+(v===value?' selected':'')+'>'+esc(l)+'</option>').join("")+'</select></label>';
const money=(s,n)=>livingNumber(n)+livingSuffix(s);
const label=(s,p)=>dateLabel(p[0],s.kind)+(p[5]?"（参考・暫定）":"");
export function chooseDefaults(s) {
  const latest=s.points.at(-1);
  const comparable=s.points.filter(p=>canCompare(s,p,latest));
  const left=(s.id==="uni-national-university-tuition"?comparable.find(p=>p[0]==="1970"):null)||comparable.find(p=>+p[0].slice(0,4)<=2000&&p[0]!==latest[0])||comparable[0]||s.points[0];
  return [left[0],latest[0]];
}
export function plot(s, points, width, selected) {
  const w=Math.max(292,Math.floor(width||640)), h=w<500?215:300, L=w<500?60:82,R=12,T=16,B=35;
  const xmin=serial(points[0][0]),xmax=serial(points.at(-1)[0]);
  const ys=points.map(p=>p[1]);
  let ymin=Math.min(0,...ys), max=Math.max(0,...ys);
  const percent=s.unit==="％";
  let gridValues;
  if(percent){
    // Axis ticks are guide marks, not observations. Use round intervals
    // and the same percent symbol as the exact values in cards/tooltips.
    const step=(max-ymin||1)/4,mag=10**Math.floor(Math.log10(step));
    const inc=[1,2,2.5,5,10].find(n=>n*mag>=step)*mag;
    const first=Math.floor(ymin/inc),last=Math.max(first+1,Math.ceil(max/inc));
    ymin=first*inc;max=last*inc;
    gridValues=Array.from({length:last-first+1},(_,i)=>(first+i)*inc);
  }else gridValues=Array.from({length:5},(_,i)=>ymin+(max-ymin)*i/4);
  const span=max-ymin||1;
  const ypad=Math.max(span*.07,0.01), ymax=max+ypad;
  const x=p=>xmin===xmax?(L+w-R)/2:L+(serial(p[0])-xmin)/(xmax-xmin)*(w-L-R);
  const y=v=>T+(ymax-v)/(ymax-ymin)*(h-T-B);
  const nice=v=>new Intl.NumberFormat("ja-JP",{maximumFractionDigits:percent?3:2,notation:Math.abs(v)>99999?"compact":"standard"}).format(v)+(percent?livingSuffix(s):"");
  const grid=gridValues.map(tick=>{
    const yy=y(tick);
    return '<line x1="'+L+'" y1="'+yy+'" x2="'+(w-R)+'" y2="'+yy+'" stroke="#d7e6ed" stroke-dasharray="3 4"/><text x="'+(L-6)+'" y="'+(yy+4)+'" text-anchor="end">'+esc(nice(tick))+'</text>';
  }).join("");
  let paths="",prev;
  for(const p of points){
    if(prev && prev[2]===p[2] && !prev[5] && !p[5] ){
      const gap=serial(p[0])-serial(prev[0]), regular=p[0].length===4?gap<=1.01:gap<=0.1;
      // Dashed lines link observations only; no interpolated prices are made selectable.
      paths+='<path d="M'+x(prev)+' '+y(prev[1])+'L'+x(p)+' '+y(p[1])+'" fill="none" stroke="#246c9a" stroke-width="2"'+(regular?'':' stroke-dasharray="4 4"')+'/>';
    }
    prev=p;
  }
  const circles=points.map(p=>{
    let chosen=p[0]===selected;
    return '<circle cx="'+x(p)+'" cy="'+y(p[1])+'" r="'+(chosen?5:points.length>120?1.9:3)+'" fill="'+(p[5]?"#b07318":"#246c9a")+'"'+(chosen?' stroke="#142f46" stroke-width="2"':'')+' data-living-date="'+esc(p[0])+'"><title>'+esc(label(s,p)+" "+money(s,p[1]))+'</title></circle>';
  }).join("");
  const tickWidth=Math.max(...points.map(p=>dateLabel(p[0],s.kind).length))*11+12;
  const nt=Math.min(5,Math.max(2,Math.floor((w-L-R)/tickWidth)+1)), ticks=[];
  for(let i=0;i<nt;i++){
    const p=points[Math.round((points.length-1)*i/(nt-1))];
    if(!ticks.includes(p))ticks.push(p);
  }
  return '<svg class="living-plot" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(s.title+"の推移")+'"><g font-size="11" fill="#4c677c">'+grid+ticks.map((p,i)=>'<text x="'+x(p)+'" y="'+(h-9)+'" text-anchor="'+(ticks.length===1?"middle":i===0?"start":i===ticks.length-1?"end":"middle")+'">'+esc(dateLabel(p[0],s.kind))+'</text>').join("")+'</g>'+paths+circles+'</svg>';
}
export function livingView(data,st,width,options={}) {
  const groups=groupOrder.filter(g=>data.series.some(s=>s.group===g));
  if(!groups.includes(st.group))st.group=groups[0];
  const found=data.series.filter(s=>s.group===st.group);
  let series=found.find(s=>s.id===st.id)||found[0];
  if(st.id!==series.id||!series.points.some(p=>p[0]===st.left)||!series.points.some(p=>p[0]===st.right)){
    st.id=series.id;[st.left,st.right]=chooseDefaults(series);st.range="all";
  }
  const pts=series.points;
  const a=pts.find(p=>p[0]===st.left),b=pts.find(p=>p[0]===st.right);
  const opts=pts.map(p=>[p[0],label(series,p)]);
  const range=[["all","全期間"],["30","30年"],["10","10年"],["5","5年"]];
  const last=serial(pts.at(-1)[0]);
  const visible=st.range==="all"?pts:pts.filter(p=>serial(p[0])>=last-Number(st.range||30));
  const stats=canCompare(series,a,b)?
    '<div class="delta '+(b[1]>=a[1]?'rise':'fall')+'"><b>'+esc(money(series,b[1]-a[1]))+' の差</b><strong>'+formatRatio(b[1]/a[1])+'倍</strong>'+(livingUnit(series)?'<span> '+esc(livingUnit(series))+'</span>':'')+'</div>':
    '<p class="warning">'+(series.unit==="％"?"金利は倍率ではなく利回り（％）で表示します。グラフの目盛りは読みやすい間隔とし、各年の値はグラフの点や比較欄で確認できます。":"対象・規格・時点の定義が異なるか、参考値のため、単純な倍率は表示しません。")+'</p>';
  const card=p=>{
    const unit=series.unit==="％"?"":livingUnit(series,p);
    return '<div class="info"><b>'+esc(label(series,p))+'</b><p><strong>'+esc(money(series,p[1]))+'</strong>'+(unit?' / '+esc(unit):'')+'</p>'+(p[4]?'<p class="muted">'+esc(livingPointNote(series,p))+'</p>':'')+sourceLink(data,p)+'</div>';
  };
  const max=Math.max(1,Math.abs(a[1]),Math.abs(b[1]));
  const visual=a[1]>=0&&b[1]>=0&&series.unit!=="％"?'<div class="bars"><div class="muted">収録値の比較（0を起点）</div>'+[[a,0],[b,1]].map(([p,i])=>'<div class="bar"><b>'+esc(label(series,p))+'</b><div><i style="width:'+100*p[1]/max+'%;background:var(--c'+i+')"></i></div><strong>'+esc(money(series,p[1]))+'</strong></div>').join("")+'</div>':'';
  const hdr=options.categoryMenu?'':'<div class="controls living-controls">'+select("livingGroup","分類",groups.map(g=>[g,g]),st.group)+select("livingId","料金・指標",found.map(s=>[s.id,s.title+"（"+s.points[0][0].slice(0,4)+"～"+s.points.at(-1)[0].slice(0,4)+"年）"]),st.id)+'</div>';
  let html='<div class="living-heading"><h2>'+esc(series.title)+'</h2><p class="muted">'+esc([livingArea(series),livingKind(series),livingUnit(series)].filter(Boolean).join("　｜　"))+'</p></div><p class="living-note">'+esc(livingNote(series))+'</p>';
  html+='<div class="controls two">'+select("livingLeft","比較元",opts,st.left)+select("livingRight","比較先",opts,st.right)+'</div>'+stats+visual+'<div class="two">'+card(a)+card(b)+'</div>';
  html+='<h3>収録値の推移</h3><div class="chips">'+range.map(([v,l])=>'<button type="button" data-living-range="'+v+'" aria-pressed="'+((st.range||"all")===v)+'">'+l+'</button>').join("")+'</div>';
  if(visible.length) html+=plot(series,visible,width,st.right);
  html+='<div class="legend">● 確認した数値　<span style="color:#b07318">● 参考・暫定</span>　線の切れ目は比較条件の変更、参考・暫定値等。破線は観測点間の期間が空いています（補間値なし）。</div>';
  html+='<details class="guide living-data"><summary>この系列の数値と出典（'+pts.length+'件）</summary><div class="living-table"><table><thead><tr><th>時点</th><th>収録値</th><th>補足・出典</th></tr></thead><tbody>'+pts.map(p=>'<tr><td>'+esc(label(series,p))+'</td><td>'+esc(money(series,p[1]))+'</td><td>'+esc(livingPointNote(series,p))+' '+sourceLink(data,p)+'</td></tr>').join("")+'</tbody></table></div></details>';
  html+='<p class="muted">料金・指標の調査更新：'+esc(dateLabel(data.updated))+'　'+esc(data.sourceNote)+'</p>';
  return {selectors:hdr,html};
}
