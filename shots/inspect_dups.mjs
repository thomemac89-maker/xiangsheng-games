import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin');
await page.waitForTimeout(2800);
const r = await page.evaluate(async () => {
  const { data } = await cloud.database.from('xs_overrides').select('id,kind,okey,note,row').limit(1000);
  const photos = (data || []).filter(o => o.kind === 'photos');
  const byKey = {};
  for (const o of photos) {
    (byKey[o.okey] = byKey[o.okey] || []).push({
      id: o.id, note: o.note,
      len: (o.row && o.row.album || []).length,
      heads: (o.row && o.row.album || []).map(x => String(x).length)
    });
  }
  const dups = Object.entries(byKey).filter(([k, v]) => v.length > 1);
  return { totalPhotos: photos.length, dupKeys: dups };
});
console.log(JSON.stringify(r, null, 2).slice(0, 16000));
await browser.close();
