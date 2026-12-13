import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const URL = 'http://127.0.0.1:8899/index.html';
const OUT = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/';
const SAVE = (o) => ({ v: 3, cu: 20, fulls: {}, halfs: {}, offers: {}, rr: {}, pk: {}, day: '', ...o });

const b = await chromium.launch({ channel: 'msedge', headless: true });
const mk = async (save) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await ctx.addInitScript((s) => { localStorage.setItem('DANG_HJ_V3', JSON.stringify(s)); }, save);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForTimeout(700);
  return { p, errs };
};

// A：手上有 p005 的左边
const A = await mk(SAVE({ halfs: { p005_a: 1 } }));
await A.p.evaluate(() => document.querySelector('#tabs button[data-t="half"]').click());
await A.p.waitForTimeout(400);
await A.p.screenshot({ path: OUT + 'pk_8_half.png' });
const aInfo = await A.p.evaluate(() => ({
  cells: document.querySelectorAll('.hgrid .hcell').length,
  lead: document.querySelector('.hcell .hlead')?.textContent,
  gray: getComputedStyle(document.querySelector('.hcell .card-art')).filter
}));
console.log('A 半边', JSON.stringify(aInfo));

// 取交换码
await A.p.evaluate(() => document.querySelector('[data-code]').click());
await A.p.waitForTimeout(300);
const code = await A.p.evaluate(() => document.querySelector('#codeTxt')?.textContent);
console.log('交换码', code);
await A.p.screenshot({ path: OUT + 'pk_9_code.png' });
await A.p.evaluate(() => window.__close());

// B：手上有右边，粘 A 的码
const B = await mk(SAVE({ halfs: { p005_b: 1 } }));
await B.p.evaluate(() => document.querySelector('#tabs button[data-t="swap"]').click());
await B.p.waitForTimeout(400);
await B.p.fill('#codeIn', code);
await B.p.evaluate(() => document.querySelector('#useCode').click());
await B.p.waitForTimeout(1200);
await B.p.screenshot({ path: OUT + 'pk_10_join.png' });
const bInfo = await B.p.evaluate(() => ({
  full: !!window.__qa.state().fulls.p005,
  hasSheet: !!document.querySelector('#mask.on'),
  title: document.querySelector('#mask h3')?.textContent
}));
console.log('B 合璧', JSON.stringify(bInfo));
await B.p.evaluate(() => window.__close());

// B 图鉴里 p005 应该是已得
await B.p.evaluate(() => document.querySelector('#tabs button[data-t="more"]').click());
await B.p.waitForTimeout(200);
await B.p.evaluate(() => document.querySelector('#mCodex').click());
await B.p.waitForTimeout(500);
const bBook = await B.p.evaluate(() => {
  const el = document.querySelector('#codexBody .cell');
  return { first: el?.className, nm: el?.querySelector('.nm')?.textContent, stat: document.querySelector('#codexStat')?.textContent };
});
console.log('B 图鉴首格', JSON.stringify(bBook));
await B.p.screenshot({ path: OUT + 'pk_11_book.png' });

console.log('错误A', JSON.stringify(A.errs), '错误B', JSON.stringify(B.errs));
await b.close();
