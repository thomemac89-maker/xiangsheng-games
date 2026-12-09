import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const URL = process.env.TRIO_LIVE === '1'
  ? 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR'
  : 'http://127.0.0.1:4193/index.html?sharecode=DGZL52ZCWR';

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 180)));
await p.addInitScript(() => { try { localStorage.setItem('ann_v12490', '1'); } catch (e) { } });
await p.goto(URL, { waitUntil: 'load', timeout: 90000 });
await p.waitForTimeout(3200);
await p.evaluate(() => {
  ['annMask'].forEach(id => { const e = document.getElementById(id); if (e) e.style.display = 'none'; });
  document.querySelectorAll('.mask,.sheet,.wxDialog,.fxMask,.toast').forEach(m => { m.classList.remove('on'); if (m.id !== 'groupSheet') m.style.display = 'none'; });
  const g = document.getElementById('groupSheet'); g.style.display = ''; g.classList.add('on');
});
await p.waitForTimeout(500);

const r = await p.evaluate(() => {
  const items = [...document.querySelectorAll('#groupSheet .grpItem')];
  const imgs = items.map(x => x.querySelector('img'));
  const boxes = imgs.map(i => i.getBoundingClientRect());
  return {
    n: items.length,
    natural: imgs.map(i => i.complete ? i.naturalWidth + 'x' + i.naturalHeight : 'LOADING'),
    widths: boxes.map(x => Math.round(x.width)),
    heights: boxes.map(x => Math.round(x.height)),
    names: items.map(x => x.querySelector('.grpItemName') && x.querySelector('.grpItemName').textContent),
    expire: document.getElementById('grpAudience').getAttribute('data-expire'),
    battleHidden: (() => { const e = document.getElementById('battleBtn'); return e ? getComputedStyle(e).display === 'none' : 'NO-BTN'; })(),
    bodyH: document.querySelector('#groupSheet .sheetBody').scrollHeight,
    viewH: document.querySelector('#groupSheet .sheetBody').clientHeight,
  };
});
console.log('TRIO', JSON.stringify(r));
console.log('EQUAL_WIDTH', new Set(r.widths).size === 1, 'ERRS', JSON.stringify(errs.slice(0, 3)));
await p.screenshot({ path: process.env.TRIO_LIVE === '1' ? 'verify_trio_live.png' : 'verify_trio.png' });
await b.close();
