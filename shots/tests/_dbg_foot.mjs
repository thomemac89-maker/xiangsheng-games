import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p = await ctx.newPage();
await p.addInitScript(() => { setInterval(() => { const a = document.getElementById('annMask'); if (a) a.style.display = 'none'; }, 250); });
await p.goto('http://127.0.0.1:4220/index.html#admin', { waitUntil: 'load', timeout: 120000 });
await p.waitForTimeout(6500);
await p.evaluate(() => { const m = document.getElementById('aMain'); if (m) { m.classList.remove('ahidden'); m.style.display = 'block'; } });
await p.click('.aTab[data-p="grade"]');
await p.waitForTimeout(1000);
const r = await p.evaluate(() => {
  const f = document.getElementById('grFoot');
  const cs = getComputedStyle(f);
  const rect = f.getBoundingClientRect();
  let el = f.parentElement, chain = [];
  while (el && chain.length < 6) { const c = getComputedStyle(el); chain.push({ id: el.id || el.className.toString().slice(0, 24), pos: c.position, of: c.overflow, tr: c.transform }); el = el.parentElement }
  return { pos: cs.position, bottom: cs.bottom, rect: { top: rect.top, h: rect.height }, scrollY: window.scrollY, docH: document.documentElement.scrollHeight, chain };
});
console.log(JSON.stringify(r, null, 1));
await b.close();
