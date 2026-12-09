import { createRequire } from 'module';
import fs from 'fs';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR', { waitUntil: 'load', timeout: 90000 });
await p.waitForFunction(() => typeof cloud !== 'undefined' && cloud && cloud.database && cloud.database.rpc, { timeout: 60000 });
const out = await p.evaluate(async () => {
  const r = await cloud.database.rpc('xs_photos_pub');
  if (r.error) return { error: String(r.error.message || r.error) };
  return { n: Array.isArray(r.data) ? r.data.length : -1, json: JSON.stringify(r.data) };
});
if (out.error) { console.log('RPC ERROR', out.error); await b.close(); process.exit(1); }
fs.writeFileSync('_ov_direct_raw.json', out.json, 'utf8');
console.log('direct rows:', out.n, 'bytes:', out.json.length);
await b.close();
