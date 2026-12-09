import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin');
await page.waitForTimeout(3000);
const r = await page.evaluate(async () => {
  const { data } = await cloud.database.rpc('xs_fb_all', { p_secret: 'jiachi2026' });
  const { data: ovs } = await cloud.database.from('xs_overrides').select('*').limit(1000);
  const hit = (data || []).filter(x => /浩文|皓文|钱城|隋意|随意|截图/.test(JSON.stringify(x.payload || {})));
  const ovHit = (ovs || []).filter(x => /浩文|皓文|钱城|隋意|随意/.test(JSON.stringify(x)));
  return {
    fbHit: hit.map(x => ({ id: x.id, status: x.status, target: x.target, payload: x.payload })),
    ovHit: ovHit.map(x => ({ id: x.id, kind: x.kind, okey: x.okey, row: x.row, note: x.note }))
  };
});
console.log(JSON.stringify(r, null, 2).slice(0, 20000));
await browser.close();
