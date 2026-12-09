/* 批量补齐：已通过(pass)+带图+卡无照片 → 写 photos override（cover=0 有头, replace 整集覆盖） */
import { createRequire } from 'module';
import fs from 'fs';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const BASE = process.env.XS_BASE || 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin';
const LIMIT = process.env.LIMIT ? parseInt(process.env.LIMIT) : 9999;
const DRY = process.env.DRY === '1';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { localStorage.setItem('ann_v933', '1') });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push('PE ' + String(e).slice(0, 160)));
await p.goto(BASE, { waitUntil: 'load', timeout: 30000 });
await p.waitForTimeout(1500);
await p.fill('#aKey', 'jiachi2026');
await p.click('#aKeyBtn');
await p.waitForTimeout(1500);

const SRC = process.env.SRC || 'need_photos.json';
const need = JSON.parse(fs.readFileSync('C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/' + SRC, 'utf8'));
const list = need.slice(0, LIMIT);
console.log((DRY ? '[DRY] ' : '') + '待处理 ' + list.length + '/' + need.length + ' 张卡');

const written = [];
for (let i = 0; i < list.length; i++) {
  const t = list[i];
  const imgs = [...new Set(t.imgs)].filter(x => x && x.startsWith('data:image/'));
  if (!imgs.length) { console.log('跳过(无有效图) ' + t.key); continue; }
  const fbId = t.fbIds[0] || null;
  if (DRY) { console.log('DRY ' + t.key + ' imgs=' + imgs.length + ' cover=0 fb=' + fbId); continue; }
  let ok = false, retry = 0;
  while (!ok && retry < 3) {
    try {
      const res = await p.evaluate(async (args) => {
        const r = await cloud.database.rpc('xs_ov_set', {
          p_secret: 'jiachi2026', p_kind: 'photos', p_okey: args.key,
          p_row: { album: args.imgs, cover: 0, replace: true },
          p_fb_id: args.fbId, p_note: '批量补齐已通过照片 ' + args.name + ' ' + args.imgs.length + '张'
        });
        return r && r.data;
      }, { key: t.key, imgs, fbId, name: t.name });
      written.push({ key: t.key, name: t.name, id: res, imgs: imgs.length, fb: fbId });
      ok = true;
      if ((i + 1) % 10 === 0 || i === list.length - 1) console.log('✓ ' + (i + 1) + '/' + list.length + ' ' + t.key + ' #' + res);
    } catch (e) {
      retry++;
      if (retry >= 3) console.log('✗ 失败 ' + t.key + ' ' + String(e).slice(0, 100));
      else await p.waitForTimeout(400 * retry);
    }
  }
}

if (!DRY) {
  const WF = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/written_photos.json';
  let allWritten = written;
  try { const prev = JSON.parse(fs.readFileSync(WF, 'utf8')); const seen = new Set(prev.map(w => w.key)); allWritten = [...prev, ...written.filter(w => !seen.has(w.key))]; } catch (_) {}
  fs.writeFileSync(WF, JSON.stringify(allWritten, null, 2));
  console.log('写入完成 ' + written.length + '/' + list.length + '，累计 ' + allWritten.length + '，记录已存 written_photos.json');
  // 重载 overrides 验证
  const verify = await p.evaluate(async () => {
    OVR_ON = false; await loadOverrides();
    return {
      ovrKeys: Object.keys(OVR_ALBUM || {}).length,
      covers: written => written
    };
  });
  const check = await p.evaluate((keys) => keys.map(k => ({ key: k, has: (OVR_ALBUM[k] || []).length, cover: OVR_COVER[k] })), allWritten.map(w => w.key));
  const good = check.filter(c => c.has > 0 && c.cover === 0).length;
  console.log('验证：' + good + '/' + check.length + ' 张卡图集已生效且封面=第1张');
  const bad = check.filter(c => !(c.has > 0 && c.cover === 0)).slice(0, 10);
  if (bad.length) console.log('未生效样例', JSON.stringify(bad));
}
console.log('errs', errs.length, errs.slice(0, 3));
await b.close();
