import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await ctx.addInitScript(() => localStorage.setItem('ann_v933', '1'));
const p = await ctx.newPage();
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin', { waitUntil: 'load', timeout: 30000 });
await p.waitForTimeout(1600);
await p.fill('#aKey', 'jiachi2026');
await p.click('#aKeyBtn');
await p.waitForTimeout(900);
await p.evaluate(() => document.querySelector('.aTab[data-p="edit"]').click());
await p.waitForTimeout(350);
await p.evaluate(() => {
  const cell = [...document.querySelectorAll('#aOvAnyList .aPick')].find(x => x.textContent.includes('阎鹤祥')) || document.querySelector('#aOvAnyList .aPick');
  cell.click();
});
await p.waitForTimeout(350);
await p.evaluate(() => {
  const el = document.getElementById('ov_desc');
  if (el) { el.value += '【v933可视化测试】'; el.dispatchEvent(new Event('input', { bubbles: true })); }
});
await p.waitForTimeout(250);
await p.evaluate(() => document.getElementById('ovPreview').scrollIntoView({ block: 'center' }));
await p.waitForTimeout(300);
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/v933_editor_preview.png' });
await b.close();
