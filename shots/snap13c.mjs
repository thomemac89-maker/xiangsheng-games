import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html', { waitUntil: 'networkidle' });
await page.evaluate(() => {
  if(!document.getElementById('mask').classList.contains('hidden'))document.getElementById('okBtn').click();
  gainExpByRarity=()=>{};
  save.lv=30; save.packs.master=5; renderPacks();
  const ssr = ALL.find(c => c.rare === 'SSR'); const nn = ALL.find(c => c.type === 'master');
  let i=0; window._od=drawCard; drawCard=()=>(++i%2===0?ssr:nn);
  startOpen('master');
  $('pack3d').click();
  setTimeout(()=>$('pack3d').click(),600);
});
await page.waitForTimeout(1400);
await page.evaluate(() => { drawCard=window._od; document.querySelectorAll('.lvDialog').forEach(s=>s.classList.remove('on')); });
await page.waitForTimeout(150);
await page.screenshot({ path: 'v94_bigcard2.png' });
await browser.close();
