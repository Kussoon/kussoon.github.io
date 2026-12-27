'use strict';
const $=id=>document.getElementById(id);
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
const clean=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/[\s\u3000]/g,'');
const fmt=n=>Number(n).toLocaleString('ja-JP');
const money=(n,tax)=>n===null?'価格未確認':fmt(n)+'円'+(tax?'（'+tax+'）':'');
const shippingLabel=s=>!s?'送料未確認':s.startsWith('送料')||s==='店頭受取'?s:'送料：'+s;
function safeURL(u){try{const p=new URL(u);return ['https:','http:'].includes(p.protocol)?p.href:''}catch{return ''}}
function link(u,label,cls='link'){const p=safeURL(u);if(!p)return null;const a=el('a',cls,label+' ↗');a.href=p;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';return a}
function addLink(parent,u,label,cls){const a=link(u,label,cls);if(a)parent.append(a)}
const groupDefs=[['北海道・東北',['北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県']],['関東',['茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県']],['甲信越・北陸',['新潟県','富山県','石川県','福井県','山梨県','長野県']],['東海',['岐阜県','静岡県','愛知県','三重県']],['近畿',['滋賀県','京都府','大阪府','兵庫県','奈良県','和歌山県']],['中国',['鳥取県','島根県','岡山県','広島県','山口県']],['四国',['徳島県','香川県','愛媛県','高知県']],['九州・沖縄',['福岡県','佐賀県','長崎県','熊本県','大分県','宮崎県','鹿児島県','沖縄県']]];
let data, rows, prefOrder, filtersReady=false, showAll=false, directoryExpanded=null;
const controls=['query','pref','award','kind','status','priced'];
function makeOption(select,value,label=value){const o=el('option','',label);o.value=value;select.append(o)}
const distinct=(items,key)=>[...new Set(items.map(x=>x[key]).filter(Boolean))];
const by=(items,key)=>{const m=new Map();for(const r of items){const k=r[key];if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m};
function criteria(ignorePref=false){const q=$('query').value.trim().split(/\s+/).map(clean).filter(Boolean),p=$('pref').value,a=$('award').value,k=$('kind').value,s=$('status').value,pr=$('priced').checked;return rows.filter(r=>(ignorePref||!p||r.pref===p)&&(!a||r.award===a)&&(!k||r.kind===k)&&(!s||(s==='@buy'?!!r.purchaseUrl:r.status===s))&&(!pr||r.price!==null)&&q.every(t=>r.search.includes(t)))}
function hasFilters(){return Boolean($('pref').value||$('query').value.trim()||$('award').value||$('kind').value||$('status').value||$('priced').checked)}
function selectedLabel(id){return $(id).selectedOptions[0]?.textContent||''}
function syncPickers(){
 $('pref-selected').textContent=$('pref').value||'全国';
 $('status-selected').textContent=selectedLabel('status');
 for(const id of ['pref','status'])$(id+'-picker').disabled=!filtersReady
}
function activeFilterDescription(){
 const terms=[];
 if($('query').value.trim())terms.push('キーワード：'+$('query').value.trim());
 for(const [id,label] of [['award','賞'],['kind','種類'],['status','販売状況']])if($(id).value)terms.push(label+'：'+selectedLabel(id));
 if($('priced').checked)terms.push('代表価格あり');
 return terms.join('／')
}
let activePicker=null;
function pickerClosed(){
 if(!activePicker)return;
 const trigger=$(activePicker+'-picker');activePicker=null;
 trigger.setAttribute('aria-expanded','false');trigger.focus({preventScroll:true})
}
function closePicker(){
 const dialog=$('choice-dialog');
 if(dialog.open)dialog.close();
 pickerClosed()
}
function openPicker(id){
 if(!filtersReady||!['pref','status'].includes(id))return;
 const dialog=$('choice-dialog'),grid=$('choice-grid'),select=$(id),trigger=$(id+'-picker');
 if(dialog.open)closePicker();
 activePicker=id;trigger.setAttribute('aria-expanded','true');
 $('choice-title').textContent=id==='pref'?'都道府県を選ぶ':'販売状況を選ぶ';
 $('choice-hint').textContent=id==='pref'?'件数は現在の他の検索条件に一致する商品数です。':'表示したい販売状況を1つ選んでください。';
 grid.replaceChildren();
 const base=id==='pref'?criteria(true):null,counts=base?by(base,'pref'):null;
 let current;
 for(const option of select.options){
  const label=id==='pref'?(option.value||'全国')+'（'+fmt(option.value?(counts.get(option.value)?.length||0):base.length)+'）':option.textContent;
  const button=el('button','choice-option',label);button.type='button';button.dataset.value=option.value;
  const selected=option.value===select.value;button.setAttribute('aria-pressed',String(selected));
  if(selected)current=button;
  button.addEventListener('click',()=>{
   select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}));closePicker()
  });
  grid.append(button)
 }
 dialog.showModal();
 // Keep the current selection visible and the native modal keyboard focus inside the dialog.
 (current||$('choice-close')).focus({preventScroll:true});
 if(current)current.scrollIntoView({block:'nearest',behavior:'instant'})
}
function resetView(){showAll=false;directoryExpanded=null}
function goToResults(){const target=$('results').hidden?$('browse-region'):$('results');const title=$('results').hidden?$('region-title'):$('results-title');title.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
function setPref(p){$('pref').value=p;resetView();render();goToResults()}
function buildRegions(base){const counts=by(base,'pref');const wrap=$('regions');wrap.replaceChildren();for(const [name,ps] of [...groupDefs,...(prefOrder.includes('所在地未確認')?[['その他',['所在地未確認']]]:[])]){const region=el('section','region');region.append(el('h3','',name));const grid=el('div','region-buttons');for(const p of ps){const n=counts.get(p)?.length||0;const button=el('button','pref-btn');button.type='button';button.dataset.pref=p;button.setAttribute('aria-pressed',String($('pref').value===p));button.disabled=!n;button.append(el('b','',p),el('span','',fmt(n)));button.setAttribute('aria-label',p+' '+n+'商品');button.addEventListener('click',()=>setPref(p));grid.append(button)}region.append(grid);wrap.append(region)}}
function detailsPair(dl,label,text){if(!text)return;dl.append(el('dt','',label),el('dd','',text))}
function detailLink(dl,label,url){const a=link(url,label);if(!a)return;const d=el('dd');d.append(a);dl.append(el('dt','','出典'),d)}
function statusBadge(r){let cls='status-badge';if(r.purchaseUrl)cls+=' status-buy';else if(r.status.includes('暫定')||r.status.includes('品切れ')||r.status.includes('未確認'))cls+=' status-warn';return el('span',cls,r.purchaseUrl?(r.status==='期間限定・受付可'?'調査時に期間限定で受付':'調査時に購入可を確認'):r.status)}
// Reuse a recorded official URL only for a unique match in the same city and maker group.
function assignMakerLinks(items){
 const sites=new Map();
 const key=r=>JSON.stringify([r.group,r.city]);
 for(const r of items){
  if(!r.city||!r.group||!safeURL(r.website))continue;
  if(!sites.has(key(r)))sites.set(key(r),new Set());
  sites.get(key(r)).add(r.website);
 }
 for(const r of items){
  const matches=sites.get(key(r));
  r.makerUrl=safeURL(r.website)||(matches?.size===1?safeURL([...matches][0]):'');
 }
}
function addMakerLink(links,r){
 if(!r.makerUrl)return;
 const label=r.websiteLabel||(/(^|\.)instagram\.com$/.test(new URL(r.makerUrl).hostname)?'メーカー公式Instagram':'メーカー公式サイト');
 const existing=[...links.querySelectorAll('a')].find(a=>a.href===r.makerUrl);
 const a=existing||link(r.makerUrl,label);
 if(existing)a.textContent=existing.textContent.replace(' ↗','')+'（'+label+'） ↗';
 else links.append(a);
 a.classList.add('maker-link');
 a.setAttribute('aria-label',r.manufacturer+'の'+a.textContent.replace(' ↗','')+'（新しいタブで開く）');
}
function makeProduct(r){
 const card=el('article','product');card.dataset.id=r.id;const badges=el('div','badges');badges.append(el('span','award-badge',r.award),el('span','number','No. '+r.id+' · '+r.kind));card.append(badges,el('h4','',r.name),statusBadge(r));
 const buy=r.offers[r.buyIndex];
 const item=buy||r;
 const candidate=r.status==='商品同定暫定';
 if(candidate)card.append(el('strong','price-note','以下は候補商品の情報です。受賞品との同一性は未確認です。'));
 if(r.description)card.append(el('p','desc',r.description));
 card.append(el('p','price',money(item.price,item.tax)));
 const partial=buy&&r.offers.some(o=>o.status.includes('品切れ'));
 const note=[item.spec||(item.price!==null?'規格未確認':''),item.priceKind==='代表価格未確認'?'':item.priceKind,
  partial?'一部規格は品切れ':'',shippingLabel(item.shipping),item.seller,'確認日：'+item.date];
 card.append(el('p','price-note',note.filter(Boolean).join('｜')));
 const links=el('div','productlinks');
 if(buy)addLink(links,buy.url,'この明細の購入確認先');
 else if(r.saleUrl)addLink(links,r.saleUrl,candidate?'候補商品の資料':'価格・商品情報');
 if(r.officialProduct&&![r.saleUrl,r.purchaseUrl].includes(r.officialProduct))addLink(links,r.officialProduct,'公式商品');
 addMakerLink(links,r);
 if(links.childElementCount)card.append(links);
 if(buy&&r.price!==null&&(r.saleUrl!==buy.url||r.price!==buy.price||clean(r.spec)!==clean(buy.spec))){
  const other=el('p','price-note',['別の掲載情報（購入条件は別途確認）',r.spec,money(r.price,r.tax),r.seller,shippingLabel(r.shipping),'確認日：'+r.date].filter(Boolean).join('｜'));
  addLink(other,r.saleUrl,'代表価格の出典');
  card.append(other);
 }
 const more=el('details','product-more');more.append(el('summary','',r.offers.length?'詳細・販売明細 '+r.offers.length+'件':'詳細・出典'));const dl=el('dl');detailsPair(dl,'名簿の屋号',r.originalMaker);detailsPair(dl,'出品地域',r.entry);detailsPair(dl,'掲載地域',r.pref+(r.city?' '+r.city:'')+'（'+r.locBasis+'）');detailsPair(dl,'所在地の根拠',r.locNote);detailLink(dl,'所在地資料',r.locUrl);detailsPair(dl,'同定区分',r.identity);detailsPair(dl,'販売時期',r.period);detailsPair(dl,candidate?'候補商品の原材料':'原材料',r.ingredients);detailLink(dl,'特徴・原材料の資料',r.featureUrl);detailsPair(dl,'商品調査日',r.date);detailLink(dl,'公式受賞名簿',r.roster);if(r.officialShop&&safeURL(r.officialShop)!==r.makerUrl&&r.officialShop!==r.saleUrl&&r.officialShop!==r.purchaseUrl)detailLink(dl,'メーカー通販',r.officialShop);more.append(dl);
 if(r.offers.length){const list=el('ul','offer-list');for(const o of r.offers){const item=el('li','offer');item.append(el('strong','',money(o.price,o.tax)),el('p','',o.spec||'規格未確認'),el('p','',[o.priceKind,o.status].filter(Boolean).join('｜')),el('p','',[o.seller,shippingLabel(o.shipping),o.date?'確認：'+o.date:''].filter(Boolean).join('｜')));if(o.url)addLink(item,o.url,o===buy?'購入確認先':'掲載資料');else if(o.linkCheck==='HTTP 404')item.append(el('p','','旧掲載先は閲覧不可'));if(o.linkCheck&&o.linkCheck!=='HTTP 200（応答のみ）'&&o.linkCheck!=='商品ページ内容確認')item.append(el('p','',o.linkCheck+'（確認時）'));list.append(item)}more.append(list)}card.append(more);return card
}
function makeManufacturer(rs){const section=el('section','manufacturer');const first=rs[0];const head=el('div','maker-head');const title=el('div');title.append(el('h3','',first.manufacturer));const loc=distinct(rs,'city').join('・'),basis=distinct(rs,'locBasis').filter(x=>x!=='所在地資料確認').join('・');title.append(el('p','maker-sub',[first.pref,loc,basis].filter(Boolean).join(' · ')));head.append(title,el('span','maker-count',rs.length+'商品'));section.append(head);const grid=el('div','product-grid');for(const r of rs.sort((a,b)=>a.id-b.id))grid.append(makeProduct(r));section.append(grid);return section}
function populate(details,rs){if(details.dataset.loaded)return;details.dataset.loaded='1';const container=el('div','manufacturer-list');const groups=by(rs,'group');for(const [_,list] of [...groups].sort((a,b)=>a[1][0].manufacturer.localeCompare(b[1][0].manufacturer,'ja')))container.append(makeManufacturer(list));details.append(container)}
function render(){
 if(!filtersReady)return;
 const base=criteria(true),filtered=criteria(),active=hasFilters(),visible=active||showAll,selected=$('pref').value;
 const directory=directoryExpanded===null?!visible:directoryExpanded;
 buildRegions(base);$('regions').hidden=!directory;
 $('regionToggle').hidden=!visible;$('regionToggle').textContent=directory?'都道府県一覧を閉じる':'都道府県を選び直す';$('regionToggle').setAttribute('aria-expanded',String(directory));
 $('allPref').hidden=!selected;$('showAllRow').hidden=visible;
 syncPickers();
 const filterDescription=activeFilterDescription();
 $('browse-state').textContent=active?(selected?'地域：'+selected:'地域：全国')+(filterDescription?'｜'+filterDescription:'')+'｜該当 '+fmt(filtered.length)+'商品（全'+fmt(rows.length)+'商品）':showAll?'全国の全'+fmt(rows.length)+'商品を表示中。':'都道府県名を選ぶと、その地域のメーカーと受賞商品を表示します。';
 $('results').hidden=!visible;$('results-title').textContent=selected?selected+'の受賞商品':active?'全国の検索結果':'全国の受賞商品一覧';
 $('result-actions').hidden=Boolean(selected)||!filtered.length;$('chooseRegion').hidden=!selected;
 const wrap=$('result-list');wrap.replaceChildren();
 const count=by(filtered,'pref'),maker=new Set(filtered.map(r=>r.group)).size;
 $('result-count').textContent=fmt(filtered.length)+'商品 / '+fmt(maker)+'メーカー・屋号（全'+fmt(rows.length)+'商品）';
 if(!visible)return;
 if(!filtered.length){wrap.append(el('p','empty','該当商品がありません。検索条件を変更してください。'));return}
 for(const pref of prefOrder){
  const rs=count.get(pref);if(!rs?.length)continue;
  if(selected){
   const section=el('section','selected-pref');section.dataset.pref=pref;section.setAttribute('aria-label',pref+'のメーカーと商品');populate(section,rs);wrap.append(section);continue;
  }
  const det=el('details','pref-section');det.dataset.pref=pref;const summary=el('summary');summary.append(el('span','',pref),el('span','pref-summary-count',new Set(rs.map(r=>r.group)).size+'メーカー · '+rs.length+'商品'));det.append(summary);
  det.addEventListener('toggle',()=>{if(det.open)populate(det,rs)});
  if(active){det.open=true;populate(det,rs)}wrap.append(det)
 }
}
function clear(){for(const id of controls){if(id==='priced')$(id).checked=false;else $(id).value=''}resetView();render()}
async function init(){
 try{const res=await fetch('./data.json',{cache:'no-store',referrerPolicy:'no-referrer'});if(!res.ok)throw new Error('HTTP '+res.status);data=await res.json();rows=data.rows;assignMakerLinks(rows);prefOrder=[...data.prefectures,...(rows.some(x=>x.pref==='所在地未確認')?['所在地未確認']:[])];if(rows.length!==462||new Set(rows.map(x=>x.id)).size!==462)throw new Error('件数エラー');for(const r of rows)r.search=clean([r.name,r.originalMaker,r.manufacturer,r.pref,r.city,r.entry,r.award,r.kind,r.description,r.ingredients].join(' '));$('totalCount').textContent=fmt(rows.length);$('makerCount').textContent=fmt(new Set(rows.map(r=>r.group)).size);$('buyCount').textContent=fmt(rows.filter(r=>r.purchaseUrl).length);$('priceCount').textContent=fmt(rows.filter(r=>r.price!==null).length);
 for(const p of prefOrder)makeOption($('pref'),p,p+'（'+rows.filter(r=>r.pref===p).length+'）');
 for(const a of distinct(rows,'award'))makeOption($('award'),a);
 for(const k of distinct(rows,'kind'))makeOption($('kind'),k);
 for(const s of distinct(rows,'status').sort((a,b)=>a.localeCompare(b,'ja')))makeOption($('status'),s);
 if(data.version!=='1.3.0'||rows.some(r=>r.purchaseUrl&&r.offers[r.buyIndex]?.url!==r.purchaseUrl))throw new Error('販売明細の対応エラー');
 filtersReady=true;render();$('filters').inert=false;$('clear').disabled=false
 }catch(e){$('browse-state').textContent='読み込みに失敗しました。ページを再読み込みしてください。';$('retry').hidden=false;console.error(e)}
}
for(const id of ['pref','status'])$(id+'-picker').addEventListener('click',()=>openPicker(id));
$('choice-close').addEventListener('click',closePicker);
$('choice-dialog').addEventListener('close',pickerClosed);
$('choice-dialog').addEventListener('click',e=>{if(e.target!==$('choice-dialog'))return;const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePicker()});
$('filters').addEventListener('submit',e=>e.preventDefault());
let timer;$('query').addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>{resetView();render()},130)});
for(const id of ['pref','award','kind','status','priced'])$(id).addEventListener('change',()=>{resetView();render()});
$('clear').addEventListener('click',clear);
$('allPref').addEventListener('click',()=>setPref(''));
$('regionToggle').addEventListener('click',()=>{directoryExpanded=$('regions').hidden;$('regions').hidden=!directoryExpanded;$('regionToggle').textContent=directoryExpanded?'都道府県一覧を閉じる':'都道府県を選び直す';$('regionToggle').setAttribute('aria-expanded',String(directoryExpanded))});
$('chooseRegion').addEventListener('click',()=>{if($('regions').hidden)$('regionToggle').click();$('region-title').focus({preventScroll:true});$('browse-region').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})});
$('showAll').addEventListener('click',()=>{showAll=true;directoryExpanded=false;render();goToResults()});
$('expand').addEventListener('click',()=>{document.querySelectorAll('details.pref-section').forEach(d=>d.open=true)});
$('collapse').addEventListener('click',()=>{document.querySelectorAll('details.pref-section').forEach(d=>d.open=false)});
$('retry').onclick=()=>location.reload();
init();
