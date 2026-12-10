import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p = await ctx.newPage();
await p.addInitScript(() => { setInterval(() => { const a = document.getElementById('annMask'); if (a) a.style.display = 'none'; }, 250); });
await p.goto('http://127.0.0.1:4220/index.html#admin', { waitUntil: 'load', timeout: 120000 });
await p.waitForTimeout(7000);
const chain = await p.evaluate(() => {
  let el = document.querySelector('.aTab[data-p="grade"]');
  const out = [];
  while (el && out.length < 12) {
    const cs = getComputedStyle(el);
    out.push({ tag: el.tagName, id: el.id || '', cls: (el.className || '').toString().slice(0, 60), disp: cs.display, vis: cs.visibility, h: el.getBoundingClientRect().height });
    el = el.parentElement;
  }
  return out;
});
console.log(JSON.stringify(chain, null, 1));
await b.close();
