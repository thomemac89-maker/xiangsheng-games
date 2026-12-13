import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');

const URL = 'file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/dang/index.html';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctxA = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const pA = await ctxA.newPage();
const errs = [];
pA.on('pageerror', e => errs.push('A:' + e.message));
pA.on('console', m => { if (m.type() === 'error') errs.push('A.console:' + m.text()); });
await pA.goto(URL, { waitUntil: 'load' });
await pA.waitForTimeout(400);

const pools = await pA.$$eval('.pool', els => els.length);
const cu0 = await pA.textContent('#cuNum');
console.log('台口数:', pools, '| 初始杵:', cu0);

// 抽卡
await pA.click('.pool');
await pA.waitForTimeout(500);
const drawn = await pA.evaluate(() => document.querySelector('.sheet h3')?.textContent || '');
const halfName = await pA.evaluate(() => document.querySelector('.sheet .half .nm')?.textContent || '');
console.log('抽卡弹层:', drawn, '| 半卡:', halfName);
await pA.screenshot({ path: 'dang_1_draw.png' });
await pA.click('.sheet .btn');           // 去拿交换码
await pA.waitForTimeout(300);

const halfCount = await pA.$$eval('.hitem', e => e.length);
console.log('半卡数:', halfCount);
await pA.click('.hitem .act');
await pA.waitForTimeout(300);
const codeA = await pA.textContent('.sheet .code');
console.log('交换码A:', codeA.trim());
await pA.screenshot({ path: 'dang_2_code.png' });

// 关闭，构造 A 持有某卡 a 半的确定状态，便于跨玩家验证
await pA.evaluate(() => window.__close());
await pA.evaluate(() => {
  const S = { v: 1, cu: 60, pools: { d05: 'a' }, halfs: { d05_a: 1 }, fulls: {}, day: '' };
  localStorage.setItem('DANG_HEBI_V1', JSON.stringify(S));
});
await pA.reload({ waitUntil: 'load' });
await pA.waitForTimeout(300);
await pA.evaluate(() => document.querySelector('#tabs button[data-t="half"]').click());
await pA.waitForTimeout(200);
await pA.click('.hitem .act');
await pA.waitForTimeout(200);
const codeA5 = (await pA.textContent('.sheet .code')).trim();
console.log('A 的 d05 交换码:', codeA5);

// 玩家 B：持有同一张卡的 b 半
const ctxB = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const pB = await ctxB.newPage();
pB.on('pageerror', e => errs.push('B:' + e.message));
await pB.goto(URL, { waitUntil: 'load' });
await pB.evaluate(() => {
  const S = { v: 1, cu: 60, pools: { d05: 'b' }, halfs: { d05_b: 1 }, fulls: {}, day: '' };
  localStorage.setItem('DANG_HEBI_V1', JSON.stringify(S));
});
await pB.reload({ waitUntil: 'load' });
await pB.waitForTimeout(300);
await pB.evaluate(() => document.querySelector('#tabs button[data-t="join"]').click());
await pB.waitForTimeout(200);
await pB.fill('#joinInput', codeA5);
await pB.click('#doJoin');
await pB.waitForTimeout(400);
const joinTitle = await pB.evaluate(() => document.querySelector('.sheet h3')?.textContent || '');
const stB = await pB.evaluate(() => { const s = JSON.parse(localStorage.getItem('DANG_HEBI_V1')); return { fulls: s.fulls, halfs: s.halfs, cu: s.cu }; });
console.log('B 合璧结果:', joinTitle);
console.log('B 状态:', JSON.stringify(stB));
await pB.screenshot({ path: 'dang_3_join.png' });
await pB.evaluate(() => window.__close());
await pB.evaluate(() => document.querySelector('#tabs button[data-t="book"]').click());
await pB.waitForTimeout(300);
await pB.screenshot({ path: 'dang_4_book.png' });

// 错误码校验
await pB.evaluate(() => document.querySelector('#tabs button[data-t="join"]').click());
await pB.waitForTimeout(150);
await pB.fill('#joinInput', 'DP-05-A-ZZZZ');
await pB.click('#doJoin');
await pB.waitForTimeout(200);
const badToast = await pB.evaluate(() => document.querySelector('#toast')?.textContent || '');
console.log('伪造码提示:', badToast);

// 同一张重复合璧
await pB.fill('#joinInput', codeA5);
await pB.click('#doJoin');
await pB.waitForTimeout(200);
const dupToast = await pB.evaluate(() => document.querySelector('#toast')?.textContent || '');
console.log('重复合璧提示:', dupToast);

console.log('页面错误:', errs.length ? errs : '无');
await b.close();
