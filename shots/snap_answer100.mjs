import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 880, height: 1200 }, deviceScaleFactor: 2 });
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/answer_v100.html');
await page.waitForTimeout(400);
const h = await page.evaluate(() => document.body.scrollHeight);
await page.screenshot({ path: 'answer_v100.png', fullPage: true });
console.log('height', h);
await browser.close();
