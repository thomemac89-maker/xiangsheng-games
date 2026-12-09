import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html', { waitUntil: 'networkidle' });
await page.evaluate(async () => {
  if(!document.getElementById('mask').classList.contains('hidden'))document.getElementById('okBtn').click();
  save.lv = 40; save.packs.shiny = 5; renderPacks();
  startOpen('shiny');
  $('pack3d').click(); $('pack3d').click();
  await new Promise(r => setTimeout(r, 800));
  document.querySelectorAll('.lvDialog').forEach(s=>s.classList.remove('on'));
});
await page.waitForTimeout(400);
await page.screenshot({ path: 'v92_staged2.png' });
// 十连网格（名字在下方）干净截图
await page.evaluate(() => {
  document.getElementById('openMask').classList.remove('on');
  document.querySelectorAll('.lvDialog').forEach(s=>s.classList.remove('on'));
  save.packs.classic = 10; renderPacks();
  startOpen('classic', 10);
});
await page.waitForTimeout(1200);
await page.evaluate(() => document.querySelectorAll('.lvDialog').forEach(s=>s.classList.remove('on')));
await page.screenshot({ path: 'v92_ten2.png' });
await browser.close();
