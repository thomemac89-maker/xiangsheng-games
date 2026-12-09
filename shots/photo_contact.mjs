import { createRequire } from 'module';
import { writeFileSync } from 'fs';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin');
await page.waitForTimeout(3000);
const r = await page.evaluate(async () => {
  const { data } = await cloud.database.rpc('xs_fb_all', { p_secret: 'jiachi2026' });
  const photos = (data || []).filter(x => x.payload && (x.payload.img || x.payload.data) && /photo|data|other/.test(x.payload.ty || 'data')).map(x => ({
    id: x.id, target: x.target, ty: x.payload.ty, img: x.payload.img || x.payload.data
  }));
  return photos;
});
writeFileSync('contact_photos.json', JSON.stringify(r));
console.log('photos', r.length, r.map(x => x.id + ':' + x.target).join(' '));
await browser.close();
