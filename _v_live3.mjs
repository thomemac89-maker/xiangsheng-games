import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
const bad = [], errs = [];
p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
p.on('pageerror', e => errs.push(e.message));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('https://dangjianghu.app.workbuddy.host/?sharecode=FT5CDK2BB6', { waitUntil: 'load' });
await p.waitForTimeout(2500);
const st = await p.evaluate(() => ({
  mode: DANG_CLOUD.mode, on: DANG_CLOUD.isOn(), btn: document.querySelector('#cloudBtn').textContent,
  cells: document.querySelectorAll('.pool').length,
  newCells: document.querySelectorAll('.pool.new').length,
  pager: document.querySelector('.pager .pg')?.textContent || '无分页'
}));
console.log('状态', JSON.stringify(st));
console.log('4xx/5xx', JSON.stringify(bad));
console.log('errs', JSON.stringify(errs));
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/live_4_pool.png' });
await b.close();
