import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');

const URL = 'https://dangjianghu.app.workbuddy.host/?sharecode=FT5CDK2BB6';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push('page:' + e.message));
p.on('console', m => { if (m.type() === 'error') errs.push('console:' + m.text()); });

await p.goto(URL, { waitUntil: 'load' });
await p.waitForTimeout(2500);

const boot = await p.evaluate(() => ({
  cards: CARDS.length,
  photos: Object.keys(PHOTOS).length,
  mode: DANG_CLOUD.mode,
  on: DANG_CLOUD.isOn(),
  btn: document.querySelector('#cloudBtn').textContent,
  pools: document.querySelectorAll('.pool').length
}));
console.log('开机', JSON.stringify(boot));

/* 在线 ping */
const ping = await p.evaluate(() => DANG_CLOUD.ping());
console.log('ping', ping);

/* 开一个台口，看云端是否记下 */
await p.evaluate(() => document.querySelector('.pool.new').click());
await p.waitForTimeout(1800);
const drew = await p.evaluate(() => ({
  sheet: !!document.querySelector('.sheet .dcard'),
  sub: document.querySelector('.sheet .sub')?.textContent || '',
  half: Object.keys(DANG_CLOUD ? {} : {}),
  pools: Object.keys(JSON.parse(localStorage.getItem('DANG_HJ_V2')).pools || {})
}));
console.log('开台口', JSON.stringify(drew));
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/live_1_draw.png' });

/* 换卡台板子能否读到 */
await p.evaluate(() => window.__close());
await p.evaluate(() => document.querySelector('#tabs button[data-t="swap"]').click());
await p.waitForTimeout(1500);
const swap = await p.evaluate(() => ({
  txt: document.querySelector('#main').textContent.slice(0, 120).replace(/\s+/g, ' ')
}));
console.log('换卡台', JSON.stringify(swap));
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/live_2_swap.png' });

console.log('errs', JSON.stringify(errs));
await b.close();
