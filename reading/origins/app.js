'use strict';
const $=id=>document.getElementById(id);
const PAGE_SIZE=25, formatter=new Intl.NumberFormat('ja-JP'), collator=new Intl.Collator('ja',{numeric:true});
const rows=['すべて','あ','か','さ','た','な','は','ま','や','ら','わ','その他'];
const groups=['あいうえおぁぃぅぇぉ','かきくけこがぎぐげご','さしすせそざじずぜぞ','たちつてとだぢづでどっ','なにぬねの','はひふへほばびぶべぼぱぴぷぺぽ','まみむめも','やゆよゃゅょ','らりるれろ','わをん'];
const normalize=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/[\s・･‐–—-]/g,'');
const kanaOf=s=>{const c=normalize(s)[0];const n=c?groups.findIndex(g=>g.includes(c)):-1;return n<0?'その他':rows[n+1]};
let entries=[],filtered=[],page=1,kana='すべて',selectedId='',ready=false;
function el(tag,className,text){const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;}
function populate(select,key){const counts=new Map();for(const e of entries)counts.set(e[key],(counts.get(e[key])||0)+1);for(const [value,count] of [...counts].sort((a,b)=>collator.compare(a[0],b[0]))){const option=el('option','',value+'（'+count+'）');option.value=value;select.append(option);}}
function selectKana(value){kana=value;for(const b of $('kana').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.kana===kana));}
for(const value of rows){const b=el('button','',value);b.type='button';b.dataset.kana=value;b.setAttribute('aria-pressed',String(value===kana));b.addEventListener('click',()=>{selectKana(value);resetPage()});$('kana').append(b);}
function candidate(e,tokens){const hay=$('fulltext').checked?e.search+' '+e.full:e.search;return tokens.every(t=>hay.includes(t));}
function filter(){const tokens=$('query').value.trim().split(/[\s　]+/).map(normalize).filter(Boolean);filtered=entries.filter(e=>(!e.reference||$('references').checked)&&(!$('industry').value||e.industry===$('industry').value)&&(!$('kind').value||e.kind===$('kind').value)&&(kana==='すべて'||e.kana===kana)&&candidate(e,tokens));filtered.sort($('sort').value==='recent'?(a,b)=>b.sortOrder-a.sortOrder||collator.compare(a.yomi||a.name,b.yomi||b.name):(a,b)=>collator.compare(a.yomi||a.name,b.yomi||b.name));if(selectedId&&!filtered.some(e=>e.id===selectedId))selectedId='';}
function safeLink(url,text){try{const u=new URL(url);if(!['https:','http:'].includes(u.protocol))return null;const a=el('a','',text);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a;}catch{return null;}}
function entryCard(e){const card=el('article','entry'+(e.reference?' reference':''));card.id=e.id;const top=el('div','entry-top'),heading=el('div');if(e.yomi)heading.append(el('p','yomi',e.yomi));heading.append(el('h3','entry-title',e.name));top.append(heading);const pin=el('button','pin','個別リンク');pin.type='button';pin.setAttribute('aria-label',e.name+'の個別リンク');pin.addEventListener('click',()=>{const url=new URL(location.href);url.hash='item='+encodeURIComponent(e.id);try{history.replaceState(null,'',url)}catch{};navigator.clipboard?.writeText(url.href).then(()=>{pin.textContent='コピー済み';setTimeout(()=>pin.textContent='個別リンク',1600)}).catch(()=>{pin.textContent='URLを更新しました'});if(!navigator.clipboard)pin.textContent='URLを更新しました'});top.append(pin);card.append(top);
const meta=el('div','meta');for(const x of [e.industry,e.kind])if(x)meta.append(el('span','',x));if(e.reference)meta.append(el('span','reference-label','参考・命名理由未確認'));card.append(meta,el('p','body',e.body));const details=el('details');details.append(el('summary','','出典・確認範囲'));if(e.source)details.append(el('p','',e.source));if(e.evidence)details.append(el('p','','根拠：'+e.evidence));if(e.scope)details.append(el('p','','確認範囲：'+e.scope));if(e.urls.length){const ul=el('ul');e.urls.forEach((u,i)=>{const l=safeLink(u,i===0?'主出典を開く':'補足出典 '+i+' を開く');if(l){const li=el('li');li.append(l);ul.append(li)}});details.append(ul)}else details.append(el('p','','出典URLは未登録です。'));card.append(details);return card;}
function render(){if(!ready)return;filter();const pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));if(selectedId){const n=filtered.findIndex(e=>e.id===selectedId);if(n>=0)page=Math.floor(n/PAGE_SIZE)+1;}page=Math.max(1,Math.min(page,pages));const first=(page-1)*PAGE_SIZE,last=Math.min(page*PAGE_SIZE,filtered.length);$('result-count').textContent=formatter.format(filtered.length)+'件'+(filtered.length?'（'+formatter.format(first+1)+'〜'+formatter.format(last)+'件を表示）':'');const result=$('results');const frag=document.createDocumentFragment();if(filtered.length)for(const e of filtered.slice(first,last))frag.append(entryCard(e));else frag.append(el('div','empty','該当する名称がありません。検索語や絞り込み条件を変えてください。'));result.replaceChildren(frag);$('pagination').hidden=filtered.length<=PAGE_SIZE;$('prev').disabled=page<=1;$('next').disabled=page>=pages;$('page-info').textContent=page+' / '+pages;if(selectedId){const id=selectedId;selectedId='';requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({block:'center'}));}}
function clearHash(){if(location.hash.startsWith('#item='))history.replaceState(null,'',location.pathname+location.search)}
function resetPage(){page=1;selectedId='';clearHash();render();}
function clearFilters(){ $('query').value='';$('industry').value='';$('kind').value='';$('fulltext').checked=false;$('references').checked=false;selectKana('すべて');$('sort').value='kana';}
$('search-form').addEventListener('submit',e=>{e.preventDefault();resetPage()});$('query').addEventListener('input',resetPage);for(const id of ['industry','kind','fulltext','references','sort'])$(id).addEventListener('change',resetPage);
$('clear').addEventListener('click',()=>{clearFilters();resetPage();$('query').focus()});
$('prev').addEventListener('click',()=>{page--;render();$('results-heading').scrollIntoView({block:'start'})});$('next').addEventListener('click',()=>{page++;render();$('results-heading').scrollIntoView({block:'start'})});
$('random').addEventListener('click',()=>{if(!ready||!filtered.length)return;const entry=filtered[Math.floor(Math.random()*filtered.length)];selectedId=entry.id;render();});
function openHash(){const id=new URLSearchParams(location.hash.slice(1)).get('item');if(!id)return;const e=entries.find(x=>x.id===id);if(!e)return;clearFilters();$('references').checked=Boolean(e.reference);selectedId=id;render();}
// Background animation based on the user-provided flowing words sample.
function backgroundNames(items){
 return [...new Set(items.filter(e=>!e.reference).map(e=>e.name).filter(Boolean))];
}
function startWordFlow(items){
 const layer=$('word-flow'),toggle=$('flow-toggle');
 const names=backgroundNames(items);
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const compact=window.matchMedia('(max-width: 600px)');
 let timer=null,active=false,paused=false;
 let order=[],lanes=[],width=0,height=0;
 // The shuffled deck is consumed without replacement. Pending words have
 // been assigned a lane but have not yet entered the visible viewport.
 const pending=new Map();
 function nextName(){
  if(!order.length){
   // Finish the current round (including off-screen words) before reshuffling.
   if(layer.childElementCount||pending.size)return null;
   order=names.slice();
   for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
  }
  return order.pop()??null;
 }
 function recordVisible(){
  if(document.hidden||reduced.matches)return;
  for(const [word] of pending){
   const rect=word.getBoundingClientRect();
   if(rect.left<width&&rect.right>0&&rect.top<height&&rect.bottom>0)pending.delete(word);
  }
 }
 function returnUnseen(word){
  if(pending.has(word)){order.push(pending.get(word));pending.delete(word);}
 }
 const cap=()=>compact.matches?35:65;
 const fontSize=lane=>Math.min(lane.height/1.2,compact.matches?20+Math.random()*32:24+Math.random()*48);
 // Two full-width character advances of the larger neighboring word,
 // with a small allowance for subpixel rounding.
 const gap=(a,b)=>2*Math.max(a,b)+2;
 function createWord(lane,seedRight=null,size=fontSize(lane)){
  if(layer.childElementCount>=cap()||!names.length)return null;
  const name=nextName();
  if(name===null)return null;
  const word=el('span','flow-word',name);
  word.style.top=(lane.center-size*1.1/2)+'px';
  word.style.fontSize=size+'px';
  word.style.opacity=(.40+Math.random()*.35).toFixed(2);
  // Measure the actual rendered text before starting the animation.
  word.style.animationName='none';
  layer.append(word);
  const wordWidth=Math.ceil(word.getBoundingClientRect().width);
  const distance=width+wordWidth;
  const duration=distance/lane.speed;
  const x=seedRight===null?width:seedRight-wordWidth;
  word.style.setProperty('--flow-distance',distance+'px');
  word.style.animationDuration=duration+'s';
  word.style.animationDelay=-(width-x)/lane.speed+'s';
  if(seedRight===null)word.style.animationName='word-flow-left';
  pending.set(word,name);
  word.addEventListener('animationend',()=>{returnUnseen(word);word.remove();},{once:true});
  return {word,x,size};
 }
 function seedLanes(){
  width=layer.clientWidth;height=layer.clientHeight;
  if(!width||!height)return;
  const nominal=compact.matches?58:80;
  const count=Math.max(1,Math.floor(height/nominal));
  const laneHeight=height/count;
  // Each lane has its own constant pixel speed. Different word lengths
  // change traversal time, not speed, so a following word cannot catch up.
  lanes=Array.from({length:count},(_,i)=>({
   height:laneHeight,center:(i+.5)*laneHeight,
   speed:(width+(compact.matches?115:180))/(10+Math.random()*15)*3,
   last:null,lastSize:0,seedRight:width-Math.random()*Math.min(width*.3,180)
  }));
  for(const lane of lanes){lane.seedSize=fontSize(lane);lane.nextSize=fontSize(lane);}
  // Fill lanes in rounds to distribute the initial words across the screen.
  for(let i=0;i<cap()&&lanes.some(l=>l.seedRight>0);i++){
   for(const lane of lanes){
    if(lane.seedRight<=0||layer.childElementCount>=cap())continue;
    const created=createWord(lane,lane.seedRight,lane.seedSize);
    if(!created)continue;
    if(!lane.last){lane.last=created.word;lane.lastSize=created.size;}
    lane.seedSize=fontSize(lane);
    lane.seedRight=created.x-gap(created.size,lane.seedSize);
   }
  }
  // Start all seeded words in a single style update so synchronous width
  // measurements cannot stagger their animation clocks.
  for(const word of layer.children)word.style.animationName='word-flow-left';
 }
 function stop(checkVisible=true){
  active=false;
  if(timer!==null){clearTimeout(timer);timer=null;}
  // Keep already displayed names consumed. Requeue only those not yet visible.
  if(checkVisible)recordVisible();
  for(const word of [...pending.keys()])returnUnseen(word);
  layer.replaceChildren();
  lanes=[];
 }
 function loop(){
  if(!active)return;
  recordVisible();
  for(const lane of lanes){
   if(layer.childElementCount>=cap())break;
   // Check the actual trailing edge; a new word may enter only with a gap.
   if(lane.last?.isConnected&&lane.last.getBoundingClientRect().right>width-gap(lane.lastSize,lane.nextSize))continue;
   const created=createWord(lane,null,lane.nextSize);
   if(created){lane.last=created.word;lane.lastSize=created.size;lane.nextSize=fontSize(lane);}
  }
  timer=setTimeout(loop,60);
 }
 function update(){
  const available=names.length>0&&!reduced.matches;
  toggle.hidden=!available;
  toggle.textContent=paused?'背景の文字を再開':'背景の文字を停止';
  toggle.setAttribute('aria-pressed',String(paused));
  if(!available||paused||document.hidden){stop();return;}
  if(active)return;
  active=true;
  seedLanes();
  recordVisible();
  // Let initial animation positions settle before checking the trailing edge.
  timer=setTimeout(loop,60);
 }
 function resize(){
  if(!active||width===layer.clientWidth&&height===layer.clientHeight)return;
  // Geometry has already changed; trust the last visible check, not the new viewport.
  stop(false);update();
 }
 toggle.addEventListener('click',()=>{paused=!paused;update();});
 if(reduced.addEventListener)reduced.addEventListener('change',update);
 else reduced.addListener(update);
 document.addEventListener('visibilitychange',update);
 window.addEventListener('resize',resize);
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe(layer);
 update();
}
async function load(){try{const response=await fetch('manifest.json',{cache:'no-store'});if(!response.ok)throw Error('manifest');const m=await response.json();const parts=await Promise.all(m.parts.map(async part=>{const r=await fetch(part,{cache:'no-store'});if(!r.ok)throw Error('part');return r.json()}));entries=parts.flat().map(e=>({...e,kana:kanaOf(e.yomi||e.name),search:[e.name,e.yomi,e.aliases].map(normalize).join(' '),full:[e.body,e.industry,e.kind].map(normalize).join(' ')}));if(entries.length!==m.total||new Set(entries.map(e=>e.id)).size!==entries.length)throw Error('count');$('total').textContent=formatter.format(m.total);$('version').textContent='v'+m.version;$('updated').textContent='更新日 '+m.updated;try{startWordFlow(entries);}catch(error){console.warn('背景アニメーションを開始できませんでした',error);}populate($('industry'),'industry');populate($('kind'),'kind');ready=true;render();openHash();window.addEventListener('hashchange',openHash);}catch(error){$('result-count').textContent='データを読み込めませんでした。';const b=el('button','secondary','再読み込み');b.addEventListener('click',()=>location.reload());$('results').append(b);$('pagination').hidden=true;console.error(error);}}
load();
