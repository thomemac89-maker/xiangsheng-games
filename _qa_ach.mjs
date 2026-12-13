import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');

const b = await chromium.launch({ channel: 'msedge', headless: true });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs = [];
p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });

await p.goto('http://127.0.0.1:8901/index.html', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(1200);
await p.evaluate(() => { const m=document.querySelector('#mask'); m.classList.remove('on'); m.innerHTML=''; document.querySelectorAll('.guide,.mask,.sheet').forEach(e=>e.classList.remove('on')); });
await p.waitForTimeout(200);

await p.click('#tabs [data-t=\"more\"]');
await p.waitForTimeout(700);

const mAch = await p.$('#mAch');
console.log('#mAch found:', !!mAch);
if (mAch) {
  await mAch.click();
  await p.waitForTimeout(500);
}

const st = await p.evaluate(() => {
  const a = document.querySelector('#ach');
  const cs = a ? getComputedStyle(a) : null;
  const closeBtn = document.querySelector('#achClose');
  const r = closeBtn ? closeBtn.getBoundingClientRect() : null;
  const topEl = r ? document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) : null;
  return {
    hasAch: !!a,
    cls: a && a.className,
    display: cs && cs.display,
    zIndex: cs && cs.zIndex,
    bodyRows: document.querySelectorAll('#achBody .arow').length,
    statText: (document.querySelector('#achStat') || {}).textContent,
    closeRect: r && [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
    hit: topEl && (topEl.id || topEl.className || topEl.tagName),
  };
});
console.log(JSON.stringify(st, null, 2));
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/_v13_ach.png' });

// 点关上
if (await p.$('#achClose')) {
  await p.click('#achClose', { timeout: 3000 }).catch(e => console.log('click close fail', e.message));
  await p.waitForTimeout(300);
  const after = await p.evaluate(() => document.querySelector('#ach').className);
  console.log('after close class:', after);
}
console.log('errors:', errs.slice(0, 6));
await b.close();
