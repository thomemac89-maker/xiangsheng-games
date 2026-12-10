import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const SHOT = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/ad_video/frames';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p = await ctx.newPage();
await p.addInitScript(() => { setInterval(() => { const a = document.getElementById('annMask'); if (a) a.style.display = 'none'; }, 250); });
await p.goto('http://127.0.0.1:4220/index.html#admin', { waitUntil: 'load', timeout: 120000 });
await p.waitForTimeout(6500);
await p.evaluate(() => {
  const m = document.getElementById('aMain'); if (m) { m.classList.remove('ahidden'); m.style.display = 'block'; }
  document.querySelectorAll('#adminRoot > div').forEach(d => { if (/登录/.test(d.textContent || '')) d.style.display = 'none' });
});
await p.click('.aTab[data-p="grade"]');
await p.waitForTimeout(1200);
/* 选两张，让底部操作条呈现选中状态 */
await p.evaluate(() => {
  [...document.querySelectorAll('#grList .grItem')].filter(e => !e.classList.contains('no')).slice(0, 2).forEach(e => e.click());
  const list = document.getElementById('grList');
  list.scrollIntoView({ block: 'start' });
  window.scrollBy(0, 160);
});
await p.waitForTimeout(600);
await p.screenshot({ path: `${SHOT}/v1268_admin_grade_list.png` });
console.log('shot ok');
await b.close();
