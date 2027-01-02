import {esc,formatRatio} from "./charts.js?v=1.1.0";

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
const fmt = n => new Intl.NumberFormat("ja-JP",{maximumFractionDigits:4}).format(n);
const dlabel=(date,kind="")=>{
  const [y,m,d]=date.split("-");
  return y+(m?"年"+Number(m)+"月":"")+(d?Number(d)+"日":"")+(m?"":kind.includes("年度")?"年度":"年");
};
const serial=t=>{
  const [y,m,d]=t.split("-").map(Number);
  return y+(m?(m-1)/12:0)+(d?(d-1)/366:0);
};
const groupOrder=["交通","光熱・住居","通信・郵便","教育","医療・制度","旅行・娯楽","参考指標"];
const sourceLink=(data,p)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(data.sources[p[3]])+'">出典 ↗</a>';
const select=(id,label,opts,value)=>'<label>'+esc(label)+'<select id="'+id+'">'+opts.map(([v,l])=>'<option value="'+esc(v)+'"'+(v===value?' selected':'')+'>'+esc(l)+'</option>').join("")+'</select></label>';
const money=(s,n)=>fmt(n)+(s.unit.startsWith("円")?"円":s.unit==="％"?"％":s.unit==="万人"?"万人":"");
const label=(s,p)=>dlabel(p[0],s.kind)+(p[5]?"（参考・暫定）":"");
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
  const ymin=Math.min(0,...ys), max=Math.max(0,...ys);
  const span=max-ymin||1;
  const ypad=Math.max(span*.07,0.01), ymax=max+ypad;
  const x=p=>xmin===xmax?(L+w-R)/2:L+(serial(p[0])-xmin)/(xmax-xmin)*(w-L-R);
  const y=v=>T+(ymax-v)/(ymax-ymin)*(h-T-B);
  const nice=v=>new Intl.NumberFormat("ja-JP",{maximumFractionDigits:2,notation:Math.abs(v)>99999?"compact":"standard"}).format(v);
  const grid=Array.from({length:5},(_,i)=>{
    const tick=ymin+(max-ymin)*i/4, yy=y(tick);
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
  const nt=w<500?3:5, ticks=[];
  for(let i=0;i<nt;i++){
    const p=points[Math.round((points.length-1)*i/(nt-1))];
    if(!ticks.includes(p))ticks.push(p);
  }
  return '<svg class="living-plot" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(s.title+"の推移")+'"><g font-size="11" fill="#4c677c">'+grid+ticks.map(p=>'<text x="'+Math.min(w-25,Math.max(26,x(p)))+'" y="'+(h-9)+'" text-anchor="middle">'+esc(p[0].length===4?dlabel(p[0],s.kind):p[0].slice(0,7))+'</text>').join("")+'</g>'+paths+circles+'</svg>';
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
    '<div class="delta '+(b[1]>=a[1]?'rise':'fall')+'"><b>'+esc(money(series,b[1]-a[1]))+' の差</b><strong>'+formatRatio(b[1]/a[1])+'倍</strong><span> '+esc(series.unit)+'</span></div>':
    '<p class="warning">'+(series.unit==="％"?"金利は倍率でなく利回りそのものを表示します。":"対象・規格・時点の定義が異なるか、参考値のため、単純な倍率は表示しません。")+'</p>';
  const card=p=>'<div class="info"><b>'+esc(label(series,p))+'</b><p><strong>'+esc(money(series,p[1]))+'</strong> / '+esc(series.unit)+'</p>'+ (p[4]?'<p class="muted">'+esc(p[4])+'</p>':'')+sourceLink(data,p)+'</div>';
  const max=Math.max(1,Math.abs(a[1]),Math.abs(b[1]));
  const visual=a[1]>=0&&b[1]>=0&&series.unit!=="％"?'<div class="bars"><div class="muted">収録値の比較（0を起点）</div>'+[[a,0],[b,1]].map(([p,i])=>'<div class="bar"><b>'+esc(label(series,p))+'</b><div><i style="width:'+100*p[1]/max+'%;background:var(--c'+i+')"></i></div><strong>'+esc(money(series,p[1]))+'</strong></div>').join("")+'</div>':'';
  const hdr=options.categoryMenu?'':'<div class="controls living-controls">'+select("livingGroup","分類",groups.map(g=>[g,g]),st.group)+select("livingId","料金・指標",found.map(s=>[s.id,s.title+"（"+s.points[0][0].slice(0,4)+"〜"+s.points.at(-1)[0].slice(0,4)+"）"]),st.id)+'</div>';
  let html='<div class="living-heading"><h2>'+esc(series.title)+'</h2><p class="muted">'+esc(series.area+"　｜　"+series.kind+"　｜　"+series.unit)+'</p></div><p class="living-note">'+esc(series.note)+'</p>';
  html+='<div class="controls two">'+select("livingLeft","比較元",opts,st.left)+select("livingRight","比較先",opts,st.right)+'</div>'+stats+visual+'<div class="two">'+card(a)+card(b)+'</div>';
  html+='<h3>収録値の推移</h3><div class="chips">'+range.map(([v,l])=>'<button type="button" data-living-range="'+v+'" aria-pressed="'+((st.range||"all")===v)+'">'+l+'</button>').join("")+'</div>';
  if(visible.length) html+=plot(series,visible,width,st.right);
  html+='<div class="legend">● 確認した数値　<span style="color:#b07318">● 参考・暫定</span>　線の切れ目は比較条件の変更、参考・暫定値等。破線は観測点間の期間が空いています（補間値なし）。</div>';
  html+='<details class="guide living-data"><summary>この系列の数値と出典（'+pts.length+'件）</summary><div class="living-table"><table><thead><tr><th>時点</th><th>収録値</th><th>補足・出典</th></tr></thead><tbody>'+pts.map(p=>'<tr><td>'+esc(label(series,p))+'</td><td>'+esc(money(series,p[1]))+'</td><td>'+esc(p[4])+' '+sourceLink(data,p)+'</td></tr>').join("")+'</tbody></table></div></details>';
  html+='<p class="muted">調査日 '+esc(data.updated)+'　'+esc(data.sourceNote)+'</p>';
  return {selectors:hdr,html};
}
