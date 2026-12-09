import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin');
await page.waitForTimeout(3000);
const rows = await page.evaluate(async () => {
  const { data, error } = await cloud.database.rpc('xs_fb_all', { p_secret: 'jiachi2026' });
  if (error) throw error;
  return (data || []).filter(x => x.status === 'pending').map(x => ({
    id: x.id, target: x.target, payload: x.payload, created: x.created_at || x.created || ''
  }));
});
import { writeFileSync } from 'fs';
writeFileSync('pending_all.json', JSON.stringify(rows, null, 2));
console.log('pending', rows.length);
for (const r of rows) {
  const p = r.payload || {};
  const brief = p.ty === 'photo' ? 'PHOTO len=' + ((p.img || p.data || '').length) :
    p.ty === 'data' ? ('data ' + JSON.stringify(p).slice(0, 220)) : JSON.stringify(p).slice(0, 220);
  console.log(r.id, r.target, brief);
}
await browser.close();
