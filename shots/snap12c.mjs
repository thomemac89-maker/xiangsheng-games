import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html', { waitUntil: 'networkidle' });
await page.evaluate(() => {
  if(!document.getElementById('mask').classList.contains('hidden'))document.getElementById('okBtn').click();
  gainExpByRarity = () => {};
  save.packs.master = 6; renderPacks();
  startOpen('master');
});
await page.waitForTimeout(200);
await page.evaluate(() => { $('pack3d').click(); $('pack3d').click(); $('pack3d').click(); $('pack3d').click(); $('pack3d').click(); });
await page.waitForTimeout(2600);
await page.screenshot({ path: 'v93_staged3.png' });
await browser.close();
