'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium,webkit}=require('playwright');
const html=fs.readFileSync('maps/unified-bread-map.html','utf8');
const items=JSON.parse(html.match(/<script id="bread-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const cluster=fs.readFileSync(process.env.BREAD_CLUSTER,'utf8');
const css=fs.readFileSync(process.env.BREAD_CLUSTER_CSS,'utf8');
const cssDefault=fs.readFileSync(process.env.BREAD_CLUSTER_DEFAULT_CSS,'utf8');
const url='http://localhost/bread.html';
const summaries=[];
(async()=>{
 for(const [engine,driver] of Object.entries({chromium,webkit})){
  const browser=await driver.launch({headless:true});
  try{
   for(const width of [1366,414,375]) for(const colorScheme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height:width===1366?900:896},colorScheme});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
      const path=new URL(route.request().url()).pathname;
      if(route.request().url()===url)return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
      if(path.endsWith('/leaflet.markercluster.js'))return route.fulfill({contentType:'application/javascript',body:cluster});
      if(path.endsWith('/MarkerCluster.css'))return route.fulfill({contentType:'text/css',body:css});
      if(path.endsWith('/MarkerCluster.Default.css'))return route.fulfill({contentType:'text/css',body:cssDefault});
      if(['cyberjapandata.gsi.go.jp','tile.openstreetmap.org'].includes(new URL(route.request().url()).hostname))return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=','base64')});
      return route.fulfill({status:204,body:''});
    });
    await page.goto(url);await page.waitForFunction(()=>typeof window.__breadCheck==='function');
    const state=()=>page.evaluate(()=>window.__breadCheck());
    const search=page.locator('#search');
    const checkCount=async n=>{const a=await state();assert.equal(a.normal,n);assert.equal(a.reference,0);assert.equal(a.coordinateRecords,n);assert.equal(a.shown.length,n)};
    const checkPin=async n=>{assert.equal(await page.locator('#map .leaflet-marker-icon').count(),n)};
    await checkCount(254);
    const beforeBackground=await state();
    const selection=page.locator('#baseMapChoice');
    assert.equal(await selection.inputValue(),'pale');
    assert.equal(await selection.locator('option').count(),3);
    for(const key of ['pale','std','osm','pale']){
     await selection.selectOption(key);
     const prefix=key==='osm'?'https://tile.openstreetmap.org/':'https://cyberjapandata.gsi.go.jp/xyz/'+key+'/';
     await page.waitForFunction(prefix=>{const tiles=[...document.querySelectorAll('#map img.leaflet-tile')];return tiles.length>0&&tiles.every(i=>i.src.startsWith(prefix))},prefix);
     const credit=key==='osm'?'https://www.openstreetmap.org/copyright':'https://maps.gsi.go.jp/development/ichiran.html';
     assert.equal(await page.locator('#map .leaflet-control-attribution a[href="'+credit+'"]').count(),1);
     if(key==='osm')assert.equal(await page.locator('#map img.leaflet-tile').first().getAttribute('referrerpolicy'),'origin');
    }
    assert.deepEqual(await state(),beforeBackground);
    const start=(await state()).groups;assert.equal(start.flat().length,254);assert.equal(start.length,235);assert.equal(start.filter(g=>g.length>1).length,14);
    assert.equal(await page.locator('#map .marker-cluster').count()>0,true);
    for(const [term,n] of [['フロウリッシュ',1],['オイシス',1],['ジラフ',0],['ロティマン',0],['BAKEY',1],['小麦の森 めふ',1],['小麦の森 仁川',1]]){await search.fill(term);await checkCount(n);await checkPin(n)}
    await page.locator('#clear').click();await checkCount(254);
    await page.getByLabel('宝塚市',{exact:true}).uncheck();await checkCount(230);await page.locator('#reset').click();
    await page.locator('#kind').selectOption({label:'店内ベーカリー'});await checkCount(35);await page.locator('#reset').click();
    await page.locator('#next').click();assert.match(await page.locator('#pageinfo').innerText(),/^2 \/ 11$/);
    await search.fill('エビスタ西宮');await checkCount(2);await checkPin(1);assert.equal((await state()).groups[0].length,2);
    await page.locator('#map .leaflet-marker-icon').click();assert.equal(await page.locator('#breadPinPanel .bread-pin-detail').count(),2);
    await page.locator('#breadPinPanel .bread-pin-x').click();
    await search.fill('フロウリッシュ');await page.locator('#map .leaflet-marker-icon').click();
    await page.locator('#breadPinPanel .bread-pin-detail').click();
    assert.match(await page.locator('#detail').innerText(),/清荒神1-17-16/);
    assert.equal(await page.locator('#detail a[href="https://www.instagram.com/flourish.takarazuka/"]').count(),1);
    assert.equal(await page.locator('#detail a[href*="wkobe.jp"]').count(),1);
    await page.locator('#detail .detail-map-return').click();
    assert.equal(await page.locator('#breadPinPanel').isVisible(),true);
    await page.locator('#reset').click();
    // Cluster counts vary with viewport and pending map movement; count underlying represented stores.
    const allPinsRepresented=()=>page.waitForFunction(()=>Array.from(document.querySelectorAll('#map .leaflet-marker-icon')).reduce((n,e)=>{const t=e.textContent.trim();return n+(/^\d+$/.test(t)?Number(t):1)},0)===254,{},{timeout:10000});
    await allPinsRepresented();
    for(let i=0;i<4;i++)await page.getByRole('button',{name:'拡大',exact:true}).click();
    assert.equal(await page.locator('#map .leaflet-marker-icon').count()>0,true);
    for(let i=0;i<4;i++)await page.getByRole('button',{name:'縮小',exact:true}).click();
    await page.getByRole('link',{name:'表示中のピン全体が収まるように表示'}).click();
    await checkCount(254);await allPinsRepresented();
    assert.deepEqual(errors,[]);
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);assert.equal(overflow,false);
    summaries.push({engine,width,colorScheme,status:'pass'});console.log(JSON.stringify(summaries.at(-1)));
    await page.close();
   }
  }finally{await browser.close()}
 }
 assert.equal(summaries.length,12);
})().catch(e=>{console.error(e);process.exitCode=1});
