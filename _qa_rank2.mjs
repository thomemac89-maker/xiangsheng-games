import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
await ctx.addInitScript(() => {
  localStorage.setItem('DANG_HJ_V3', JSON.stringify({
    v: 3, cu: 30, fulls: {}, halfs: {}, offers: {}, rr: {}, pk: {}, dry: {}, dt: {}, log: [],
    nf: 0, ms: 0, day: '', ann: 'ann-v12', gd: 1, st: {}, ach: {}, bp: 'v11'
  }));
});
await p.goto('http://127.0.0.1:8901/index.html', { waitUntil: 'load' });
await p.waitForTimeout(500);
await p.evaluate(() => {
  window.__close();
  DANG_CLOUD.isOn = () => true;
  const list = [];
  for (let i = 1; i <= 50; i++) list.push({ uid: 'u' + i, nick: '游侠' + i, n: Math.max(1, 40 - i), rk: i });
  DANG_CLOUD.rank = () => Promise.resolve({ ok: true, list, me: { n: 2, rk: 56 } });
  DANG_CLOUD.nick = '鸡翅';
  document.querySelector('#tabs button[data-t="rank"]').click();
});
await p.waitForTimeout(600);
await p.evaluate(() => { window.scrollTo(0, document.body.scrollHeight); const m = document.querySelector('#main'); m.scrollTop = m.scrollHeight; });
await p.waitForTimeout(400);
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/_v12_rank_me.png' });
await b.close();
