import { createRequire } from 'module';
import { writeFileSync } from 'fs';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const SEC = 'jiachi2026';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin');
await page.waitForTimeout(2800);
const r = await page.evaluate(async ({ SEC }) => {
  const rpc = async (n, a) => { const { data, error } = await cloud.database.rpc(n, a); if (error) throw error; return data; };
  // 删除含手机截图的旧行 id43（保留 id148 的 1 张正确图）
  const out = { del: [], errs: [] };
  try { await rpc('xs_ov_del', { p_secret: SEC, p_id: 43 }); out.del.push(43); }
  catch (e) { out.errs.push('43:' + e.message); }
  return out;
}, { SEC });
console.log('DEL', JSON.stringify(r));

// 线上验证：煎饼果子图集
const p2 = await browser.newPage();
await p2.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR');
await p2.waitForTimeout(3000);
const check = await p2.evaluate(() => {
  const out = {};
  for (const name of ['煎饼果子', '崔津箔']) {
    const c = ALL.find(x => x.name === name);
    const a = albumImgs(c) || [];
    out[name] = { count: a.length, lens: a.map(x => String(x).length) };
  }
  return out;
});
console.log('CHECK', JSON.stringify(check));
const html = '<body style="margin:0;background:#fff;font:18px sans-serif"><div style="display:flex;gap:8px">' +
  check && await p2.evaluate(() => {
    const c = ALL.find(x => x.name === '崔津箔');
    return (albumImgs(c) || []).map((x, i) => `<div style="border:2px solid #999"><img src="${x}" style="height:480px;max-width:360px;object-fit:contain;display:block"><div>崔#${i}</div></div>`).join('');
  }) + '</div></body>';
writeFileSync('cuijinbo.html', html);
const p3 = await (await browser.newContext({ viewport: { width: 1200, height: 560 } })).newPage();
await p3.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/cuijinbo.html');
await p3.waitForTimeout(800);
await p3.screenshot({ path: 'cuijinbo.png', fullPage: true });
await browser.close();
