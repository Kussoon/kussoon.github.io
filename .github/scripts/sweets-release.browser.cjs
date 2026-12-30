'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, webkit } = require('playwright');

const root = path.resolve(__dirname, '../..');
const fixtures = process.env.KUSSOON_SWEETS_FIXTURES;
const out = process.env.KUSSOON_BROWSER_ARTIFACTS;
const url = 'http://localhost/maps/unified-sweets-map.html';
const files = new Map([
  ['leaflet.js', 'leaflet.js'],
  ['leaflet.css', 'leaflet.css'],
  ['leaflet.markercluster.js', 'cluster.js'],
  ['MarkerCluster.css', 'MarkerCluster.css'],
  ['MarkerCluster.Default.css', 'MarkerCluster.Default.css']
]);

async function loadMap(page, html) {
  await page.route('**/*', async route => {
    const request = route.request().url();
    if (request === url) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    const resource = new URL(request);
    const name = files.get(path.basename(resource.pathname));
    if (name && ['unpkg.com', 'cdn.jsdelivr.net'].includes(resource.hostname)) {
      const body = await fs.readFile(path.join(fixtures, name), 'utf8');
      if (name === 'cluster.js') {
        // Observe Leaflet's real map and markers without changing the production HTML.
        return route.fulfill({ contentType: 'application/javascript', body: body + '\n;(' + observeLeaflet.toString() + ')();' });
      }
      return route.fulfill({ headers: { 'access-control-allow-origin': '*' },
        contentType: name.endsWith('.js') ? 'application/javascript' : 'text/css', body });
    }
    if (['cyberjapandata.gsi.go.jp','tile.openstreetmap.org'].includes(resource.hostname)) return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=','base64')});
    return route.abort();
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.releaseMap && window.releasePins.length);
}

function observeLeaflet() {
  window.releasePins = [];
  const createMap = L.map;
  const createMarker = L.marker;
  L.map = (...args) => {
    window.releaseMap = createMap(...args);
    return window.releaseMap;
  };
  L.marker = (...args) => {
    const marker = createMarker(...args);
    window.releasePins.push(marker);
    return marker;
  };
}

async function searchStore(page, store) {
  await page.fill('#search', store.store_name);
  const match = page.locator('#list .item').filter({ has: page.getByText(store.store_name, { exact: true }) });
  assert.equal(await match.count(), 1, store.store_name);
  await page.waitForFunction(([lat, lng]) => window.releasePins.some(marker => {
    const point = marker.getLatLng();
    return marker.getElement()?.isConnected && point.lat === lat && point.lng === lng;
  }), [store.latitude, store.longitude], { timeout: 6000 }).catch(async error => {
    const pins = await page.locator('#map .leaflet-marker-icon').evaluateAll(elements =>
      elements.map(el => el.title || el.innerText));
    throw new Error(store.store_name + ' expected marker missing. Map shows ' + JSON.stringify(pins), { cause: error });
  });
  return match;
}

async function checkMap(page, release, report) {
  const stores = JSON.parse(await page.locator('#storedata').textContent());
  const visible = stores.filter(s => s.map_display === 'normal');
  const byId = new Map(stores.map(s => [s.store_id, s]));
  const count = page.locator('#display-count');
  const reset = page.locator('#reset');
  assert.equal(stores.length, release.public_html_records);
  assert.equal(byId.size, stores.length);
  assert.equal(visible.length, release.initial_display_records);
  const audited = JSON.parse(await fs.readFile(path.join(root,
    'v2/verification/sweets-s2-coordinate-audit/20261112-final/browser-adopted-24.json'), 'utf8'));
  assert.equal(audited.length, 24);
  const hiddenAudit=audited.filter(({store_id})=>!byId.has(store_id)).map(x=>x.store_id).sort();
  assert.deepEqual(hiddenAudit,['KSS-28207-ITM-061','KSS-28207-ITM-062','KSS-28207-ITM-063','KSS-28214-TK066'].sort());
  const digest=require('node:crypto').createHash('sha256').update(await page.locator('#storedata').textContent()).digest('hex');
  assert.equal(digest,release.coordinate_release.payload_sha256);
  assert.ok(stores.every(s=>s.coordinate_source&&s.coordinate_accuracy&&s.map_display==='normal'));
  report.initial_count = await count.innerText();
  assert.equal(report.initial_count, '通常掲載 390店／参考候補 0店／表示合計 390店');
  assert.equal(await page.locator('#city-counts').textContent(), '西宮 135店｜芦屋 58店｜尼崎 74店｜宝塚 70店｜伊丹 53店');
  assert.equal(await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches), report.scheme === 'dark');
  assert.equal(await page.locator('.page-release span').first().innerText(), 'Ver. ' + release.html_version);
  report.checks.push('release, IDs, initial count and all five city totals');
  const mapView=()=>page.evaluate(()=>({center:window.releaseMap.getCenter(),zoom:window.releaseMap.getZoom()}));
  const oldView=await mapView();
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
  assert.deepEqual(await mapView(),oldView);
  assert.equal(await count.innerText(),report.initial_count);
  report.checks.push('three backgrounds, attribution and preserved map position');

  await page.evaluate(() => { window.releaseMap.setZoom(13, { animate: false }); });
  await page.locator('#map .marker-cluster').first().waitFor({ state: 'visible' });
  await page.evaluate(() => { window.releaseMap.setZoom(14, { animate: false }); });
  await page.waitForFunction(() => !document.querySelector('#map .marker-cluster'));
  await page.locator('.leaflet-control-all a').click();
  await page.screenshot({ path: path.join(out, 'overview-' + report.name + '.png'), fullPage: true });
  const legend = page.locator('.map-legend-control summary');
  await legend.click();
  assert(await page.locator('.map-legend-content').isVisible());
  await legend.click();
  assert(await page.locator('.map-legend-content').isHidden());
  report.checks.push('clusters at zoom 13, individual pins at 14, overview and legend');

  const targets = visible.filter(s => s.store_id.includes('N20261201') || release.added_html_ids.includes(s.store_id));
  assert.equal(targets.length, 17);
  for (const store of targets) {
    const item = await searchStore(page, store);
    await item.click();
    const detail = page.locator('#detail');
    await detail.waitFor({ state: 'visible' });
    assert((await detail.innerText()).includes(store.address), store.store_name);
    const links = await detail.locator('a[target="_blank"]').evaluateAll(as => as.map(a => a.href));
    const official = store.official_url || store.official_sns;
    assert(links.includes(new URL(official).href), store.store_name + ' ' + official);
  }
  report.checks.push('17 December additions and reinstatements, exact addresses, external links and rendered coordinates');

  const series = ['KSS-28214-TK047', 'KSS-28214-TK027', 'KSS-28202-21', 'KSS-28214-TK031', 'KSS-28207-ITM-004'];
  for (let repeat = 0; repeat < 2; repeat++) {
    for (const id of series) await searchStore(page, byId.get(id));
  }
  await page.locator('#map .leaflet-marker-icon').first().click();
  const panel = page.locator('#sweetPinPanel');
  assert.equal(await panel.getByText('公式', { exact: true }).getAttribute('href'), 'http://lacroix.jp/');
  await panel.locator('.sweet-pin-detail').click();
  await page.locator('#detail .detail-map-return').click();
  assert(await panel.isVisible());
  const chouseido = await searchStore(page, byId.get('KSS-28214-TK047'));
  await chouseido.click();
  const detailText = await page.locator('#detail').innerText();
  assert(detailText.includes('宝塚市山本中3-17-9'));
  assert(!/ピンの位置|入口未確認|住所に基づく暫定位置/.test(detailText));
  report.checks.push('10 consecutive marker searches, official link, detail and return, Choseido address');

  const zoom = await page.evaluate(() => window.releaseMap.getZoom());
  await page.locator('.leaflet-control-zoom-in').click();
  await page.waitForFunction(z => window.releaseMap.getZoom() > z, zoom);
  await page.locator('.leaflet-control-zoom-out').click();
  await page.waitForFunction(z => window.releaseMap.getZoom() === z, zoom);
  await page.locator('.leaflet-control-all a').click();
  await reset.click();
  await page.locator('#cities input').first().uncheck();
  assert((await count.innerText()).includes('表示合計 255店'));
  await reset.click();
  await page.locator('input[name=category][value="和菓子"]').check();
  assert.notEqual(await count.innerText(), report.initial_count);
  await reset.click();
  assert.equal(await count.innerText(), report.initial_count);
  report.checks.push('zoom controls, city, category and reset');

  for (const [term, size] of [['宝塚阪急', 21], ['伊孑志1-5-10', 2]]) {
    await page.fill('#search', term);
    assert.equal(await page.locator('#list .item').count(), size);
    const shared = page.locator('#map .pin.multi');
    await shared.first().waitFor({ state: 'visible' });
    assert.equal(await shared.count(), 1);
    assert.equal(await shared.innerText(), String(size));
    await shared.click();
    assert.equal(await panel.locator('.sweet-pin-detail').count(), size);
    assert.equal(await panel.getByText('公式', { exact: true }).count(), size);
  }
  report.checks.push('one shared pin and all store actions for 21 and 2 stores');

  for (const term of ['BLUE ONION scoop', 'たからづか牛乳 山本店', '新宿中村屋', 'ヒロコーヒー']) {
    await page.fill('#search', term);
    assert.equal(await page.locator('#list .item').count(), 0, term);
    assert((await count.innerText()).includes('表示合計 0店'));
    assert.equal(await page.locator('#map .leaflet-marker-icon').count(), 0);
  }
  await reset.click();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  report.checks.push('hidden and excluded stores absent from results and map, no horizontal overflow');
}

async function main() {
  const html = await fs.readFile(path.join(root, 'maps/unified-sweets-map.html'), 'utf8');
  const manifest = JSON.parse(await fs.readFile(path.join(root, 'data/sweets/manifest.json'), 'utf8'));
  await fs.mkdir(out, { recursive: true });
  const reports = [];
  for (const [engine, type] of Object.entries({ chromium, webkit })) {
    const browser = await type.launch();
    try {
      for (const [width, height] of [[1366, 1000], [428, 926], [375, 667]]) {
        for (const scheme of ['light', 'dark']) {
          const page = await browser.newPage({ viewport: { width, height }, colorScheme: scheme });
          const name = [engine, width, scheme].join('-');
          const report = { name, engine, width, scheme, checks: [], page_errors: [], mock_tile_http_200: 0 };
          reports.push(report);
          page.setDefaultTimeout(10000);
          page.on('pageerror', err => report.page_errors.push(err.message));
          page.on('response', res => {
            if (['cyberjapandata.gsi.go.jp','tile.openstreetmap.org'].includes(new URL(res.url()).hostname) && res.status() === 200) report.mock_tile_http_200++;
          });
          try {
            await loadMap(page, html);
            await checkMap(page, manifest.current_working_master, report);
            assert.deepEqual(report.page_errors, []);
            report.status = 'passed';
            console.log('PASS', name, report.checks);
          } catch (err) {
            report.status = 'failed';
            report.error = String(err);
            console.error('FAIL', name, err);
            process.exitCode = 1;
          } finally {
            await page.screenshot({ path: path.join(out, name + '-' + report.status + '.png'), fullPage: true });
            await page.close();
            await fs.writeFile(path.join(out, 'browser-results.json'), JSON.stringify(reports, null, 2));
          }
        }
      }
    } finally {
      await browser.close();
    }
  }
}

main().catch(err => { console.error(err); process.exitCode = 1; });
