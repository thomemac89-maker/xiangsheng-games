import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html');
await page.waitForTimeout(400);
const r = await page.evaluate(() => {
  buildGrid();
  const g = document.getElementById('grid');
  const first = g.querySelectorAll('.cell').length;
  const more = g.querySelector('.moreCells');
  if (more) more.click();
  const second = g.querySelectorAll('.cell').length;
  return { first, second, moreText: more ? more.textContent : '无' };
});
console.log('图鉴分批:', JSON.stringify(r), 'JS错误:', errs.length ? errs.join(';') : '无');
await browser.close();
