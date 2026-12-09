import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const SEC = 'jiachi2026';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin');
await page.waitForTimeout(3000);
const r = await page.evaluate(async ({ SEC }) => {
  const rpc = async (n, a) => { const { data, error } = await cloud.database.rpc(n, a); if (error) throw error; return data; };
  const fbAll = async () => (await rpc('xs_fb_all', { p_secret: SEC })) || [];
  const out = { before: [], reviewed: [], errs: [] };
  const ids = [262, 263, 264, 265, 266, 267];
  out.before = (await fbAll()).filter(x => ids.includes(x.id)).map(x => ({ id: x.id, status: x.status }));
  // 只对仍为 pending 的做 review（正确签名：p_id/p_secret/p_status，无 p_note）
  const dec = { 262: 'pass', 265: 'rej', 266: 'rej', 263: 'pass', 264: 'pass', 267: 'pass' };
  for (const id of ids) {
    const cur = out.before.find(x => x.id === id);
    if (cur && cur.status !== 'pending') continue;
    try {
      await rpc('xs_review', { p_id: id, p_secret: SEC, p_status: dec[id] });
      out.reviewed.push(id + ':' + dec[id]);
    } catch (e) { out.errs.push(id + ':' + e.message); }
  }
  const fb = await fbAll();
  out.after = fb.filter(x => ids.includes(x.id)).map(x => ({ id: x.id, status: x.status }));
  out.pendingLeft = fb.filter(x => x.status === 'pending').map(x => x.id);
  return out;
}, { SEC });
console.log(JSON.stringify(r, null, 2));
await browser.close();
