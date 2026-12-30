'use strict';
(() => {
 const $=id=>document.getElementById(id), svg=$('map'),stage=$('map-stage'),pins=$('pins'),shapeLayer=$('map-shapes'),ann=$('map-annotations'),leaders=$('leaders');
 const NS='http://www.w3.org/2000/svg';
 const regionCodes={all:null,hokkaido:['01'],tohoku:['02','03','04','05','06','07'],kanto:['08','09','10','11','12','13','14'],chubu:['15','16','17','18','19','20','21','22','23','24'],kinki:['25','26','27','28','29','30'],chugoku:['31','32','33','34','35'],shikoku:['36','37','38','39'],kyushu:['40','41','42','43','44','45','46','47']};
 const defaultBox=[0,0,840,650],bounds=new Map(),paths=new Map();
 let items=[],records=[],prefNames={},prefPoints={},active=3,region='all',selectedPref=null,visible=[],resizeFrame=0,groupElements=[];
 const html=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
 const svgEl=(tag,attrs)=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs||{}))e.setAttribute(k,String(v));return e;};
 const unique=a=>[...new Set(a)];
 const regionMatch=r=>!regionCodes[region]||regionCodes[region].includes(r.pref);
 function project(lon,lat,inset=false){return inset?[26+(lon-122.5)*19.2,458+(29.5-lat)*25]:[246+(lon-128)*25.6,32+(46-lat)*35];}
 const isInset=(code,lat)=>code==='47'||(code==='46'&&lat<29.4);
 function mapPoint(code){const [lon,lat]=prefPoints[code];return project(lon,lat,isInset(code,lat));}
 function boundsAdd(code,x,y){const b=bounds.get(code)||[Infinity,Infinity,-Infinity,-Infinity];b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y);bounds.set(code,b);}
 function ringPath(ring,code,inset){let str='';for(let i=0;i<ring.length;i++){const [x,y]=project(ring[i][0],ring[i][1],inset);boundsAdd(code,x,y);str+=(i?'L':'M')+x.toFixed(2)+','+y.toFixed(2);}return str+'Z';}
 function setupMap(geo){
   if(geo.features.length!==47)throw Error('都道府県数が一致しません');
   const box=svgEl('rect',{class:'inset',x:12,y:430,width:212,height:187,rx:9});svg.insertBefore(box,shapeLayer);
   const title=svgEl('text',{x:23,y:449});title.textContent='沖縄・奄美（別縮尺）';ann.append(title);
   for(const f of geo.features){
    const code=String(f.properties.code).padStart(2,'0'),polys=f.geometry.type==='MultiPolygon'?f.geometry.coordinates:[f.geometry.coordinates];let d='';
    for(const poly of polys){
     if(!poly[0]?.length)continue;
     const meanLat=poly[0].reduce((sum,p)=>sum+p[1],0)/poly[0].length,meanLon=poly[0].reduce((sum,p)=>sum+p[0],0)/poly[0].length,inset=isInset(code,meanLat);
     if(!inset&&(meanLat<29.4||meanLon<128||meanLon>149.45))continue;
     if(inset&&(meanLon<122||meanLon>132.3||meanLat<23.6||meanLat>29.5))continue;
     d+=poly.map(r=>ringPath(r,code,inset)).join('');
    }
    if(d){const p=svgEl('path',{d,'fill-rule':'evenodd','data-pref':code});shapeLayer.append(p);paths.set(code,p);}
   }
 }
 function fitRegion(){
   const codes=regionCodes[region],available=new Set(visible.map(r=>r.pref));let vb=defaultBox;
   for(const [code,p] of paths){p.classList.toggle('dim',!!codes&&!codes.includes(code));p.classList.toggle('has-words',available.has(code));}
   if(codes){const b=codes.map(c=>bounds.get(c)).filter(Boolean);if(b.length){
    const points=[...available].map(mapPoint);const minX=Math.min(...b.map(p=>p[0]),...points.map(p=>p[0])),minY=Math.min(...b.map(p=>p[1]),...points.map(p=>p[1])),maxX=Math.max(...b.map(p=>p[2]),...points.map(p=>p[0])),maxY=Math.max(...b.map(p=>p[3]),...points.map(p=>p[1]));
    const w=Math.max(225,maxX-minX+125),h=Math.max(205,maxY-minY+100);vb=[(minX+maxX-w)/2,(minY+maxY-h)/2,w,h];
   }}
   svg.setAttribute('viewBox',vb.join(' '));
 }
 function screenCoords(code){const [x,y]=mapPoint(code),pt=svg.createSVGPoint();pt.x=x;pt.y=y;const m=svg.getScreenCTM();if(!m)return null;const c=pt.matrixTransform(m),b=stage.getBoundingClientRect();return {x:c.x-b.left,y:c.y-b.top};}
 function groups(data){
   const m=new Map();
   for(const r of data){if(!m.has(r.pref))m.set(r.pref,{pref:r.pref,records:[]});m.get(r.pref).records.push(r);}
   return [...m.values()].sort((a,b)=>a.pref.localeCompare(b.pref));
 }
 function formGroups(g){const m=new Map();for(const r of g.records){if(!m.has(r.form))m.set(r.form,[]);m.get(r.form).push(r);}return [...m.entries()];}
 function words(g){return unique(g.records.flatMap(r=>r.form.split('／').map(s=>s.trim()).filter(Boolean)));}
 function showDetail(rows,detail){
   detail.replaceChildren();
   const grouped=new Map();
   for(const r of rows){
     const k=r.location+'\0'+r.era+'\0'+r.meaning;if(!grouped.has(k))grouped.set(k,r);
   }
   for(const r of grouped.values()){
     const box=html('div','detail-row');box.append(html('p','',r.location));
     if(r.meaning!==items.find(v=>v.id===active)?.label)box.append(html('p','',r.meaning));
     box.append(html('p','date','記録・資料：'+r.era));detail.append(box);
   }
 }
 function groupCard(g,selected=false){
   const card=html('article','record-card');card.dataset.pref=g.pref;
   if(!selected)card.append(html('div','pref-label',prefNames[g.pref]));
   const forms=html('div','forms'),detail=html('div','record-detail');detail.hidden=true;
   for(const [word,rows] of formGroups(g)){
     const b=html('button','form-button',word);b.type='button';b.setAttribute('aria-expanded','false');
     b.addEventListener('click',()=>{const was=b.getAttribute('aria-expanded')==='true';for(const el of forms.children)el.setAttribute('aria-expanded','false');detail.hidden=was;if(!was){b.setAttribute('aria-expanded','true');showDetail(rows,detail);}});forms.append(b);
   }
   card.append(forms,detail);return card;
 }
 function clearSelected(){selectedPref=null;$('selected').hidden=true;for(const b of pins.querySelectorAll('.active'))b.classList.remove('active');}
 function selectedGroup(g){
   selectedPref=g.pref;const panel=$('selected');panel.replaceChildren();
   const top=html('div','selected-top'),h=html('h3','',prefNames[g.pref]+'の言い方'),close=html('button','close','閉じる');close.type='button';close.addEventListener('click',clearSelected);top.append(h,close);panel.append(top,groupCard(g,true));panel.hidden=false;
   for(const {button,group} of groupElements)button.classList.toggle('active',group.pref===selectedPref);
   if(window.matchMedia('(max-width:650px)').matches)panel.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
 }
 function labelContent(label,g,limit){
   const forms=words(g);label.replaceChildren(html('span','label-pref',prefNames[g.pref]));
   for(const s of forms.slice(0,limit)){const t=html('span','label-word',s);t.style.whiteSpace=s.length>12?'normal':'nowrap';label.append(t);}
   if(forms.length>limit)label.append(html('span','label-more','ほか'+(forms.length-limit)+'語'));
 }
 function placeLabels(){
   leaders.replaceChildren();
   const W=stage.clientWidth,H=stage.clientHeight,occupied=[];
   const stageRect=stage.getBoundingClientRect(), screenBox=e=>{const b=e.getBoundingClientRect();return {x:b.left-stageRect.left,y:b.top-stageRect.top,w:b.width,h:b.height};};
   // Keep the Okinawa/Amami inset clear so that the southwest position is obvious.
   const insetBox=(region==='all'||region==='kyushu')?screenBox(svg.querySelector('.inset')):null;
   const insetTitle=insetBox?screenBox(ann.querySelector('text')):null;
   const boxes=groupElements.map(e=>({x:e.x-8,y:e.y-8,w:16,h:16}));
   const overlap=(a,b)=>a.x<b.x+b.w+3&&a.x+a.w+3>b.x&&a.y<b.y+b.h+3&&a.y+a.h+3>b.y;
   // In crowded regions prioritize showing every prefecture's first word, then fill remaining room with other words.
   const ordered=groupElements.map((e,i)=>[e,i]).sort((a,b)=>Number(b[0].group.pref==='47')-Number(a[0].group.pref==='47')||Number(b[0].group.pref===selectedPref)-Number(a[0].group.pref===selectedPref)||a[0].y-b[0].y);
   for(const [e,index] of ordered){
    const {label,group,x,y}=e;label.classList.remove('placed-hidden');
    let placed=null;
    const max=W<500?2:4;
    for(let limit=Math.min(max,words(group).length);limit>=1&&!placed;limit--){
     labelContent(label,group,limit);const w=label.offsetWidth,h=label.offsetHeight;
     const valid=(x0,y0)=>{const b={x:x0,y:y0,w,h};return x0>=3&&y0>=3&&x0+w<=W-3&&y0+h<=H-3&&!occupied.some(c=>overlap(b,c))&&!boxes.some((b2,j)=>j!==index&&overlap(b,b2))&&(!insetBox||group.pref==='47'||!overlap(b,insetBox))&&(!insetTitle||!overlap(b,insetTitle))?b:null;};
     const attempts=[];
     for(const gap of [12,25,42,60,85,115,150,190]){
      attempts.push([x+gap,y-h/2],[x-w-gap,y-h/2],[x-w/2,y-h-gap],[x-w/2,y+gap],[x+gap,y-h-gap],[x-w-gap,y-h-gap],[x+gap,y+gap],[x-w-gap,y+gap]);
     }
     for(const [a,b] of attempts){const p=valid(a,b);if(p){placed=p;break;}}
     if(!placed){
      let best=Infinity;
      for(let a=4;a+w<W-3;a+=9)for(let b=4;b+h<H-3;b+=9){const p=valid(a,b);if(!p)continue;const distance=Math.hypot(a+w/2-x,b+h/2-y);if(distance<best){best=distance;placed=p;}}
     }
    }
    if(!placed){label.classList.add('placed-hidden');continue;}
    // Connect each label to the representative point; labels remain tappable.
    label.style.left=(11+placed.x-x)+'px';label.style.top=(11+placed.y-y)+'px';occupied.push(placed);
    const endX=Math.max(placed.x,Math.min(x,placed.x+placed.w)),endY=Math.max(placed.y,Math.min(y,placed.y+placed.h));
    leaders.append(svgEl('line',{x1:x,y1:y,x2:endX,y2:endY}));
   }
 }
 function renderPins(){
   pins.replaceChildren();leaders.replaceChildren();groupElements=[];
   for(const g of groups(visible)){
    const c=screenCoords(g.pref);if(!c||!Number.isFinite(c.x)||!Number.isFinite(c.y))continue;
    const b=html('button','pin');b.type='button';b.style.left=c.x+'px';b.style.top=c.y+'px';b.setAttribute('aria-label',prefNames[g.pref]+' '+words(g).join('、'));b.title=prefNames[g.pref]+' '+words(g).join('、');
    const dot=html('span','dot');dot.setAttribute('aria-hidden','true');const label=html('span','pin-label');b.append(dot,label);
    if(g.pref===selectedPref)b.classList.add('active');b.addEventListener('click',()=>selectedGroup(g));pins.append(b);groupElements.push({button:b,group:g,label,x:c.x,y:c.y});
   }
   placeLabels();
 }
 function safeLink(text,u){const a=html('a','',text),parsed=new URL(u);if(parsed.protocol!=='https:')return html('span','',text);a.href=parsed.href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';return a;}
 function sourceEntries(data,wrap){
   wrap.replaceChildren();const m=new Map();
   for(const r of data){const k=r.source+'\0'+r.url+'\0'+r.linkMode;if(!m.has(k))m.set(k,[]);m.get(k).push(r);}
   for(const rs of m.values()){
    const r=rs[0],div=html('div','source-entry');
    if(r.linkMode==='text'){div.append(html('strong','',r.source),html('p','plain-url',r.url));}else div.append(safeLink(r.source,r.url));
    const refs=unique(rs.map(x=>prefNames[x.pref]+'：'+x.form));div.append(html('p','refs',refs.join('、')));wrap.append(div);
   }
 }
 function update(){
   const item=items.find(v=>v.id===active);if(!item)return;clearSelected();
   visible=records.filter(r=>r.item===active&&regionMatch(r));const gs=groups(visible);
   $('word-value').textContent=item.label;$('word').dataset.value=String(active);for(const b of $('word-grid').children)b.setAttribute('aria-pressed',String(Number(b.dataset.word)===active));$('map-heading').textContent=item.label;
   $('word-count').textContent=gs.length+'都道府県';$('list-count').textContent=gs.length+'都道府県';
   $('map-loading').hidden=visible.length>0;if(!visible.length)$('map-loading').textContent='この地域の記録はまだありません';
   $('zoom-reset').hidden=region==='all';const wrap=$('record-list');wrap.replaceChildren();
   if(visible.length){const grid=html('div','record-grid');for(const g of gs)grid.append(groupCard(g));wrap.append(grid);}else wrap.append(html('div','empty','この地域の記録はまだありません。'));
   $('current-source-title').textContent='「'+item.label+'」の出典';sourceEntries(records.filter(r=>r.item===active),$('source-list'));
   fitRegion();cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(renderPins);
 }
 function closeWordMenu(returnFocus=false){if($('word-menu').hidden)return;$('word-menu').hidden=true;$('word').setAttribute('aria-expanded','false');if(returnFocus)$('word').focus();}
 function openWordMenu(){if($('word').disabled)return;$('word-menu').hidden=false;$('word').setAttribute('aria-expanded','true');const current=$('word-grid').querySelector('[aria-pressed="true"]');if(current)current.focus();}
 function chooseWord(id){active=id;closeWordMenu(true);update();}
 function setupWordMenu(){
   const grid=$('word-grid');grid.replaceChildren(...items.map(item=>{const b=html('button','word-option',item.label);b.type='button';b.dataset.word=String(item.id);b.setAttribute('aria-pressed',String(item.id===active));b.addEventListener('click',()=>chooseWord(item.id));return b;}));
   $('word').disabled=false;$('word').addEventListener('click',()=>{$('word-menu').hidden?openWordMenu():closeWordMenu(true);});
   $('word').addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();openWordMenu();}});
   $('word-menu-close').addEventListener('click',()=>closeWordMenu(true));
   $('word-field').addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('word-menu').hidden){e.preventDefault();closeWordMenu(true);return;}const opts=[...grid.children],i=opts.indexOf(document.activeElement);if(i<0)return;const offsets={ArrowRight:1,ArrowLeft:-1,ArrowDown:3,ArrowUp:-3};let target=e.key==='Home'?0:e.key==='End'?opts.length-1:offsets[e.key]===undefined?null:i+offsets[e.key];if(target!==null){e.preventDefault();opts[Math.max(0,Math.min(opts.length-1,target))].focus();}});
   document.addEventListener('click',e=>{if(!$('word-field').contains(e.target))closeWordMenu(false);});
   $('word-field').addEventListener('focusout',e=>{if(e.relatedTarget&&!$('word-field').contains(e.relatedTarget))closeWordMenu(false);});
 }
 function step(delta){closeWordMenu(false);const i=items.findIndex(v=>v.id===active);active=items[(i+delta+items.length)%items.length].id;update();}
 async function fetchJson(url){const res=await fetch(url,{referrerPolicy:'no-referrer',cache:'no-store'});if(!res.ok)throw Error('読み込み失敗 '+res.status);return res.json();}
 async function init(){
   const [data,sa,geo]=await Promise.all([fetchJson('./dialects.json'),fetchJson('./hatoma-cc-by-sa.json'),fetchJson('../../maps/data/national/2026-common/national-2026-pilot/prefectures-overview.geojson')]);
   if(data.items.length!==60||sa.records.length!==6||!data.prefPoints)throw Error('データ不整合');
   items=data.items;records=[...data.records,...sa.records];prefPoints=data.prefPoints;prefNames=Object.fromEntries(data.prefectures.map(p=>[p.code,p.name]));
   $('stat-items').textContent=items.length;$('stat-rows').textContent=records.length;$('stat-prefs').textContent=new Set(records.map(r=>r.pref)).size;
   setupWordMenu();
   $('region').addEventListener('change',()=>{region=$('region').value;update();});$('zoom-reset').addEventListener('click',()=>{region='all';$('region').value=region;update();});
   $('prev').addEventListener('click',()=>step(-1));$('next').addEventListener('click',()=>step(1));$('random').addEventListener('click',()=>step(1+Math.floor(Math.random()*(items.length-1))));
   $('all-sources').addEventListener('toggle',()=>{if(!$('all-sources').open||$('all-source-list').childElementCount)return;const list=$('all-source-list');for(const w of items){const d=html('details','word-sources'),sum=html('summary','',w.label),body=html('div','');d.append(sum,body);d.addEventListener('toggle',()=>{if(d.open&&!body.childElementCount)sourceEntries(records.filter(r=>r.item===w.id),body);});list.append(d);}});
   setupMap(geo);update();new ResizeObserver(()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(renderPins);}).observe(stage);
 }
 init().catch(err=>{console.error(err);$('map-heading').textContent='地図を表示できません';$('map-loading').hidden=false;$('map-loading').textContent='データの読み込みに失敗しました。ページを再読み込みしてください。';$('record-list').replaceChildren(html('p','empty','読み込みに失敗しました。'));for(const id of ['prev','next','random','region','word'])$(id).disabled=true;});
})();
