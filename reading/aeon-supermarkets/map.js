'use strict';
const $=id=>document.getElementById(id);
const query=$('query'),region=$('region'),city=$('city'),brand=$('brand'),company=$('company');
const operatorInfo={
 '株式会社フジ':{key:'fuji',label:'F',short:'フジ'},
 '株式会社ダイエー':{key:'daiei',label:'D',short:'ダイエー'},
 'イオンリテール株式会社':{key:'retail',label:'R',short:'イオンリテール'}
};
const normalize=s=>String(s).normalize('NFKC').replace(/コーヨー/g,'KOHYO').replace(/フードスタイル/g,'FoodStyle').toLocaleLowerCase('ja').replace(/\s+/g,' ').trim();
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function externalLink(text,url){const a=el('a','',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
const brandInfo = {
 'イオン':['A','イオン','#a00664'],
 'イオンスタイル':['AS','スタイル','#642589'],
 'マックスバリュ':['M','マックス','#bd183e'],
 'マックスバリュエクスプレス':['MX','MV EX','#7e3920'],
 'ダイエー':['D','ダイエー','#ac4500'],
 'グルメシティ':['G','グルメ','#00626a'],
 'KOHYO':['K','KOHYO','#2157ac'],
 'マルナカ':['N','マルナカ','#006e44'],
 'イオンフードスタイル':['IF','イオンFS','#344393'],
 'FoodStyle':['FS','FoodStyle','#475922'],
 'ザ・ビッグ':['B','ビッグ','#883137'],
 'ザ・ビッグエクストラ':['BX','ビッグEX','#374961']
};
let pinMode='company', legendBox;
function pinInfo(s){
 if(pinMode==='company')return operatorInfo[s.company];
 const [label,short,color]=brandInfo[s.brand]||['?',s.brand,'#475569'];
 return {label,short,color,key:'brand'};
}
function symbol(s){
 const info=pinInfo(s);
 const node=el('span','operator-symbol operator-'+info.key,info.label);
 if(info.color)node.style.backgroundColor=info.color;
 node.setAttribute('aria-hidden','true');
 return node;
}
function storeIcon(s){
 return L.divIcon({className:'store-marker',html:symbol(s).outerHTML,iconSize:[32,32],iconAnchor:[16,16]});
}
function paintKeys(){
 const byBrand=pinMode==='brand';
 const key=document.querySelector('.company-key');
 const title=byBrand?'屋号':'運営会社';
 key.replaceChildren();
 key.setAttribute('aria-label',title+'別の表示店舗数');
 if(legendBox){
  legendBox.replaceChildren();
  legendBox.classList.toggle('by-brand',byBrand);
  legendBox.setAttribute('aria-label',title+'の凡例');
 }
 const names=byBrand?Object.keys(brandInfo):Object.keys(operatorInfo);
 for(const name of new Set([...names,...shown.map(s=>s[pinMode])])){
  const matches=shown.filter(s=>s[pinMode]===name);
  if(!matches.length)continue;
  const s=matches[0],info=pinInfo(s);
  const row=el('div','legend-row');
  row.append(symbol(s),document.createTextNode(info.short));
  if(legendBox)legendBox.append(row);
  const item=el('span','pin-total');
  item.append(symbol(s),document.createTextNode((byBrand?name:info.short)+' '+matches.length+'店'));
  key.append(item);
 }
 if(legendBox)legendBox.hidden=!shown.length;
 key.hidden=!shown.length;
}
const modeButtons=document.querySelectorAll('.pin-mode button');
for(const button of modeButtons)button.addEventListener('click',()=>{
 if(pinMode===button.dataset.mode)return;
 pinMode=button.dataset.mode;
 for(const b of modeButtons)b.setAttribute('aria-pressed',String(b===button));
 for(const s of STORES){
  const marker=markers.get(s.id);
  if(!marker)continue;
  marker.options.title=s.name+'／'+(pinMode==='brand'?s.brand:pinInfo(s).short);
  marker.setIcon(storeIcon(s));
  const node=marker.getElement();
  if(node)node.title=marker.options.title;
 }
 paintKeys();
});
function option(select,text,value){const o=el('option','',text);o.value=value;select.append(o);}
function listOptions(select,values){for(const v of values)option(select,v,v);}
const regions=['神戸','阪神南','阪神北','東播磨','北播磨','中播磨','西播磨','但馬','丹波','淡路'];
listOptions(region,regions);
listOptions(brand,[...new Set(STORES.map(s=>s.brand))].sort((a,b)=>a.localeCompare(b,'ja')));
listOptions(company,Object.keys(operatorInfo));
function refreshCities(){const previous=city.value;city.replaceChildren();option(city,'すべての市区町村','');const values=[...new Set(STORES.filter(s=>!region.value||s.region===region.value).map(s=>s.city))].sort((a,b)=>a.localeCompare(b,'ja'));listOptions(city,values);if(values.includes(previous))city.value=previous;}
const allBounds=[[34.15,134.24],[35.68,135.48]];
let map=null,clusters=null,markers=new Map(),shown=STORES.slice();
function mapsLink(s,route=false){const u=new URL(route?'https://www.google.com/maps/dir/':'https://www.google.com/maps/search/');u.searchParams.set('api','1');if(route){u.searchParams.set('destination',s.lat+','+s.lng);u.searchParams.set('travelmode','driving');}else{u.searchParams.set('query',s.lat+','+s.lng);}return u.href;}
function showDetail(s,scroll=true){const d=$('detail');d.hidden=false;d.replaceChildren();const close=el('button','detail-close','×');close.type='button';close.setAttribute('aria-label','店舗詳細を閉じる');close.addEventListener('click',()=>{d.hidden=true;const m=markers.get(s.id);if(m?.getElement())m.getElement().focus();});d.append(close,el('h3','',s.name));const dl=el('dl');for(const [k,v]of [['屋号・ブランド',s.brand],['運営会社',s.company],['住所',s.address],['位置の出典',s.source]])dl.append(el('dt','',k),el('dd','',v));d.append(dl);const actions=el('div','detail-actions');actions.append(externalLink('公式店舗ページ',s.url),externalLink('Googleマップで場所を見る',mapsLink(s)),externalLink('Googleマップで経路を調べる',mapsLink(s,true)));d.append(actions);d.focus({preventScroll:true});if(scroll){d.scrollIntoView({block:'start',behavior:'auto'});requestAnimationFrame(()=>{const bottom=d.getBoundingClientRect().bottom;const usable=window.innerHeight-65;if(d.offsetHeight<usable && bottom>usable)window.scrollBy({top:bottom-usable,behavior:'auto'});});}}
function openStore(s){if(map&&markers.has(s.id)){const marker=markers.get(s.id);map.setView(marker.getLatLng(),17,{animate:false});clusters.zoomToShowLayer(marker,()=>showDetail(s));}else showDetail(s);}
function fitShown(){if(!map)return;const points=shown.filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lng));if(points.length){map.fitBounds(L.latLngBounds(points.map(s=>[s.lat,s.lng])),{padding:[30,30],maxZoom:15,animate:false});}else $('map-status').textContent='該当する店舗はありません。条件を変更してください。';}
function initMap(){if(!window.L||!L.markerClusterGroup){$('map-status').textContent='地図を読み込めませんでした。下の店舗一覧は利用できます。';return;}
 map=L.map('map',{zoomControl:false,scrollWheelZoom:false});L.control.zoom({position:'topright',zoomInTitle:'拡大',zoomOutTitle:'縮小'}).addTo(map);
 L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',{maxNativeZoom:18,maxZoom:19,attribution:'<a href="https://maps.gsi.go.jp/development/ichiran.html#pale" target="_blank" rel="noopener noreferrer">国土地理院</a>'}).addTo(map);
 const Fit=L.Control.extend({options:{position:'topright'},onAdd(){const c=L.DomUtil.create('div','leaflet-bar leaflet-control-fit'),b=L.DomUtil.create('button','',c);b.type='button';b.textContent='全体';b.title='兵庫県全体を表示';b.setAttribute('aria-label','兵庫県全体を表示');L.DomEvent.disableClickPropagation(c);L.DomEvent.on(b,'click',()=>map.fitBounds(allBounds,{padding:[12,12],animate:false}));return c;}});new Fit().addTo(map);
 map.attributionControl.setPosition('bottomleft');
 const Legend=L.Control.extend({
  options:{position:'bottomright'},
  onAdd(){
   const box=L.DomUtil.create('div','map-legend');
   box.setAttribute('role','group');
   legendBox=box;
   return box;
  }
 });
 new Legend().addTo(map);
 function fitStoreLabel(e){
  const label=e.tooltip.getElement(),box=map.getContainer().getBoundingClientRect();
  if(!label)return;
  label.style.marginLeft='0px';
  const rect=label.getBoundingClientRect();
  const shift=Math.max(box.left+5-rect.left,Math.min(0,box.right-5-rect.right));
  label.style.marginLeft=shift+'px';
  label.style.setProperty('--arrow-left',Math.max(9,Math.min(rect.width-9,rect.width/2-shift))+'px');
 }
 map.on('tooltipopen',fitStoreLabel);
 clusters=L.markerClusterGroup({showCoverageOnHover:false,spiderfyOnMaxZoom:true,removeOutsideVisibleBounds:true,maxClusterRadius:48,iconCreateFunction:c=>L.divIcon({className:'map-cluster',html:'<div class="cluster-symbol"><span>'+c.getChildCount()+'</span></div>',iconSize:[44,44]})});
 for(const s of STORES){if(!Number.isFinite(s.lat)||!Number.isFinite(s.lng))continue;const op=pinInfo(s);const icon=storeIcon(s);const m=L.marker([s.lat,s.lng],{icon,title:s.name+'／'+op.short,alt:s.name,keyboard:true});m.on('click',()=>showDetail(s));m.bindTooltip(s.name,{direction:'top',className:'store-label',offset:[0,-12]});markers.set(s.id,m);}clusters.addLayers([...markers.values()]);map.addLayer(clusters);map.fitBounds(allBounds,{padding:[12,12],animate:false});map.on('load',()=>map.invalidateSize());new ResizeObserver(()=>map.invalidateSize({animate:false})).observe($('map'));
}
function mapButton(s){const b=el('button','show-on-map','地図・詳細を見る');b.type='button';b.dataset.storeId=s.id;b.addEventListener('click',()=>openStore(s));return b;}
function renderRegions(matches){
 const root=$('region-list');
 const groups=regions.map(area=>[area,matches.filter(s=>s.region===area)]).filter(([,stores])=>stores.length);
 const fragment=document.createDocumentFragment();
 for(const [area,stores] of groups){
  const section=el('details','store-region');
  section.setAttribute('name','area-directory');
  const heading=el('summary','region-title');
  heading.append(el('span','region-label',area),el('span','region-count',stores.length+'店'));
  section.append(heading);
  function populate(){
   if(section.querySelector('table'))return;
   const content=$('region-stores').content.cloneNode(true);
   const rows=content.querySelector('tbody'),cards=content.querySelector('.cards');
   content.querySelector('table').setAttribute('aria-label',area+'の店舗');
   for(const s of stores){const tr=el('tr');tr.dataset.storeId=s.id;for(const [i,value]of [s.id,s.name,s.brand,s.company,s.city,s.address].entries()){const td=el('td');if(i===1){td.append(externalLink(s.name,s.url),el('br'),mapButton(s));}else td.textContent=value;tr.append(td);}rows.append(tr);const card=el('section','store-card');card.dataset.storeId=s.id;const head=el('div','store-head');head.append(el('span','store-id','No. '+s.id),el('span','badge',s.brand));const name=el('div','store-name');name.append(externalLink(s.name,s.url));card.append(head,name);const dl=el('dl','store-meta');for(const [label,val]of [['運営会社',s.company],['市区町村',s.city],['所在地',s.address]])dl.append(el('dt','',label),el('dd','',val));card.append(dl,mapButton(s));cards.append(card);}

   const close=el('button','region-close',area+'の一覧を閉じる');
   close.type='button';
   close.addEventListener('click',()=>{
    section.open=false;
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'center',behavior:'instant'});
   });
   section.append(content,close);
  }
  heading.addEventListener('click',()=>{
   if(section.open)return;
   populate();
   for(const other of root.querySelectorAll('details[open]'))if(other!==section)other.open=false;
   requestAnimationFrame(()=>{
    if(section.open && heading.getBoundingClientRect().top<0)heading.scrollIntoView({block:'start',behavior:'instant'});
   });
  });
  section.addEventListener('toggle',()=>{if(section.open)populate()});
  if(groups.length===1){populate();section.open=true}
  fragment.append(section);
 }
 root.replaceChildren(fragment);
}
function render(){const q=normalize(query.value);shown=STORES.filter(s=>(!region.value||s.region===region.value)&&(!city.value||s.city===city.value)&&(!brand.value||s.brand===brand.value)&&(!company.value||s.company===company.value)&&(!q||normalize([s.name,s.brand,s.company,s.city,s.address].join(' ')).includes(q)));
 paintKeys();renderRegions(shown);
 $('results').textContent=shown.length===STORES.length?regions.length+'地域・全'+STORES.length+'店舗':shown.length+'店舗が該当（全'+STORES.length+'店舗）';$('map-status').textContent=shown.length+'店舗を地図と一覧に表示';$('empty').hidden=shown.length!==0;$('fit-results').disabled=shown.length===0;if(clusters){clusters.clearLayers();clusters.addLayers(shown.map(s=>markers.get(s.id)).filter(Boolean));}if(!$('detail').hidden)$('detail').hidden=true;
}
for(const node of [query,region,city,brand,company])node.addEventListener(node===query?'input':'change',()=>{if(node===region)refreshCities();render();});$('reset').addEventListener('click',()=>{for(const n of[query,region,city,brand,company])n.value='';refreshCities();render();});$('fit-results').addEventListener('click',fitShown);$('jump-list').addEventListener('click',()=>$('store-list').scrollIntoView({block:'start'}));$('topBtn').addEventListener('click',()=>window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));refreshCities();initMap();render();
