import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin');
await page.waitForTimeout(2800);
const r = await page.evaluate(async () => {
  const { data } = await cloud.database.from('xs_overrides').select('id,kind,okey,note,row').limit(1000);
  const keys = ['钱','隋意','随意','张夔龙','宇智波'];
  return (data || []).filter(o=>o.kind==='photos' && keys.some(k=>(o.okey||'').includes(k))).map(o=>({id:o.id,okey:o.okey,note:o.note,albumLen:(o.row&&o.row.album||[]).length,albumHeads:(o.row&&o.row.album||[]).map(x=>String(x).slice(0,40))}));
});
console.log(JSON.stringify(r, null, 2).slice(0,6000));
await browser.close();
