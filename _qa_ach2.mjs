import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs = [];
p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
p.on('console', m => { if (m.type() === 'error' && !/501|502|501|Unsupported method/.test(m.text())) errs.push('CONSOLE ' + m.text()); });

await p.addInitScript(() => {
  localStorage.setItem('DANG_HJ_V3', JSON.stringify({
    v: 3, cu: 60, fulls: { p005: 1, p001: 1, p002: 1 }, halfs: { p006_a: 'a', p007_b: 'b' },
    offers: {}, rr: [], pk: 0, dt: [], log: [], ms: {}, day: '', ann: 'ann-v12', sv: 0, gd: 1, st: {}, ach: { m5: 1 }, bp: 'v11'
  }));
});
await p.goto('http://127.0.0.1:8901/index.html', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(1400);
await p.evaluate(() => { document.querySelectorAll('.guide,#mask,.sheet').forEach(e => e.classList.remove('on')); });

const r1 = await p.evaluate(() => {
  const out = { err: null };
  try { window.__qa.ach(); } catch (e) { out.err = e.message; }
  const a = document.querySelector('#ach');
  out.cls = a.className;
  out.display = getComputedStyle(a).display;
  out.rows = document.querySelectorAll('#achBody .arow').length;
  out.stat = (document.querySelector('#achStat') || {}).textContent;
  out.claimAllTxt = (document.querySelector('#achClaimAll') || {}).textContent;
  const btn = document.querySelector('#achClose');
  const rr = btn.getBoundingClientRect();
  out.closeRect = [Math.round(rr.x), Math.round(rr.y), Math.round(rr.width), Math.round(rr.height)];
  const hit = document.elementFromPoint(rr.x + rr.width / 2, rr.y + rr.height / 2);
  out.hit = hit ? (hit.id || hit.className || hit.tagName) : null;
  return out;
});
console.log('OPEN:', JSON.stringify(r1));
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/_v13_ach.png' });

const r2 = await p.evaluate(() => {
  document.querySelector('#achClose').click();
  return { cls: document.querySelector('#ach').className, display: getComputedStyle(document.querySelector('#ach')).display };
});
console.log('CLOSE:', JSON.stringify(r2));
console.log('ERRORS:', errs.slice(0, 5));
await b.close();
