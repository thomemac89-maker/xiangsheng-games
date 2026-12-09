import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin');
await page.waitForTimeout(2800);
const r = await page.evaluate(async () => {
  const { data } = await cloud.database.from('xs_overrides').select('id,kind,okey,note,row').limit(1000);
  const rows = (data || []).filter(o => (o.okey || '').includes('煎饼') || (o.note || '').includes('煎饼'));
  return rows.map(o => ({
    id: o.id, kind: o.kind, okey: o.okey, note: o.note,
    albumLen: (o.row && o.row.album || []).length,
    heads: (o.row && o.row.album || []).map(x => ({ len: String(x).length, head: String(x).slice(0, 70) }))
  }));
});
console.log('OVERRIDES', JSON.stringify(r, null, 2).slice(0, 8000));
await browser.close();
