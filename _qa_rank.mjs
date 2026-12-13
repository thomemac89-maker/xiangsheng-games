import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push('pageerror: ' + e.message));
p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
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
  window.__mk = (me) => () => Promise.resolve({ ok: true, list, me });
  document.querySelector('#tabs button[data-t="rank"]').click();
});
const dump = async (label) => {
  await p.waitForTimeout(350);
  const o = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('#rankList .pitem')];
    const me = rows.filter(r => r.classList.contains('me'));
    return { n: rows.length, tip: document.querySelector('#rankTip').textContent, me: me.map(r => r.innerText.replace(/\s+/g, ' ')) };
  });
  console.log(label, JSON.stringify(o));
};
// A：榜内第 3 名
await p.evaluate(() => { DANG_CLOUD.rank = window.__mk({ n: 37, rk: 3 }); DANG_CLOUD.uid; });
await p.evaluate(() => { document.querySelector('#tabs button[data-t="pack"]').click(); document.querySelector('#tabs button[data-t="rank"]').click(); });
await dump('A 榜内第3 ->');
// B：50 名以外
await p.evaluate(() => { DANG_CLOUD.rank = window.__mk({ n: 2, rk: 56 }); });
await p.evaluate(() => { document.querySelector('#tabs button[data-t="pack"]').click(); document.querySelector('#tabs button[data-t="rank"]').click(); });
await dump('B 第56名 ->');
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/_v12_rank_b.png' });
// C：没合璧
await p.evaluate(() => { DANG_CLOUD.rank = window.__mk(null); });
await p.evaluate(() => { document.querySelector('#tabs button[data-t="pack"]').click(); document.querySelector('#tabs button[data-t="rank"]').click(); });
await dump('C 未上榜 ->');
console.log('报错：', errs.length ? errs.join(' | ') : '无');
await b.close();
