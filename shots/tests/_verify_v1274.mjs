/* v12.74 ① 叉掉不开＝不算开（退回卡包） ② 卡池热刷新（新通过卡别人手机可见） */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const URL = process.argv[2] || 'http://127.0.0.1:4221/index.html';
let fail = 0;
const ok = (n, c, i) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  [' + JSON.stringify(i) + ']' : '')); if (!c) fail++; };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => {
  try { localStorage.setItem('ann_v12490', '1'); } catch (e) {}
  const t = setInterval(() => { const a = document.getElementById('annMask'); if (a) a.style.display = 'none'; }, 200);
  setTimeout(() => clearInterval(t), 20000);
});
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 240)));
await p.goto(URL, { waitUntil: 'load', timeout: 120000 });
await p.waitForTimeout(9000);

/* ---------- 一、叉掉退回 ---------- */
const r1 = await p.evaluate(() => {
  const out = {};
  save.packs.classic = 3; persist(); renderPacks();
  const t = x => x;
  startOpen('classic', 1);
  out.afterStart = save.packs.classic;              // 期望 2（垫付了）
  document.getElementById('opClose').click();
  out.afterClose = save.packs.classic;              // 期望 3（退回）
  out.maskOff = !document.getElementById('openMask').classList.contains('on');
  /* 多包连开是「自动撕开」设计，不算中途放弃：关掉界面也不能退，卡已发 */
  startOpen('classic', 2);
  out.multiStart = save.packs.classic;              // 期望 1
  document.getElementById('opClose').click();
  out.multiClose = save.packs.classic;              // 期望 1（已自动开，不退）
  /* 叉掉之后必须还能正常再开一包（不能卡在「正在开」） */
  startOpen('classic', 1);
  out.reStart = save.packs.classic;                 // 期望 0
  document.getElementById('opClose').click();
  out.reClose = save.packs.classic;                 // 期望 1
  return out;
});
ok('开包瞬间先扣除（垫付）', r1.afterStart === 2, r1.afterStart);
ok('叉掉不开 → 卡包原额退回', r1.afterClose === 3, r1.afterClose);
ok('× 仍能关掉界面', r1.maskOff === true, r1.maskOff);
ok('多包连开属自动撕开，关界面不退（卡已发）', r1.multiStart === 1 && r1.multiClose === 1, { start: r1.multiStart, close: r1.multiClose });
ok('叉掉后还能正常再开一包（不卡死）', r1.reStart === 0 && r1.reClose === 1, { start: r1.reStart, close: r1.reClose });

/* 真开完（不叉）→ 不退，正常发卡 */
await p.waitForTimeout(1200);
const r2 = await p.evaluate(async () => {
  const gotBefore = Object.keys(save.got).length;
  save.packs.classic = 3; persist(); renderPacks();
  startOpen('classic', 1);
  const mid = save.packs.classic;
  reveal(false);
  await new Promise(r => setTimeout(r, 1400));
  const resOn = document.getElementById('opResult').classList.contains('on');
  document.getElementById('opClose3').click();
  return { mid, after: save.packs.classic, resOn, gotUp: Object.keys(save.got).length > gotBefore || save.draws > 0 };
});
ok('正常撕开：扣包生效（不退）', r2.mid === 2 && r2.after === 2, r2);
ok('正常撕开：出了结果页', r2.resOn === true, r2.resOn);
ok('正常撕开：「收下」不会误退包', r2.after === 2, r2.after);

/* 一键开包（自动撕）路径也不能被误退 */
const r3 = await p.evaluate(async () => {
  save.quick = true; save.packs.classic = 2; persist(); renderPacks();
  startOpen('classic', 1);
  await new Promise(r => setTimeout(r, 900));
  const afterAuto = save.packs.classic;
  document.getElementById('opClose2').click();
  save.quick = false; persist();
  return { afterAuto, afterClose: save.packs.classic };
});
ok('一键开包（自动撕开）关闭结果页不误退', r3.afterAuto === 1 && r3.afterClose === 1, r3);

/* 反刷包：只剩 1 包时「开→叉」反复操作不能把库存刷上去（renderPacks 有「全空补 10 包」机制） */
const r5 = await p.evaluate(() => {
  Object.keys(save.packs).forEach(k => save.packs[k] = 0);
  save.packs.classic = 1; persist(); renderPacks();
  const seq = [];
  for (let i = 0; i < 5; i++) {
    startOpen('classic', 1);
    document.getElementById('opClose').click();
    seq.push(save.packs.classic);
  }
  return { seq, end: save.packs.classic };
});
ok('只剩 1 包时反复「开→叉」不会刷出额外卡包', r5.seq.every(v => v === 1) && r5.end === 1, r5);

/* ---------- 二、卡池热刷新 ---------- */
const r4 = await p.evaluate(async () => {
  const out = { hasFn: typeof refreshPool === 'function', hasBtn: !!document.getElementById('poolRefBtn') };
  const realRpc = cloud.database.rpc.bind(cloud.database);
  const fake = [{ id: 90001, kind: 'add', okey: '', row: { ty: 'actor', n: '测试热刷新甲', era: '当代', rare: 'R', region: '各地', org: '青年演员', desc: '热刷新测试卡' }, enabled: true, note: 'test' }];
  cloud.database.rpc = async (fn, args) => (fn === 'xs_ov_all_v2' ? { data: fake, error: null } : realRpc(fn, args));
  await refreshPool(true);
  out.inAll = ALL.some(c => c.name === '测试热刷新甲');
  out.inCodex = CODEX_ALL.some(c => c.name === '测试热刷新甲');
  /* 节流：180s 内的自动刷新应直接跳过（不再发请求） */
  let calls = 0;
  cloud.database.rpc = async (fn, args) => { if (fn === 'xs_ov_all_v2') calls++; return fn === 'xs_ov_all_v2' ? { data: fake, error: null } : realRpc(fn, args); };
  await refreshPool(false);
  out.autoCalls = calls;
  await refreshPool(false);
  out.autoCalls2 = calls;
  cloud.database.rpc = realRpc;
  return out;
});
ok('有热刷新能力与手动按钮', r4.hasFn === true && r4.hasBtn === true, r4);
ok('刷新后新通过的卡立刻进卡池', r4.inAll === true, r4.inAll);
ok('刷新后新卡进图鉴可搜索集（CODEX_ALL）', r4.inCodex === true, r4.inCodex);
ok('180 秒内的自动刷新被节流（不重复下载）', r4.autoCalls === 0 && r4.autoCalls2 === 0, { a: r4.autoCalls, b: r4.autoCalls2 });

ok('无脚本报错', errs.length === 0, errs.slice(0, 3));

await b.close();
console.log('\n失败 ' + fail);
process.exit(fail ? 1 : 0);
