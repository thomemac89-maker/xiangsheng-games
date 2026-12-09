/* v9.34 回归：图片排版「发布到全站」真正调用云端（修复 cloud 变量遮蔽） */
import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const BASE = process.env.XS_BASE || 'http://127.0.0.1:4173/?sharecode=DGZL52ZCWR#admin';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { localStorage.setItem('ann_v933', '1'); localStorage.setItem('ann_v936', '1') });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push('PE ' + String(e).slice(0, 220)));
p.on('console', m => { if (m.type() === 'error') errs.push('CE ' + m.text().slice(0, 180)) });
await p.goto(BASE, { waitUntil: 'load', timeout: 30000 });
await p.waitForTimeout(1400);
let pass = 0, fail = 0;
const chk = (n, c, extra) => { if (c) { pass++; console.log('✅ ' + n + (extra ? ' ' + extra : '')) } else { fail++; console.log('❌ ' + n + (extra ? ' ' + extra : '')) } };

await p.fill('#aKey', 'jiachi2026');
await p.click('#aKeyBtn');
await p.waitForTimeout(1300);

// hook 全局 cloud.database.rpc，记录每次调用名与返回记录号
await p.evaluate(() => {
  window.__rpcLog = [];
  const orig = cloud.database.rpc.bind(cloud.database);
  cloud.database.rpc = async (...a) => { const r = await orig(...a); window.__rpcLog.push({ n: a[0], d: r && r.data }); return r; };
});

// 进入图片排版 tab，点第一张卡
await p.evaluate(() => document.querySelector('.aTab[data-p="photo"]').click());
await p.waitForTimeout(500);
const cardCount = await p.evaluate(() => document.querySelectorAll('#aPhotoBody .aPick').length);
chk('图片排版卡片列表非空', cardCount > 0, cardCount + ' 张');
const opened = await p.evaluate(() => { const c = document.querySelector('#aPhotoBody .aPick'); if (!c) return false; c.click(); return true; });
await p.waitForTimeout(500);
const pre = await p.evaluate(() => ({
  go: document.getElementById('peGo')?.textContent.trim(),
  reset: !!document.getElementById('peReset'),
  tiles: document.querySelectorAll('#peGrid .peTile').length
}));
chk('图片编辑器打开', opened && pre.go === '🚀 发布到全站' && pre.reset, JSON.stringify(pre));

// 先加一张图（1x1 透明 PNG，避免网络请求），更贴近真实操作
const added = await p.evaluate(() => {
  const img = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';
  const el = document.getElementById('peUrl');
  if (!el) return false;
  el.value = img; document.getElementById('peUrlBtn').click(); return true;
});
await p.waitForTimeout(300);
const tilesAfter = await p.evaluate(() => document.querySelectorAll('#peGrid .peTile').length);
chk('加图后缩略图出现', added && tilesAfter > 0, 'tiles=' + tilesAfter);

// 真点发布到全站
await p.evaluate(() => { window.__rpcLog = []; $('toast').textContent = ''; document.getElementById('peGo').click(); });
await p.waitForTimeout(2400);
const post = await p.evaluate(() => ({
  on: document.getElementById('ovDone')?.classList.contains('on'),
  title: document.getElementById('ovDoneTitle')?.textContent || '',
  body: document.getElementById('ovDoneBody')?.textContent || '',
  toast: $('toast')?.textContent || '',
  btn: document.getElementById('peGo')?.textContent.trim(),
  rpc: window.__rpcLog || []
}));
const photosCall = post.rpc.find(r => r.n === 'xs_ov_set');
chk('xs_ov_set 真被调用（根因修复）', !!photosCall, JSON.stringify(post.rpc.map(r => r.n)));
chk('发布回执明确成功', post.on && post.title === '发布到全站成功', post.title + ' | toast=' + post.toast);
chk('回执含记录号', /#\d+/.test(post.body), post.body.replace(/\s+/g, ' ').slice(0, 90));
chk('回执反映实际图数', /1 张照片/.test(post.body), post.body.replace(/\s+/g, ' ').slice(0, 90));
chk('无失败提示', !/失败|异常/.test(post.toast), 'toast=' + post.toast);

// 清理测试写入的记录，避免污染线上数据
if (photosCall && photosCall.d) {
  try { await p.evaluate(id => cloud.database.rpc('xs_ov_del', { p_secret: 'jiachi2026', p_id: id }), photosCall.d); console.log('🧹 已清理测试记录 #' + photosCall.d); }
  catch (e) { console.log('🧹 清理记录失败（不影响功能判定）：' + String(e).slice(0, 80)); }
}

chk('浏览器零报错', errs.length === 0, errs.slice(0, 3).join(' | '));
console.log('\n结果：' + pass + ' PASS / ' + fail + ' FAIL');
await b.close();
process.exit(fail ? 1 : 0);
