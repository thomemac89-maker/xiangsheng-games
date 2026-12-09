import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const path = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html';
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
await page.goto('file:///' + path.replace(/\\/g, '/'));
await page.waitForTimeout(1200);

// 1. 页面基本加载
const actorCount = await page.evaluate(() => ACTORS.length);
const hasNew = await page.evaluate(() => ['张杰尧','张杰','张尧','钱程','隋意','张祐玮','褚丛善','刘晰宇'].map(n => {
  const a = ACTORS.find(x => x[0] === n);
  return n + (a ? ':' + a[2] : ':MISSING');
}).join(' | '));
console.log('ACTORS=', actorCount);
console.log(hasNew);

// 2. 模拟抽卡验证新卡可进池：monkeypatch rollRare 强制 SSR 抽一次
const got = await page.evaluate(() => {
  const orig = rollRare;
  window.rollRare = () => 'SSR';
  const names = [];
  for (let i = 0; i < 40; i++) { const c = drawCard({ pool: 'mixed', tier: 1 }); if (c.name === '张杰尧') names.push('张杰尧'); }
  window.rollRare = orig;
  return names.length;
});
console.log('SSR池40抽命中张杰尧次数=', got);

// 3. 收藏册搜索新卡：打开图鉴直接查
const inLib = await page.evaluate(() => {
  const all = ALL.filter(c => c.type === 'actor');
  return ['褚丛善','刘晰宇','张杰','张尧','钱程','隋意','张祐玮'].every(n => all.some(c => c.name === n));
});
console.log('图鉴含全部新卡=', inLib);
console.log('JS错误:', errs.length ? errs.join('\n') : '无');
await browser.close();
