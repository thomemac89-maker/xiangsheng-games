import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';

const html = 'file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/plan.html';
const outDir = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const context = await browser.newContext({ viewport: { width: 980, height: 1400 }, deviceScaleFactor: 2 });
const page = await context.newPage();
await page.goto(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);

for (let i = 1; i <= 3; i++) {
  const el = page.locator(`#p${i}`);
  await el.screenshot({ path: `${outDir}/plan-p${i}.png` });
  const box = await el.boundingBox();
  console.log(`p${i}: ${Math.round(box.width)}x${Math.round(box.height)} css px -> ${Math.round(box.width*2)}x${Math.round(box.height*2)} device px`);
}
await browser.close();
console.log('done');
