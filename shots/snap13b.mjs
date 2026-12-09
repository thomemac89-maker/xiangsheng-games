import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html', { waitUntil: 'networkidle' });
await page.evaluate(() => {
  if(!document.getElementById('mask').classList.contains('hidden'))document.getElementById('okBtn').click();
  gainExpByRarity=()=>{};
  save.packs={classic:4,shiny:2,master:5,golden:1,women:1};renderPacks();
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'v94_home.png' });
// 特殊包SSR大图
await page.evaluate(() => {
  const ssr = ALL.find(c => c.rare === 'SSR'); const nn = ALL.find(c => c.type === 'master');
  let i=0; window._od=drawCard; drawCard=()=>(++i%2===0?ssr:nn);
  startOpen('master'); $('pack3d').click();
});
await page.waitForTimeout(500);
await page.evaluate(() => drawCard=window._od);
await page.evaluate(() => document.querySelectorAll('.lvDialog').forEach(s=>s.classList.remove('on')));
await page.waitForTimeout(200);
await page.screenshot({ path: 'v94_bigcard.png' });
await browser.close();
