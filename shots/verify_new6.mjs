import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR');
await page.waitForTimeout(3200);
const r = await page.evaluate(() => {
  const out = {};
  for (const name of ['栾云平', '赵魁然', '宁培楷']) {
    const c = ALL.find(x => x.name === name);
    if (!c) { out[name] = 'NOT FOUND'; continue; }
    const a = albumImgs(c) || [];
    out[name] = { rare: c.rare, photos: a.length, lens: a.map(x => String(x).length) };
  }
  return out;
});
console.log(JSON.stringify(r, null, 2));
await browser.close();
