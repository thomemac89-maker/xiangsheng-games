import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html', { waitUntil: 'networkidle' });
await page.evaluate(() => {
  if(!document.getElementById('mask').classList.contains('hidden'))document.getElementById('okBtn').click();
  document.querySelectorAll('.lvDialog,.sheet').forEach(s=>s.classList.remove('on'));
  save.quick=true;save.packs={classic:10};renderPacks();
  startOpen('classic',1);
});
await page.waitForTimeout(240);
await page.screenshot({ path: 'v91_quick_mid.png' });
await page.waitForTimeout(900);
await page.screenshot({ path: 'v91_quick_done.png' });
await page.evaluate(() => { $('openMask').classList.remove('on'); startOpen('classic',10); });
await page.waitForTimeout(1400);
await page.screenshot({ path: 'v91_ten.png' });
await browser.close();
