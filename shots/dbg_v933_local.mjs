import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { localStorage.setItem('ann_v933', '1') });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push('PE ' + String(e).slice(0, 200)));
p.on('console', m => { if (m.type() === 'error') errs.push('CE ' + m.text().slice(0, 200)) });
await p.goto('http://127.0.0.1:4173/?sharecode=DGZL52ZCWR#admin', { waitUntil: 'load', timeout: 30000 });
await p.waitForTimeout(1800);
const r = await p.evaluate(() => ({
  cloud: !!cloud,
  tab: document.querySelector('.aTab[data-p="log"]')?.textContent,
  hasVisual: typeof ovFbVisual === 'function',
  hasMini: typeof ovMiniCard === 'function',
  adminHidden: document.getElementById('aMain').classList.contains('ahidden')
}));
console.log(JSON.stringify(r), 'errs', errs);
await b.close();
