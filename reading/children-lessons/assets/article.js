(() => {
'use strict'
const $=s=>document.querySelector(s)
const all=s=>Array.from(document.querySelectorAll(s))
const {page,base}=document.body.dataset
const {names,items,groups,sources,topicNames}=JSON.parse($('#data').textContent)
const tray=$('#tray')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const list=(arr,fn)=>arr.map(fn).join('')
const status=message=>$('#status').textContent=message
const visit=node=>{node.focus({preventScroll:true}); node.scrollIntoView({block:'start'})}
const key='kussoon.lessons.1.'
let available=true
function get(k,def){
  try{return JSON.parse(sessionStorage.getItem(key+k))??def}
  catch{available=false;return def}
}
function put(k,v){
  try{sessionStorage.setItem(key+k,JSON.stringify(v))}
  catch{available=false}
}
function showTray(content){
  tray.hidden=!content
  tray.innerHTML=content
  document.documentElement.style.setProperty('--bottom',tray.offsetHeight+'px')
}
if(window.ResizeObserver)new ResizeObserver(()=>{
  document.documentElement.style.setProperty('--bottom',tray.offsetHeight+'px')
}).observe(tray)

const topButton=$('#backtop')
const footer=$('footer')
function placeTop(){
  const show=scrollY>350 && footer.getBoundingClientRect().top>=innerHeight
  topButton.classList.toggle('show',show)
  if(!show)return
  topButton.style.transform=''
  const box=topButton.getBoundingClientRect()
  const rects=all('main a,main button,main summary,main input,main select')
    .flatMap(el=>Array.from(el.getClientRects()))
    .filter(r=>r.left<box.right && r.right>box.left && r.top<box.bottom)
  // Move above a nearby link, or hide if the lower corner is full.
  for(const dy of [0,box.height+8,2*(box.height+8)]){
    if(box.top-dy<innerHeight/2)break
    if(!rects.some(r=>r.top<box.bottom-dy && r.bottom>box.top-dy)){
      topButton.style.transform='translateY(-'+dy+'px)'
      return
    }
  }
  topButton.classList.remove('show')
}
let frame
function scheduleTop(){
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;placeTop()})
}
addEventListener('scroll',scheduleTop,{passive:true})
addEventListener('resize',scheduleTop)
addEventListener('pageshow',scheduleTop)
if(window.ResizeObserver){
  const observer=new ResizeObserver(scheduleTop)
  observer.observe(tray)
  observer.observe(document.body)
}
topButton.onclick=()=>{
  $('main').tabIndex=-1
  $('main').focus({preventScroll:true})
  scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}

let chosen=get('chosen',[]).filter(id=>Object.hasOwn(names,id)).slice(0,3)
let inComparison=false
let previousList
const skipTray=()=>document.getElementById('trayShortcut')?.remove()
function shortcut(control){
  skipTray()
  if(tray.hidden)return
  const button=document.createElement('button')
  button.id='trayShortcut'
  button.className='skip'
  button.textContent=page==='checklist'?'選んだ質問の操作へ':'比較の操作へ'
  button.onclick=()=>tray.querySelector('a,button.primary')?.focus()
  control.after(button)
}
function paintSelection(){
  all('[data-pick]').forEach(b=>{
    const pressed=chosen.includes(b.dataset.pick)
    b.setAttribute('aria-pressed',String(pressed))
    b.textContent=pressed?'✓ 選択中':'＋ 比較へ'
    b.setAttribute('aria-label',b.textContent+'　'+names[b.dataset.pick])
  })
  if(page==='checklist')return
  if(!chosen.length||inComparison){skipTray();showTray('');return}
  const label=chosen.length===1?'あと1件選ぶ':chosen.length+'件を比べる　›'
  const href=chosen.length===1?'#filters':'#compare'
  showTray(`<div><button id="edit">${chosen.length}件選択中　変更</button><small>${esc(chosen.map(id=>names[id]).join('・'))}</small></div>
    <a class="primary" href="${page==='compare'?'':base+'compare/index.html'}${href}">${label}</a>`)
}
function saveChosen(){
  put('chosen',chosen)
  paintSelection()
  status(chosen.length+'件選択中')
}
function manage(replace){
  const dialog=document.createElement('dialog')
  dialog.setAttribute('aria-labelledby','editTitle')
  const heading=replace?names[replace]+'と入れ替える項目を選んでください':'比較する習い事'
  dialog.innerHTML=`<h2 id="editTitle">${esc(heading)}</h2>${list(chosen,(id,i)=>`<button data-index="${i}">${esc(names[id])}を${replace?'入れ替える':'外す'}</button>`)}
    <form method="dialog"><button>閉じる</button></form>`
  document.body.append(dialog)
  dialog.onclose=()=>dialog.remove()
  dialog.onclick=e=>{
    const i=e.target.dataset.index
    if(i===undefined)return
    dialog.close()
    if(replace)chosen[i]=replace
    else chosen.splice(i,1)
    saveChosen()
    if(inComparison){
      if(chosen.length<2)location.hash='browse'
      else {compare();$('#edit').focus()}
    }else if(replace){
      const button=document.querySelector('[data-pick="'+replace+'"]')
      button?.focus()
      if(button)shortcut(button)
    }else ($('#edit')||$('#query')||$('h1')).focus()
  }
  dialog.showModal()
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.id==='edit'){manage();return}
  const id=b.dataset.pick
  if(!id)return
  if(chosen.includes(id))chosen=chosen.filter(k=>k!==id)
  else if(chosen.length===3){manage(id);return}
  else chosen.push(id)
  saveChosen()
  shortcut(b)
})

const aliases=[/キョウダイ|兄弟姉妹|兄弟|姉妹|弟妹|兄妹|姉弟|下の子/g,/習字|書道/g,/ヴァイオリン|バイオリン/g,/ムシ(?:付ケ|ツケ)?/g,/オ弁当|弁当/g,/付キ添イ|付添イ|付キ添|付添/g,/丸付ケ|丸ツケ|採点/g]
function norm(text){
  let value=text.normalize('NFKC').replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96)).toLowerCase()
  for(const [i,re] of aliases.entries())value=value.replace(re,'共通'+i+'語')
  return value
}
function record(i,r){
  const source=sources[r.ref]
  return `<div class="entry"><b>${esc(r.when)}</b><small>${esc([r.kind,r.who].filter(Boolean).join(' · '))}</small>
    <p>${esc(r.body)}</p><small>出典　${esc(source.label)}</small><small><a href="../${i.group}/index.html#${r.id}">該当箇所へ</a>　<a href="${esc(source.url)}" aria-label="参考資料を開く">参考資料 ↗</a></small></div>`
}
function matches(i,rows,limit,key){
  return list(rows.slice(0,limit),r=>record(i,r))+(rows.length>limit?
    `<details id="more-${key}"><summary>ほかの${rows.length-limit}件も見る</summary>${list(rows.slice(limit),r=>record(i,r))}</details>`:'')
}
const firstExample={
  'little-league':{0:10,4:[4,5]},
  'calligraphy':{6:11,7:6},'ballet':{5:17,10:15},'baseball':{8:4,9:12},'entrance':{4:2},'soccer':{8:4}
}
function compare(){
  const selected=chosen.map(id=>items.find(i=>i.id===id))
  const active=topicNames.map((_,n)=>n).filter(n=>selected.some(i=>i.records.some(r=>r.tags.includes(n))))
  const filtered=all('#themes input:checked').map(b=>Number(b.value))
  active.sort((a,b)=>Number(filtered.includes(b))-Number(filtered.includes(a)))
  $('#comparison').innerHTML=`<header><div class="row"><a href="#browse">‹ 一覧に戻る</a><button id="edit">選択を変更</button></div>
    <h1 tabindex="-1">${selected.length}件を比べる</h1><p>${esc(selected.map(i=>i.name).join(' ／ '))}</p>
    <label>観点を移動　<select id="jump"><option value="">選んでください</option>${list(active,n=>`<option value="${n}">${topicNames[n]}</option>`)}</select></label>
    <p class="note">掲載年はページの公開年です。同じ習い事でも、異なる団体の事例を含みます。同じ事例が複数の観点に出ることがあります。異なる例の時間や費用は合計できません。家庭での作業を誰がするかは、担当の記載をご覧ください。</p></header>
    ${list(active,n=>`<section id="topic-${n}" tabindex="-1"><h2>${topicNames[n]}</h2><div class="columns n${selected.length}">
      ${list(selected,i=>{
        const priority=new Map([firstExample[i.id]?.[n] ?? []].flat().map((num,index)=>[i.id+'-'+num,index]))
        const rank=r=>priority.get(r.id) ?? priority.size
        const rows=i.records.filter(r=>r.tags.includes(n))
        rows.sort((a,b)=>rank(a)-rank(b))
        return `<div><h3><a href="../${i.group}/index.html#${i.id}">${esc(i.name)}</a></h3>${rows.length?matches(i,rows,1,n+'-'+i.id):'<p class="note">未確認。この観点で紹介できる記録がありません。</p>'}</div>`
      })}</div><a href="#compare">観点の選択へ戻る</a></section>`)}`
  $('#jump').onchange=e=>{
    if(e.target.value!=='')visit($('#topic-'+e.target.value))
    e.target.value=''
  }
}
function setupBrowse(){
  const form=$('#filters'), cat=$('#category'), query=$('#query')
  const tags=all('#themes input')
  const state=get('filters',{})
  query.value=state.query||''
  cat.value=state.cat||''
  tags.forEach(b=>b.checked=state.tags?.includes(b.value)||false)
  function filter(){
    skipTray()
    const selected=tags.filter(b=>b.checked).map(b=>b.value)
    put('filters',{query:query.value,cat:cat.value,tags:selected})
    $('#selectedThemes').textContent=selected.length?'　'+selected.map(n=>topicNames[n]).join('・'):''
    const words=norm(query.value.trim()).split(/\s+/).filter(Boolean)
    let count=0
    for(const [n,g] of groups.entries()){
      const section=$('#field-'+g.slug)
      let found=0
      for(const i of items.filter(i=>i.group===g.slug)){
        const card=$('#item-'+i.id)
        const rows=i.records.filter(r=>{
          if(selected.length&&!selected.some(t=>r.tags.includes(Number(t))))return false
          const text=norm([g.name,i.name,r.when,r.kind,r.who,r.body,sources[r.ref].label,r.ref].join(' '))
          return words.every(w=>text.includes(w))
        })
        const display=rows.length && (!cat.value||Number(cat.value)===n)
        card.hidden=!display
        if(display)found++
        const relevant=selected.length||words.some(w=>!norm(g.name+i.name).includes(w))
        card.querySelector('.hits').innerHTML=display&&relevant?matches(i,rows,1,'hit-'+i.id):''
        card.querySelector('p').hidden=!!relevant
        card.querySelector('details[id^="examples-"]').hidden=!!relevant
      }
      section.hidden=!found
      section.querySelector('h2 small').textContent=found+'項目'
      document.querySelector('a[href="#field-'+g.slug+'"]').hidden=!found
      count+=found
    }
    $('#count').textContent=count===68?'全68項目':count+'項目が一致'
    $('#empty').hidden=!!count
  }
  form.onsubmit=e=>{e.preventDefault();filter();visit($('#count'))}
  form.onreset=()=>setTimeout(()=>{filter();query.focus();query.scrollIntoView({block:'center'})},0)
  form.onchange=e=>{if(e.target!==query)filter()}
  query.oninput=()=>{if(!query.value)filter()}
  filter()
}
function checklist(){
  const boxes=all('.check input'), day=$('#day'), topic=$('#topic')
  const saved=get('questions',[])
  boxes.forEach(b=>b.checked=saved.includes(b.value))
  let only=false
  function show(){
    skipTray()
    const chosen=boxes.filter(b=>b.checked)
    put('questions',chosen.map(b=>b.value))
    if(!available)$('#storage').textContent='この画面を離れると選択が消える場合があります。'
    if(!chosen.length)only=false
    let count=0
    for(const s of all('section[data-day]')){
      const fits=(!day.value||day.value===s.dataset.day)&&(!topic.value||topic.value===s.dataset.topic)
      const inputs=Array.from(s.querySelectorAll('input'))
      s.hidden=only?!inputs.some(b=>b.checked):!fits
      for(const b of inputs){
        b.parentElement.hidden=only&&!b.checked
        if(!s.hidden&&!b.parentElement.hidden)count++
      }
    }
    $('#checkCount').textContent=count?(only?'選んだ質問':'質問一覧')+'　'+count+'問':'この組み合わせの質問はありません。全問を表示してください。'
    $('#print').disabled=!count
    showTray(!chosen.length?'':`<b>${chosen.length}問を選択中</b><button class="primary" id="only">${only?'一覧に戻る':'選んだ質問を見る'}</button>`)
  }
  boxes.forEach(b=>b.onchange=()=>{
    const was=only
    show()
    if(was)visit($('#checkCount'))
    else shortcut(b.parentElement)
  })
  day.onchange=topic.onchange=()=>{only=false;show()}
  $('#all').onclick=()=>{day.value=topic.value='';only=false;show()}
  $('#print').onclick=()=>window.print()
  tray.onclick=e=>{
    if(e.target.id!=='only')return
    only=!only
    show()
    if(only)visit($('#print'))
    else visit($('#checkCount'))
  }
  show()
}
function route(){
  if(page==='compare'){
    const target=location.hash==='#compare'&&chosen.length>=2
    if(target!==inComparison){
      inComparison=target
      $('#browse').hidden=target
      $('#comparison').hidden=!target
      document.body.classList.toggle('wide',target)
      if(target){compare();$('#comparison h1').focus({preventScroll:true});window.scrollTo(0,0)}
      else{
        $('#comparison').innerHTML=''
        const control=previousList?.id && document.querySelector('[data-pick="'+previousList.id+'"]')
        const focus=control?.getClientRects().length?control:$('#count')
        focus.focus({preventScroll:true})
        if(previousList)window.scrollTo(0,previousList.y)
        else focus.scrollIntoView({block:'start'})
      }
      paintSelection()
    }else if(target){
      $('#comparison h1').focus({preventScroll:true})
      window.scrollTo(0,0)
    }
  }
  const dest=document.getElementById(location.hash.slice(1))
  if(dest?.classList.contains('entry')){
    dest.closest('details').open=true
    visit(dest)
  }
}
// Store only UI context. Search terms stay out of the URL.
function savePosition(target){
  const open=all('details[open][id]').map(el=>el.id)
  const index=all('a').indexOf(target)
  history.replaceState({open,index,y:scrollY},'')
}
function restorePosition(){
  const state=history.state
  if(!state?.open)return false
  for(const id of state.open){
    const node=document.getElementById(id)
    if(node)node.open=true
  }
  all('a')[state.index]?.focus({preventScroll:true})
  window.scrollTo(0,state.y)
  return true
}
document.addEventListener('click',e=>{
  const anchor=e.target.closest('a')
  if(!anchor)return
  if(anchor.hash==='#compare' && !inComparison && page==='compare'){
    const visible=all('[data-pick]').filter(b=>{
      const r=b.getBoundingClientRect()
      return r.height && r.top>=0 && r.bottom<tray.getBoundingClientRect().top
    })
    const near=visible.find(b=>chosen.includes(b.dataset.pick))||visible[0]
    previousList={y:scrollY,id:near?.dataset.pick}
    put('previousList',previousList)
    put('browseOpens',all('details[open][id]').map(el=>el.id))
  }
  if(page==='compare' && anchor.origin===location.origin && anchor.pathname!==location.pathname && !e.ctrlKey && !e.metaKey){
    put('fromCompare',anchor.pathname+anchor.hash)
  }
  if(anchor.pathname!==location.pathname||anchor.origin!==location.origin)savePosition(anchor)
})
if(page==='compare'){
  setupBrowse()
  if(location.hash==='#compare'){
    previousList=get('previousList',null)
    for(const id of get('browseOpens',[])){
      const node=document.getElementById(id)
      if(node)node.open=true
    }
  }
  // A link back to the same fragment does not trigger hashchange.
  document.addEventListener('click',e=>{
    const a=e.target.closest('a')
    if(a && inComparison && a.hash==='#compare' && !e.metaKey && !e.ctrlKey){
      e.preventDefault()
      route()
    }
  })
}
if(page==='checklist')checklist()
paintSelection()
route()
window.addEventListener('hashchange',route)
window.addEventListener('pageshow',e=>{
  if(e.persisted){
    const prior=chosen.join()
    chosen=get('chosen',chosen)
    if(inComparison&&chosen.length>=2&&chosen.join()!==prior)compare()
    paintSelection()
    if(!inComparison || chosen.length<2)route()
    restorePosition()
  }
})
document.documentElement.classList.add('js')
if(performance.getEntriesByType('navigation')[0]?.type==='back_forward')restorePosition()
if(page && !['compare','checklist'].includes(page) && get('fromCompare','')===location.pathname+location.hash && history.length>1){
  put('fromCompare','')
  const back=document.createElement('button')
  back.textContent='‹ 一覧・比較に戻る'
  back.onclick=()=>history.back()
  const target=document.getElementById(location.hash.slice(1)) || $('header')
  target.prepend(back)
  // After following another in-page link, history.back() would only undo that jump.
  window.addEventListener('hashchange',()=>back.remove(),{once:true})
}
})()
