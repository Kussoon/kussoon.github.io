const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'../..');
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.geojson':'application/json'};
const server=http.createServer((req,res)=>{const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+path.sep)){res.writeHead(403).end();return}let f=p;if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!fs.existsSync(f)){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const address='http://127.0.0.1:'+server.address().port+'/reading/dialect-map/';
 for(const [engine,name,viewport] of [[chromium,'desktop-chromium',{width:1240,height:900}],[webkit,'mobile-webkit',{width:390,height:844}]]){
  const browser=await engine.launch({headless:true});
  try{
   const page=await browser.newPage({viewport,deviceScaleFactor:1,isMobile:name.includes('mobile'),hasTouch:name.includes('mobile')});
   await page.route('https://cloud.umami.is/**',route=>route.fulfill({status:200,body:'',contentType:'application/javascript'}));
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url()+' '+r.status())});
   await page.goto(address);await page.waitForFunction(()=>document.querySelectorAll('#word-grid .word-option').length===60);
   await page.locator('.pin').first().waitFor();
   assert.equal(await page.locator('#map-shapes path').count(),47);assert.equal(await page.locator('#stat-rows').innerText(),'1407');assert((await page.locator('.release-meta').innerText()).includes('Version 1.0.0'));assert.equal(await page.locator('footer .footer-links a[href="/reading/"]').count(),1);
   assert.equal(await page.locator('#record-list .record-card').count(),38);
   assert.equal(await page.locator('#map .inset').getAttribute('y'),'430');
   assert(await page.evaluate(()=>{const b=document.querySelector('#map .inset').getBBox(),o=document.querySelector('#map-shapes path[data-pref="47"]').getBBox();return b.x<220&&b.y>325&&o.x>=b.x&&o.x+o.width<=b.x+b.width&&o.y>=b.y&&o.y+o.height<=b.y+b.height;}));
   await page.locator('#word').click();assert(await page.locator('#word-menu').isVisible());
   assert.equal(await page.locator('#word').getAttribute('aria-expanded'),'true');
   assert.equal(await page.locator('#word-grid .word-option').count(),60);
   assert.equal(await page.locator('#word-grid').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),3);
   const pos=await page.locator('#word-grid .word-option').evaluateAll(es=>es.slice(0,4).map(e=>({x:e.offsetLeft,y:e.offsetTop})));assert(pos[0].y===pos[1].y&&pos[1].y===pos[2].y&&pos[0].x<pos[1].x&&pos[1].x<pos[2].x&&pos[3].y>pos[0].y);
   assert.equal(await page.evaluate(()=>document.activeElement.dataset.word),'3');await page.keyboard.press('ArrowDown');assert.equal(await page.evaluate(()=>document.activeElement.dataset.word),'6');await page.keyboard.press('Escape');assert(await page.locator('#word-menu').isHidden());assert.equal(await page.evaluate(()=>document.activeElement.id),'word');
   const choose=async n=>{await page.locator('#word').click();await page.locator('.word-option[data-word="'+n+'"]').click();assert(await page.locator('#word-menu').isHidden());assert.equal(await page.locator('#word').getAttribute('data-value'),n);};
   const labels=await page.locator('.pin-label:not(.placed-hidden)').count();assert(labels>=20,'too few direct labels '+labels);
   assert(await page.evaluate(()=>{const inset=document.querySelector('#map .inset').getBoundingClientRect(),ok=document.querySelector('.pin[aria-label^="沖縄県"] .pin-label'),dot=ok.parentElement.getBoundingClientRect(),l=ok.getBoundingClientRect();if(ok.classList.contains('placed-hidden')||Math.hypot((l.left+l.right-dot.left-dot.right)/2,(l.top+l.bottom-dot.top-dot.bottom)/2)>160)return false;return [...document.querySelectorAll('.pin:not([aria-label^="沖縄県"]) .pin-label:not(.placed-hidden)')].every(n=>{const b=n.getBoundingClientRect();return b.right<=inset.left||b.left>=inset.right||b.bottom<=inset.top||b.top>=inset.bottom;});}));
   const osaka=page.locator('.pin[aria-label^="大阪府"]');assert((await osaka.getAttribute('aria-label')).includes('やかましい'));
   await page.selectOption('#region','kinki');await page.waitForFunction(()=>document.querySelectorAll('.pin').length===6);
   assert((await page.locator('#record-list').innerText()).includes('やかましい'));
   await page.locator('.pin[aria-label^="大阪府"] .pin-label').click();await page.locator('#selected .record-card').waitFor();
   await page.locator('#selected .form-button').filter({hasText:'やかましい'}).click();assert((await page.locator('#selected .record-detail').innerText()).includes('辞書'));
   assert.equal(await page.locator('#selected a').count(),0);assert.equal(await page.locator('#record-list a').count(),0);
   await page.locator('#selected .close').click();assert(await page.locator('#selected').isHidden());
   await page.locator('#zoom-reset').click();await choose('1');assert((await page.locator('#record-list').innerText()).includes('あかん'));
   await page.locator('#current-sources summary').click();assert(await page.locator('#source-list a').first().isVisible());assert((await page.locator('#source-list').innerText()).includes('あかん'));
   await page.locator('#all-sources summary').first().click();assert.equal(await page.locator('#all-source-list .word-sources').count(),60);
   await choose('13');assert((await page.locator('#record-list').innerText()).includes('んー'));
   await choose('60');await page.locator('.pin').first().waitFor();assert((await page.locator('#record-list .record-card').count())>=20);
   assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
   await choose('1');await page.locator('#next').click();assert.equal(await page.locator('#word').getAttribute('data-value'),'2');await page.locator('#prev').click();assert.equal(await page.locator('#word').getAttribute('data-value'),'1');
   assert.deepEqual(errors,[]);console.log(name,'passed; 3-column selector, Okinawa bottom-left, 38 prefectures for うるさい,',labels,'labels, no horizontal overflow/errors');
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
