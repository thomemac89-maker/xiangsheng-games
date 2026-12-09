import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 880, height: 1200 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
await p.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/answer_v117.html', { waitUntil: 'load' });
await p.waitForTimeout(300);
const info = await p.evaluate(() => ({
  width: document.documentElement.scrollWidth,
  height: document.documentElement.scrollHeight,
  imgs: [...document.images].map(i => ({ ok: i.complete && i.naturalWidth > 0, src: i.getAttribute('src') }))
}));
console.log(JSON.stringify(info));
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/answer_v117.png', fullPage: true });
await b.close();
