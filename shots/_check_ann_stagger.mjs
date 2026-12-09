import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const URL = process.env.URL || 'http://127.0.0.1:4194/index.html?sharecode=DGZL52ZCWR';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push('PE:' + String(e).slice(0, 200)));
await p.addInitScript(() => { try { if (!sessionStorage.getItem('__annX')) { localStorage.clear(); sessionStorage.setItem('__annX', '1'); } } catch (e) {} });
await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
await p.waitForTimeout(4500);
const snap = () => p.evaluate(() => ({
  maskHidden: document.getElementById('mask').classList.contains('hidden'),
  maskZ: getComputedStyle(document.getElementById('mask')).zIndex,
  annDisp: getComputedStyle(document.getElementById('annMask')).display,
  annZ: getComputedStyle(document.getElementById('annMask')).zIndex,
  seen: typeof save !== 'undefined' ? save.seen : '?',
  hit: (() => { const r = document.getElementById('okBtn').getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return h ? (h.id || h.tagName) : 'none'; })()
}));
console.log('S0_BOOT', JSON.stringify(await snap()));
const r = await p.evaluate(() => { const x = document.getElementById('okBtn').getBoundingClientRect(); return { x: x.left + x.width / 2, y: x.top + x.height / 2 }; });
await p.mouse.click(r.x, r.y);
await p.waitForTimeout(300);
console.log('S1_300ms', JSON.stringify(await snap()));
await p.waitForTimeout(700);
console.log('S2_1000ms', JSON.stringify(await snap()));
await p.evaluate(() => { const x = document.getElementById('annOk'); if (x) x.click(); });
await p.waitForTimeout(250);
console.log('S3_CLOSE_ANN', JSON.stringify(await snap()));
console.log('ERRS', JSON.stringify(errs.slice(0, 5)));
await b.close();
