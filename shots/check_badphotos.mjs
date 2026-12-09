import { createRequire } from 'module';
import { writeFileSync } from 'fs';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR');
await page.waitForTimeout(3200);
const names = ['张夔龙', '宇智波冷兔', '钱城·隋意', '钱程·隋意', '盛伟'];
const r = await page.evaluate((names) => {
  const out = [];
  for (const name of names) {
    const c = ALL.find(x => x.name === name);
    if (!c) { out.push({ name, found: false }); continue; }
    const a = albumImgs(c) || [];
    out.push({ name, found: true, key: c.key, count: a.length, lens: a.map(x => String(x).length) });
  }
  // 也列出所有云端含这些名字的 photos override
  return { cards: out };
}, names);
console.log('CARDS', JSON.stringify(r, null, 2));
// 生成拼图
const allImgs = [];
for (const name of names) {
  const c = await page.evaluate((n) => { const x = ALL.find(y => y.name === n); return x ? (albumImgs(x) || []) : []; }, name);
  c.forEach((src, i) => allImgs.push({ label: name + '#' + i, src }));
}
const html = '<body style="margin:0;background:#fff;font:16px sans-serif"><div style="display:flex;flex-wrap:wrap;gap:8px;max-width:1300px">' +
  allImgs.map(x => `<div style="border:2px solid #999;width:300px"><img src="${x.src}" style="height:360px;width:100%;object-fit:contain;display:block"><div>${x.label}</div></div>`).join('') + '</div></body>';
writeFileSync('badcheck.html', html);
const p2 = await (await browser.newContext({ viewport: { width: 1320, height: 900 } })).newPage();
await p2.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/badcheck.html');
await p2.waitForTimeout(800);
await p2.screenshot({ path: 'badcheck.png', fullPage: true });
await browser.close();
