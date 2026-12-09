import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await p.goto('http://127.0.0.1:4191/index.html?sharecode=DGZL52ZCWR', { waitUntil: 'load', timeout: 40000 });
await p.waitForTimeout(2200);
await p.evaluate(() => { document.querySelectorAll('.mask').forEach(m => m.classList.remove('on')); try { document.getElementById('mask').style.display = 'none'; } catch (e) { } });
// 关掉更新公告 / 其他弹层
await p.evaluate(() => {
  document.querySelectorAll('.btnGold,.notice button,.closeBtn,[data-close]').forEach(el => {
    const t = (el.textContent || '').trim();
    if (/知道了|收下|关闭|^×$/.test(t)) el.click();
  });
  document.querySelectorAll('.notice,.upNote,.updNote').forEach(n => { const m = n.closest('.mask') || n; m.classList.remove('on'); m.style.display = 'none'; });
});
await p.waitForTimeout(500);
await p.evaluate(() => { const r = document.getElementById('mReward'); if (r) r.click(); });
await p.waitForTimeout(700);
await p.evaluate(() => document.querySelectorAll('#toast,.toast').forEach(e => { e.style.display = 'none'; e.classList.remove('on'); }));
const st = await p.evaluate(() => {
  const sheet = document.getElementById('rewardSheet');
  const body = sheet.querySelector('.sheetBody');
  const note = sheet.querySelector('.rwNote');
  const r = note ? note.getBoundingClientRect() : null;
  return {
    on: sheet.classList.contains('on'),
    noteText: note ? note.innerText : null,
    noteH: r ? Math.round(r.height) : 0,
    noteW: r ? Math.round(r.width) : 0,
    bodyScrollH: body.scrollHeight, bodyClientH: body.clientHeight,
    viewportH: innerHeight
  };
});
console.log('SHEET:', JSON.stringify(st, null, 1));
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/verify_reward_note.png' });
// 情感弹窗
await p.evaluate(() => { document.getElementById('rewardSheet').classList.remove('on'); const m = document.getElementById('rwPopMask'); if (m) m.classList.add('on'); });
await p.waitForTimeout(400);
const pop = await p.evaluate(() => { const t = document.querySelector('.rwPopText'); return { text: t ? t.innerText : null, h: t ? Math.round(t.getBoundingClientRect().height) : 0 }; });
console.log('POP:', JSON.stringify(pop));
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/verify_reward_pop.png' });
console.log('ERRS:', JSON.stringify(errs));
await b.close();
