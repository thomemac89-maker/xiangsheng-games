/* v9.33 回归：审查站发布到全站 + 可视化改动对照 */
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
await p.waitForTimeout(1500);
let pass = 0, fail = 0;
const chk = (n, c, extra) => { if (c) { pass++; console.log('✅ ' + n + (extra ? ' ' + extra : '')) } else { fail++; console.log('❌ ' + n + (extra ? ' ' + extra : '')) } };

// 1. 版本与入口
const boot = await p.evaluate(() => ({
  ann: document.querySelector('#annMask h2')?.textContent || '',
  tab: document.querySelector('.aTab[data-p="log"]')?.textContent || '',
  cloud: !!cloud
}));
chk('公告升 v9.40', boot.ann.includes('v9.40'), boot.ann);
chk('改动日志改名可视化', boot.tab.includes('改动可视化'), boot.tab);
chk('云服务已连接', boot.cloud);

// 2. 进入审查站
await p.fill('#aKey', 'jiachi2026');
await p.click('#aKeyBtn');
await p.waitForTimeout(1200);
const fb = await p.evaluate(() => ({
  toggles: document.querySelectorAll('#aCloudList [data-a="fbvis"]').length,
  editBtn: [...document.querySelectorAll('#aCloudList .abtn')].some(x => x.textContent.includes('修改并发布到全站'))
}));
chk('观众勘误有诉求卡面入口', fb.toggles > 0, fb.toggles + ' 条');
chk('修改按钮文案更新', fb.editBtn);
await p.evaluate(() => document.querySelector('#aCloudList [data-a="fbvis"]')?.click());
await p.waitForTimeout(200);
const fbOpen = await p.evaluate(() => ({
  opened: !!document.querySelector('#aCloudList [data-fbvis].on .ovFbVisual'),
  cards: document.querySelectorAll('#aCloudList [data-fbvis].on .ovMiniBox').length
}));
chk('诉求卡面按需展开', fbOpen.opened && fbOpen.cards > 0, JSON.stringify(fbOpen));

// 3. 编辑弹窗实时卡面对照
await p.evaluate(() => document.querySelector('.aTab[data-p="edit"]').click());
await p.waitForTimeout(400);
const opened = await p.evaluate(() => {
  const cell = [...document.querySelectorAll('#aOvAnyList .aPick')].find(x => x.textContent.includes('阎鹤祥')) || document.querySelector('#aOvAnyList .aPick');
  if (!cell) return false; cell.click(); return true;
});
await p.waitForTimeout(400);
const pv0 = await p.evaluate(() => ({
  cards: document.querySelectorAll('#ovPreview .ovMiniBox').length,
  diffs: document.querySelectorAll('#ovPreview .ovDiffRow').length,
  btn: document.getElementById('ovGo')?.textContent.trim(),
  editor: getComputedStyle(document.getElementById('ovEditor')).display
}));
chk('编辑弹窗打开且有发布前后卡面', opened && pv0.editor === 'block' && pv0.cards === 2, JSON.stringify(pv0));
chk('发布按钮改名发布到全站', pv0.btn === '🚀 发布到全站', pv0.btn);

// 4. 改介绍 → 实时差异出现
const changed = await p.evaluate(() => {
  const el = document.getElementById('ov_desc');
  if (!el) return false;
  el.value = el.value + '【v933可视化测试】';
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
});
await p.waitForTimeout(250);
const pv1 = await p.evaluate(() => ({
  text: document.getElementById('ovPreview')?.textContent || '',
  news: document.querySelectorAll('#ovPreview .ovDiffNew').length
}));
chk('输入后差异实时标注', changed && pv1.text.includes('v933可视化测试') && pv1.news > 0, JSON.stringify({ news: pv1.news }));

// 5. 真发布到全站
await p.evaluate(() => document.getElementById('ovGo').click());
await p.waitForTimeout(1900);
const done = await p.evaluate(() => ({
  on: document.getElementById('ovDone')?.classList.contains('on'),
  title: document.getElementById('ovDoneTitle')?.textContent || '',
  body: document.getElementById('ovDoneBody')?.textContent || '',
  verify: document.getElementById('ovDoneVerify')?.textContent || '',
  visCards: document.querySelectorAll('#ovDoneVisual .ovMiniBox').length,
  visDiff: document.querySelectorAll('#ovDoneVisual .ovDiffRow').length
}));
chk('发布回执明确成功', done.on && done.title === '发布到全站成功', done.title);
chk('回执含改动前后卡面', done.visCards === 2 && done.visDiff > 0, JSON.stringify({ cards: done.visCards, diff: done.visDiff }));
chk('回执含云端核实', done.verify.includes('云端已核实'), done.verify.slice(0, 70));
const m = /改动记录\s*#(\d+)/.exec(done.body);
const testId = m ? +m[1] : null;
chk('回执含具体记录号', !!testId, testId ? '#' + testId : done.body.slice(0, 80));

// 6. 改动日志可视化展开
await p.evaluate(() => { document.getElementById('ovDoneOk').click(); document.querySelector('.aTab[data-p="log"]').click() });
await p.waitForTimeout(900);
const log = await p.evaluate((id) => {
  const item = [...document.querySelectorAll('#aOvList .aitem')].find(x => x.textContent.includes('#' + id));
  if (!item) return { found: false };
  const chips = item.querySelectorAll('.ovDiffChip').length;
  const btn = item.querySelector('[data-a="vis"]');
  btn?.click();
  return { found: true, chips, hasBtn: !!btn };
}, testId || 0);
await p.waitForTimeout(300);
const logAfter = await p.evaluate((id) => {
  const item = [...document.querySelectorAll('#aOvList .aitem')].find(x => x.textContent.includes('#' + id));
  const box = item?.querySelector('[data-vis]');
  return { on: box?.classList.contains('on'), cards: box?.querySelectorAll('.ovMiniBox').length || 0, diff: box?.querySelectorAll('.ovDiffRow').length || 0 };
}, testId || 0);
chk('改动日志有差异摘要', log.found && log.chips > 0, JSON.stringify(log));
chk('点看卡面可展开发布前后', logAfter.on && logAfter.cards === 2 && logAfter.diff > 0, JSON.stringify(logAfter));

// 7. 清理测试记录（不污染线上）
if (testId) {
  const cleaned = await p.evaluate(async (id) => {
    const r = await cloud.database.rpc('xs_ov_del', { p_secret: ADMIN_KEY, p_id: id });
    return !!(r && (r.success || r.status === 204));
  }, testId);
  chk('测试改动已清理', cleaned, '#' + testId);
}

// 8. 包/照片可视化函数无异常
const misc = await p.evaluate(() => {
  try {
    const a = ovOverrideVisual({ kind: 'pack', okey: 'classic', row: { name: '测试包', size: 7, tier: 2, keys: ['actor:阎鹤祥'] } });
    const c = ovOverrideVisual({ kind: 'photos', okey: 'actor:阎鹤祥', row: { album: [], cover: 0 } });
    return { pack: a.length > 0, photo: c.length > 0 };
  } catch (e) { return { err: String(e && e.message || e) } }
});
chk('卡包/照片可视化正常', misc.pack && misc.photo, JSON.stringify(misc));

console.log('errs:', errs.length ? errs.slice(0, 6) : '0 ✅');
console.log(`RESULT: ${pass} pass / ${fail} fail`);
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/v933_admin_visual.png', fullPage: false });
await b.close();
process.exit(fail ? 1 : 0);
