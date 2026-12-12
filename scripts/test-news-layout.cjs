// Run with Node.js and Playwright (Chromium and WebKit).
'use strict';
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { join } = require('node:path');
const { chromium, webkit } = require('playwright');

async function check(engine) {
  const browser = await engine.launch();
  try {
    for (const width of [320, 360, 375, 390, 428, 768, 1280]) {
      const mobile = width < 768;
      const page = await browser.newPage({ viewport: { width, height: 800 },
        isMobile: mobile, hasTouch: mobile, locale: 'ja-JP' });
      await page.route(/^https?:/, route => route.abort());
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const open = (file, dir = '.') => page.goto(pathToFileURL(join(dir, file)).href);
      const label = engine.name() + ' ' + width;
      const file = 'driving/news/20260727.html';
      const measure = () => page.evaluate(() => {
        const paragraphs = [...document.querySelectorAll('.item p')];
        return { total: document.documentElement.scrollWidth, count: paragraphs.length,
          overflow: paragraphs.filter(p => p.scrollWidth > p.clientWidth).length };
      });
      if (process.env.BASELINE && width === 320) {
        await open(file, process.env.BASELINE);
        console.log(label, 'before', await measure());
      }
      await open(file);
      const box = await measure();
      console.log(label, box);
      assert.ok(box.count > 0 && box.total <= width && box.overflow === 0);
      for (const [date, section] of [['20261019', '#news1'], ['20261109', '#kinosaki']]) {
        await open('driving/news/' + date + '.html');
        assert.ok(await page.locator(section + ' .source a').count() > 0);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

(async () => {
  for (const engine of [chromium, webkit]) await check(engine);
})().catch(error => { console.error(error); process.exitCode = 1; });
