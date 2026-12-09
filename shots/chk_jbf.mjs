import { createRequire } from 'module';
import { readFileSync, writeFileSync } from 'fs';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR');
await page.waitForTimeout(3200);
const imgs = await page.evaluate(() => {
  const c = ALL.find(x => x.name === '煎饼果子');
  return albumImgs(c) || [];
});
console.log('count', imgs.length);
const html = '<body style="margin:0;background:#fff;font:18px sans-serif"><div style="display:flex;gap:8px">' +
  imgs.map((x,i) => `<div style="border:2px solid #999"><img src="${x}" style="height:480px;max-width:360px;object-fit:contain;display:block"><div>#${i}</div></div>`).join('') + '</div></body>';
writeFileSync('jbf.html', html);
const p2 = await (await browser.newContext({viewport:{width:1200,height:560}})).newPage();
await p2.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/jbf.html');
await p2.waitForTimeout(800);
await p2.screenshot({path:'jbf.png', fullPage:true});
await browser.close();
