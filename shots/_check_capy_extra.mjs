import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const HTTP = 'http://127.0.0.1:4194/index.html?sharecode=DGZL52ZCWR';
const FILE = 'file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/xiangsheng-single.html';

async function boot(url, man, tag) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PE:' + String(e).slice(0, 200)));
  p.on('console', m => { if (m.type() === 'error') errs.push('CE:' + m.text().slice(0, 180)); });
  p.on('dialog', d => d.accept());
  await p.addInitScript((m) => {
    try {
      if (!sessionStorage.getItem('__capyX')) {
        localStorage.setItem('xs_cards_v4', JSON.stringify({ man: m, got: { 'actor:张天奇': 1 } }));
        localStorage.setItem('ann_v12490', '1');
        localStorage.removeItem('xs_capy_fx_v1');
        sessionStorage.setItem('__capyX', '1');
      }
    } catch (e) {}
  }, man);
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(5000);
  return { ctx, p, errs, tag };
}
async function openZ(p) {
  await p.evaluate(() => {
    const x = document.getElementById('codexBtn'); if (x) x.click();
  });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const i = document.getElementById('codexSearch'); if (i) { i.value = '张天奇'; i.dispatchEvent(new Event('input', { bubbles: true })); } });
  await p.waitForTimeout(650);
  await p.evaluate(() => { const c = document.querySelector('#grid .cell'); if (c) c.click(); });
  await p.waitForTimeout(750);
}
const snap = p => p.evaluate(() => {
  const h = document.getElementById('detailBody'), buy = h && h.querySelector('.capy-buy');
  const f = h && h.querySelector('.card-face'), l = f && f.querySelector('.capy-layer');
  return { man: window.__XS_CAPY__ ? window.__XS_CAPY__.man() : '?', bridge: !!window.__XS_CAPY__,
    buy: buy ? buy.textContent.replace(/\s+/g, ' ').trim() : null,
    show: l ? l.classList.contains('show') : null,
    store: localStorage.getItem('xs_capy_fx_v1'),
    bodyHasHint: document.body.innerText.includes('需先花 8888 蔓购买'),
    bodyHasPoor: document.body.innerText.includes('蔓不够'),
    ALL: window.ALL ? window.ALL.length : '?' };
});

// 场景 1：重复点购买不二次扣款 + 未购买点卡面提示
{
  const { ctx, p, errs } = await boot(HTTP, 12000, 'dup');
  await openZ(p);
  await p.evaluate(() => { const f = document.querySelector('#detailBody .card-face'); if (f) f.click(); });
  await p.waitForTimeout(350);
  console.log('1_UNOWNED', JSON.stringify(await snap(p)));
  await p.evaluate(() => { const x = document.querySelector('#detailBody .capy-buy'); if (x) x.click(); });
  await p.waitForTimeout(650);
  console.log('1_AFTER_BUY', JSON.stringify(await snap(p)));
  // 再点一次购买按钮
  await p.evaluate(() => { const x = document.querySelector('#detailBody .capy-buy'); if (x) x.click(); });
  await p.waitForTimeout(500);
  console.log('1_AFTER_2ND_BUY', JSON.stringify(await snap(p)));
  console.log('1_ERRS', JSON.stringify(errs.slice(0, 5)));
  await ctx.close();
}
// 场景 2：蔓不足
{
  const { ctx, p, errs } = await boot(HTTP, 100, 'poor');
  await openZ(p);
  await p.evaluate(() => { const x = document.querySelector('#detailBody .capy-buy'); if (x) x.click(); });
  await p.waitForTimeout(650);
  console.log('2_POOR', JSON.stringify(await snap(p)));
  console.log('2_ERRS', JSON.stringify(errs.slice(0, 5)));
  await ctx.close();
}
// 场景 3：单文件离线版 file://
{
  const { ctx, p, errs } = await boot(FILE, 12000, 'file');
  console.log('3_BOOT', JSON.stringify(await snap(p)));
  await openZ(p);
  console.log('3_OPEN', JSON.stringify(await snap(p)));
  await p.evaluate(() => { const x = document.querySelector('#detailBody .capy-buy'); if (x) x.click(); });
  await p.waitForTimeout(650);
  await p.evaluate(() => { const f = document.querySelector('#detailBody .card-face'); if (f) f.click(); });
  await p.waitForTimeout(600);
  console.log('3_PLAY', JSON.stringify(await snap(p)));
  console.log('3_ERRS', JSON.stringify(errs.slice(0, 6)));
  await ctx.close();
}
await b.close();
console.log('DONE');
