import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 120)); });

await p.goto('https://dangjianghu.app.workbuddy.host/?sharecode=FT5CDK2BB6', { waitUntil: 'domcontentloaded', timeout: 60000 });
await p.waitForTimeout(6000);

const state = await p.evaluate(() => ({
  ver: window.__APP_VER,
  cloud: (document.querySelector('#cloudBtn') || {}).textContent,
  achDom: !!document.querySelector('#ach'),
}));
console.log('线上状态:', JSON.stringify(state));

// 关掉公告/指引后进「更多」
await p.evaluate(() => { document.querySelectorAll('.guide,#mask,.sheet').forEach(e => e.classList.remove('on')); });
await p.click('#tabs [data-t="more"]', { timeout: 8000 }).catch(() => {});
await p.waitForTimeout(600);
const mAch = await p.$('#mAch');
console.log('成就入口存在:', !!mAch);
if (mAch) await mAch.click();
await p.waitForTimeout(700);
const open = await p.evaluate(() => {
  const a = document.querySelector('#ach');
  return { cls: a.className, rows: document.querySelectorAll('#achBody .arow').length, z: getComputedStyle(a).zIndex };
});
console.log('打开成就:', JSON.stringify(open));
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/_v13_live_ach.png' });

await p.click('#achClose', { timeout: 5000 }).catch(e => console.log('关闭点击失败:', e.message.slice(0, 60)));
await p.waitForTimeout(400);
console.log('关闭后:', await p.evaluate(() => document.querySelector('#ach').className || '(已关)'));

// 换卡台看云端是否真能用
await p.click('#tabs [data-t="swap"]', { timeout: 5000 }).catch(() => {});
await p.waitForTimeout(2500);
console.log('换卡台:', await p.evaluate(() => {
  const t = document.querySelector('#swapCnt');
  const empty = document.querySelector('.plist .empty');
  return { cnt: t && t.textContent, note: empty && empty.textContent.slice(0, 30) };
}));

console.log('errors:', errs.slice(0, 5));
await b.close();
