import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin');
await page.waitForTimeout(3000);
const r = await page.evaluate(async () => {
  const SEC = 'jiachi2026';
  const { data, error } = await cloud.database.rpc('xs_fb_all', { p_secret: SEC });
  if (error) return { error: error.message };
  const rows = (data || []).filter(x => x.status === 'pending');
  return rows.map(x => ({
    id: x.id, target: x.target, ty: x.payload && x.payload.ty,
    payload: x.payload
  }));
});
console.log(JSON.stringify(r, null, 2).slice(0, 16000));
await browser.close();
