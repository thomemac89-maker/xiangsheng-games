import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto('http://127.0.0.1:8932/index.html'); await page.waitForTimeout(3000);
const r = await page.evaluate(() => {
  const ids = PACKS.map(p => ({ id: p.id, name: p.name, size: p.size }));
  const xall = ALL.filter(c => c.rare === 'X').map(c => c.key);
  const xcode = codexAll().filter(c => c.rare === 'X').map(c => c.key);
  const excl = EXCL_KEYS;
  const gotExcl = Object.keys(save.got).filter(k => excl.includes(k));
  return { ids, xall, xcode, excl, gotExcl, savePacks: save.packs };
});
console.log(JSON.stringify(r, null, 2));
await browser.close();
