import { createRequire } from 'module';
import { readFileSync, writeFileSync } from 'fs';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const all = JSON.parse(readFileSync('contact_photos.json', 'utf8'));
const ids = [33, 45, 163, 220, 236, 243];
const sel = all.filter(x => ids.includes(x.id));
const html = '<body style="margin:0;background:#fff;font:18px sans-serif"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">' +
  sel.map(x => `<div style="border:2px solid #999"><img src="${x.img}" style="width:100%;height:420px;object-fit:contain;display:block"><div style="padding:4px">#${x.id} ${x.target}</div></div>`).join('') + '</div></body>';
writeFileSync('small_sheet.html', html);
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/small_sheet.html');
await page.waitForTimeout(1000);
await page.screenshot({ path: 'small_sheet.png', fullPage: true });
await browser.close();
console.log('ok');
