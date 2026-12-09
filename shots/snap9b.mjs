import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/index.html', { waitUntil: 'networkidle' });
await page.evaluate(() => {
  if(!document.getElementById('mask').classList.contains('hidden'))document.getElementById('okBtn').click();
  document.querySelectorAll('.lvDialog,.sheet').forEach(s=>s.classList.remove('on'));
  save.packs={classic:3,shiny:2,master:4,ten:1};save.quick=false;renderPacks();
  document.getElementById('quickBtn').click();
});
await page.screenshot({ path: 'v9_home.png' });
await page.evaluate(() => {
  document.querySelectorAll('.sheet,.lvDialog').forEach(s=>s.classList.remove('on'));
  curFilter='all';curRareFilter='all';buildFilters();buildGrid();
  document.getElementById('codexSheet').classList.add('on');
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'v9_codex2.png' });
await browser.close();
