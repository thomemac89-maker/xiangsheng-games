import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const SEC = 'jiachi2026';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin');
await page.waitForTimeout(2800);
const r = await page.evaluate(async ({ SEC }) => {
  const rpc = async (n, a) => { const { data, error } = await cloud.database.rpc(n, a); if (error) throw error; return data; };
  const out = { del: [], errs: [] };
  // 删除崔津箔重复图行 id92（其唯一图片 48375 与 id41 的第二张重复）
  try { await rpc('xs_ov_del', { p_secret: SEC, p_id: 92 }); out.del.push(92); }
  catch (e) { out.errs.push('92:' + e.message); }
  return out;
}, { SEC });
console.log('DEL', JSON.stringify(r));
const p2 = await browser.newPage();
await p2.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR');
await p2.waitForTimeout(3000);
const check = await p2.evaluate(() => {
  const out = {};
  for (const name of ['崔津箔', '煎饼果子', '柳秋行', '郝梦春']) {
    const c = ALL.find(x => x.name === name);
    const a = albumImgs(c) || [];
    out[name] = { count: a.length, lens: a.map(x => String(x).length) };
  }
  return out;
});
console.log('CHECK', JSON.stringify(check));
await browser.close();
