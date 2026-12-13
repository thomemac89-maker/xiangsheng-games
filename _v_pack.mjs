import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const URL = 'http://127.0.0.1:8899/index.html';
const OUT = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/';

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });

await p.goto(URL, { waitUntil: 'load' });
await p.waitForTimeout(1200);
await p.screenshot({ path: OUT + 'pk_1_packs.png' });

const info = await p.evaluate(() => ({
  packs: document.querySelectorAll('[data-pk]').length,
  btns: document.querySelectorAll('[data-open]').length,
  cu: document.querySelector('#cuNum').textContent,
  cloud: document.querySelector('#cloudBtn').textContent,
  first: document.querySelector('.packName')?.textContent
}));
console.log('首屏', JSON.stringify(info));

// 开包
await p.evaluate(() => document.querySelector('[data-open]').click());
await p.waitForTimeout(400);
await p.evaluate(() => document.querySelector('#pack3d').click());
await p.waitForTimeout(400);
await p.screenshot({ path: OUT + 'pk_2_tear.png' });
await p.waitForTimeout(900);
await p.screenshot({ path: OUT + 'pk_3_result.png' });

const res = await p.evaluate(() => ({
  open: !!document.querySelector('#openMask.on'),
  title: document.querySelector('.opResultTitle')?.textContent,
  minis: document.querySelectorAll('.tenGrid .mini').length,
  half: document.querySelectorAll('.tenGrid .mini.half').length,
  hasBig: !!document.querySelector('.bigCardWrap .card3d'),
  cu: document.querySelector('#cuNum').textContent
}));
console.log('结果', JSON.stringify(res));

// 翻面
await p.evaluate(() => document.querySelector('.bigCardWrap .card3d').click());
await p.waitForTimeout(700);
await p.screenshot({ path: OUT + 'pk_4_flip.png' });

await p.evaluate(() => document.querySelector('#opAgain')).valueOf; await p.evaluate(() => { const b=document.querySelector('#opClose2'); b&&b.click(); });
await p.waitForTimeout(400);

// 图鉴
await p.evaluate(() => document.querySelector('#tabs button[data-t="more"]').click());
await p.waitForTimeout(300);
await p.evaluate(() => document.querySelector('#mCodex').click());
await p.waitForTimeout(600);
await p.screenshot({ path: OUT + 'pk_5_codex.png' });
const cx = await p.evaluate(() => ({
  cells: document.querySelectorAll('#codexBody .cell').length,
  stat: document.querySelector('#codexStat')?.textContent
}));
console.log('图鉴', JSON.stringify(cx));
await p.evaluate(() => document.querySelector('#codexClose').click());

// 半边页 / 榜单
await p.evaluate(() => document.querySelector('#tabs button[data-t="half"]').click());
await p.waitForTimeout(300);
await p.screenshot({ path: OUT + 'pk_6_half.png' });
await p.evaluate(() => document.querySelector('#tabs button[data-t="rank"]').click());
await p.waitForTimeout(500);
await p.screenshot({ path: OUT + 'pk_7_rank.png' });

console.log('错误', JSON.stringify(errs));
await b.close();
