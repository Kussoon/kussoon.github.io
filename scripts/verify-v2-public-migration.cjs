'use strict';
// Integration regression: use the candidate public URLs with the entire old /v2/
// HTTP namespace deliberately disabled. No deployment, analytics or external calls.
const assert=require('node:assert/strict'), http=require('node:http'), fs=require('node:fs/promises'), path=require('node:path');
const root=path.resolve(__dirname,'..');
const {chromium,webkit}=require(require.resolve('playwright',{paths:[path.join(root,'v2/tests/browser')]}));
const type={'.html':'text/html; charset=utf-8','.js':'application/javascript','.json':'application/json','.topojson':'application/json','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const mount={'/games/':process.env.GAMES_CHECKOUT,'/hyogo/':process.env.HYOGO_CHECKOUT};
for(const val of Object.values(mount))assert(val,'candidate checkout required');
const server=http.createServer(async(req,res)=>{
 try{
  const url=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(url.startsWith('/v2/'))return res.writeHead(404).end();
  const prefix=Object.keys(mount).find(p=>url.startsWith(p)),base=prefix?path.resolve(mount[prefix]):root;
  let file=path.resolve(base,'.'+(prefix?'/'+url.slice(prefix.length):url));
  if(file!==base&&!file.startsWith(base+path.sep))return res.writeHead(403).end();
  if((await fs.stat(file)).isDirectory())file=path.join(file,'index.html');
  const data=await fs.readFile(file);
  res.writeHead(200,{'Content-Type':type[path.extname(file)]||'application/octet-stream'}).end(data);
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 try{
  const manifest=JSON.parse(await fs.readFile(path.join(root,'maps/data/national/2026-common/national-2026-pilot/manifest.json'),'utf8'));
  assert.equal(new Set(manifest.entries.map(x=>x.pref)).size,47);
  for(const entry of manifest.entries){
   const response=await fetch(origin+'/maps/data/national/2026-common/'+entry.source);
   assert(response.ok,'new data URL: '+entry.pref);
   const data=await response.json();assert(data.objects.municipalities.geometries.length>0,'empty prefecture: '+entry.pref);
  }
  console.log('PASS 47 prefecture data URLs and geometry without V2');
  for(const engine of ['chromium','webkit']){
   const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true});
   const failed=[];
   const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
   await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
   try{
    async function run(name,fn){
     const page=await context.newPage(),errors=[],failures=[],old=[];
     page.on('pageerror',e=>errors.push(e.message));
     page.on('request',r=>{if(r.url().startsWith(origin+'/v2/'))old.push(r.url());});
     page.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400&&!r.url().endsWith('/favicon.ico'))failures.push(r.status()+' '+r.url());});
     try{await fn(page);assert.deepEqual(errors,[],name+' JS errors');assert.deepEqual(failures,[],name+' missing assets');assert.deepEqual(old,[],name+' V2 requests');console.log('PASS '+engine+' '+name);}
     catch(error){failed.push(name+': '+error.message);console.error('FAIL '+engine+' '+name,error.message,'JS errors:',errors,'missing:',failures,'V2 requests:',old);}
     finally{await page.close();}
    }
    await run('national map: search, zoom, readings, fullscreen, quiz',async page=>{
     await page.goto(origin+'/maps/national-municipalities.html?studyPref=28');
     await page.waitForFunction(()=>window.KussoonV2ProgressivePreview?.controller.snapshot().count===1905,{},{timeout:90000});
     await page.fill('#placeSearch','西宮');
     await page.locator('#searchResults button').first().waitFor();
     await page.fill('#placeSearch','');
     // studyPref is a nationwide focused view; the quiz is intentionally available only in prefecture detail mode.
     await page.goto(origin+'/maps/national-municipalities.html?pref=28');
     await page.waitForFunction(()=>!document.querySelector('#quizStart').disabled,{},{timeout:90000});
     await page.click('#mapZoomIn');await page.click('#mapZoomOut');
     await page.click('#mapReadingToggle');assert.equal(await page.locator('#mapReadingToggle').getAttribute('aria-pressed'),'true');
     await page.click('#mapFullscreen');await page.click('#mapFullscreen');
     // The existing public stylesheet deliberately hides the experimental quiz panel.
     // Test the underlying quiz controller without changing that accepted display policy.
     await page.locator('#quizStart').evaluate(el=>el.click());assert.equal(await page.locator('#quizChoices button').count(),4);
     await page.locator('#quizChoices button').first().evaluate(el=>el.click());await page.locator('#quizStop').evaluate(el=>el.click());
    });
    await run('Hyogo 10 regions / 49 areas',async page=>{
     await page.goto(origin+'/hyogo/v2-study-region.html');
     await page.waitForFunction(()=>document.querySelector('#regions').children.length===10);
     let count=0;for(const b of await page.locator('#regions button').all()){await b.click();count+=await page.locator('#items .item').count();}assert.equal(count,49);
    });
    for(const n of [1,2])await run('Hyogo quiz '+n,async page=>{
     await page.goto(origin+'/hyogo/v2-quiz'+n+'.html');
     await page.waitForFunction(()=>!document.querySelector('#start').disabled,{},{timeout:90000});
     assert.equal(await page.locator('#map path.land').count(),49);
     await page.click('#start');await page.locator('#question').waitFor();
     if(n===2){assert.equal(await page.locator('#choices button').count(),4);await page.locator('#choices button').first().click();}
     await page.click('#plus');await page.click('#minus');await page.click('#quit');
     assert((await page.locator('#question').textContent()).includes('終了'));
    });
    await run('wani-tataki start / pause',async page=>{
     await page.goto(origin+'/games/wani-tataki/');await page.click('#start');
     await page.waitForFunction(()=>!document.querySelector('#pause').disabled);
     await page.click('#pause');assert((await page.locator('#message').textContent()).includes('一時停止'));
    });
    await run('coaster-3d draw / ride',async page=>{
     await page.goto(origin+'/games/coaster-3d/');const b=await page.locator('#canvas').boundingBox();assert(b);
     await page.mouse.move(b.x+b.width*.08,b.y+b.height*.43);await page.mouse.down();
     for(const [x,y] of [[.22,.2],[.36,.3],[.50,.7],[.62,.45],[.78,.65],[.92,.7]])await page.mouse.move(b.x+b.width*x,b.y+b.height*y,{steps:10});
     await page.mouse.up();assert(await page.locator('#go').isEnabled());await page.click('#go');
     await page.locator('#quit').waitFor({timeout:15000});await page.click('#quit');
    });
   }finally{await browser.close();}
   assert.deepEqual(failed,[],engine+' failed scenarios');
  }
 }finally{await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
