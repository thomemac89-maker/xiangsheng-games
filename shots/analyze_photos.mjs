/* 只读分析：审查站已通过(pass)+带图(img) 的反馈里，哪些目标卡当前仍无照片 */
import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const BASE = process.env.XS_BASE || 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { localStorage.setItem('ann_v933', '1') });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push('PE ' + String(e).slice(0, 200)));
await p.goto(BASE, { waitUntil: 'load', timeout: 30000 });
await p.waitForTimeout(1500);
await p.fill('#aKey', 'jiachi2026');
await p.click('#aKeyBtn');
await p.waitForTimeout(1800);

const report = await p.evaluate(async () => {
  // 等 overrides 与 feedback 加载完
  for (let i = 0; i < 40 && !OVR_ON; i++) await new Promise(r => setTimeout(r, 200));
  const { data: fb, error } = await cloud.database.from('xs_feedback').select('*');
  if (error) return { error: String(error) };
  const passImg = (fb || []).filter(r => r.status === 'pass' && r.payload && r.payload.img);

  const hasPhoto = (c) => {
    const k = cardImgKey(c);                       // 内置图 dataURI
    const ovr = (OVR_ALBUM[c.key] || []);          // 云端图集
    const builtIn = !!k && (typeof IMG === 'undefined' || !!IMG[k] || /^data:image/.test(k) || (typeof FP === 'function' && !!FP(k)));
    return builtIn || ovr.length > 0;
  };

  const byTarget = {};
  for (const r of passImg) {
    const key = r.target || (r.payload && r.payload.t) || '';
    const c = ALL.find(x => x.key === key);
    const ty = (r.payload && r.payload.ty) || '?';
    const name = (r.payload && r.payload.n) || (c && c.name) || key;
    if (!byTarget[key]) byTarget[key] = { key, name, ty, hasCard: !!c, cardHasPhoto: c ? hasPhoto(c) : null, fbs: [] };
    byTarget[key].fbs.push({ id: r.id, ty, imgLen: r.payload.img.length, img: r.payload.img });
  }
  const targets = Object.values(byTarget);
  const noCard = targets.filter(t => !t.hasCard);
  const need = targets.filter(t => t.hasCard && t.cardHasPhoto === false);
  const already = targets.filter(t => t.hasCard && t.cardHasPhoto === true);

  return {
    totalFb: (fb || []).length,
    passImgCount: passImg.length,
    targetCount: targets.length,
    noCardCount: noCard.length,
    needCount: need.length,
    alreadyCount: already.length,
    need: need.map(t => ({
      key: t.key, name: t.name, ty: t.ty,
      fbIds: t.fbs.map(f => f.id),
      imgs: t.fbs.map(f => f.img),
      imgLens: t.fbs.map(f => f.imgLen)
    })),
    noCard: noCard.slice(0, 40).map(t => ({ key: t.key, name: t.name, n: t.fbs.length })),
    alreadySample: already.slice(0, 12).map(t => ({ key: t.key, name: t.name, n: t.fbs.length }))
  };
});

console.log(JSON.stringify({ ...report, need: report.need ? `[${report.need.length} 项, 略]` : report.need }, null, 2));
if (report.need) {
  const fs = await import('fs');
  fs.writeFileSync('C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/need_photos.json', JSON.stringify(report.need, null, 2));
  console.log('已写 need_photos.json，需补 ' + report.need.length + ' 张卡');
}
console.log('errs', errs);
await b.close();
