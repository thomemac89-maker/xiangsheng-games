/* 只读补充：交叉现有 override + 边界类型明细 + noCard */
import { createRequire } from 'module';
import fs from 'fs';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const BASE = process.env.XS_BASE || 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { localStorage.setItem('ann_v933', '1') });
const p = await ctx.newPage();
await p.goto(BASE, { waitUntil: 'load', timeout: 30000 });
await p.waitForTimeout(1500);
await p.fill('#aKey', 'jiachi2026');
await p.click('#aKeyBtn');
await p.waitForTimeout(1500);

const need = JSON.parse(fs.readFileSync('C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/need_photos.json', 'utf8'));
const keys = need.map(t => t.key);

const ovr = await p.evaluate(async (keys) => {
  const { data, error } = await cloud.database.from('xs_overrides').select('*');
  if (error) return { error: String(error) };
  const set = new Set(keys);
  return (data || []).filter(o => set.has(o.okey)).map(o => ({
    okey: o.okey, kind: o.kind, enabled: o.enabled, id: o.id,
    cover: o.row && o.row.cover, albumLen: (o.row && o.row.album || []).length, fb_id: o.fb_id
  }));
}, keys);

const byKey = {};
for (const t of need) byKey[t.key] = t;
console.log('=== 80 key 的现有 override ===');
console.log(JSON.stringify(ovr, null, 2));
console.log('=== 边界类型明细（ty!==photo）===');
need.filter(t => t.ty !== 'photo').forEach(t => console.log(t.key, '| ty=' + t.ty, '|', t.name, '| fb=' + t.fbIds.join(',')));
console.log('=== 现有 override 覆盖的 key 数 ===', new Set(ovr.map(o => o.okey)).size, '/', keys.length);
await b.close();
