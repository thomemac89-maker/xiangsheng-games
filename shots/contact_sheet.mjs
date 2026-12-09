import { createRequire } from 'module';
import { readFileSync } from 'fs';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const all = JSON.parse(readFileSync('contact_photos.json', 'utf8'));
const pendingIds = new Set(JSON.parse(readFileSync('pending_all.json', 'utf8')).map(x => x.id));
const sel = all.filter(x => pendingIds.has(x.id));
console.log('pending photos', sel.length);
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 });
const html = '<body style="margin:0;background:#fff;font:12px sans-serif"><div id="g" style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;padding:8px">' +
  sel.map(x => `<div style="border:1px solid #ccc"><img src="${x.img}" style="width:100%;height:150px;object-fit:contain;display:block"><div style="padding:2px">#${x.id} ${x.target}</div></div>`).join('') + '</div></body>';
await page.setContent(html);
await page.waitForTimeout(1500);
const h = await page.evaluate(() => document.getElementById('g').scrollHeight);
console.log('height', h);
await page.screenshot({ path: 'pending_photos_sheet.png', fullPage: true });
await browser.close();
