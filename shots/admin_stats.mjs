import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
page.on('pageerror', e => console.log('[err]', e.message.slice(0, 160)));
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin');
await page.waitForTimeout(3200);
const r = await page.evaluate(async () => {
  const SEC = 'jiachi2026';
  const out = {};
  try {
    const { data, error } = await cloud.database.rpc('xs_fb_all', { p_secret: SEC });
    if (error) throw error;
    const rows = data || [];
    out.fb = {
      total: rows.length,
      pending: rows.filter(x => x.status === 'pending').length,
      pass: rows.filter(x => x.status === 'pass').length,
      rej: rows.filter(x => x.status === 'rej').length,
      other: rows.filter(x => !['pending', 'pass', 'rej'].includes(x.status)).length
    };
    out.pendingIds = rows.filter(x => x.status === 'pending').map(x => x.id);
    out.recent = rows.slice(-6).map(x => ({ id: x.id, status: x.status, target: x.target, ty: x.payload && x.payload.ty }));
  } catch (e) { out.fbErr = String(e).slice(0, 240); }
  try {
    const { data, error } = await cloud.database.from('xs_overrides').select('id,kind,okey,note').limit(1000);
    if (error) throw error;
    const rows = data || [];
    out.ov = { total: rows.length, byKind: rows.reduce((a, x) => { a[x.kind] = (a[x.kind] || 0) + 1; return a; }, {}) };
  } catch (e) { out.ovErr = String(e).slice(0, 240); }
  return out;
});
console.log(JSON.stringify(r, null, 2));
await browser.close();
