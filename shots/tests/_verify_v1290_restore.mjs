/* v12.90 审查站「卡下架后无法恢复」修复验收
   覆盖：列表取 300 条找不到老记录 / 搜索走服务端 / 下架记录按钮语义 / toggle 静默吞错 / 恢复后重建卡池 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:4231';
let pass = 0, fail = 0;
const ok = (n, c, extra) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' · ' + n + (c ? '' : '  → ' + JSON.stringify(extra))); };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 1100, height: 900 } });
await ctx.addInitScript(() => { try { localStorage.setItem('ann_v12870', '1'); localStorage.setItem('xs_disc_ok', '1') } catch (e) { } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
await p.goto(BASE + '/?sharecode=DGZL52ZCWR#admin', { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(7000);

/* 绕过 WorkBuddy 登录 gate：直接把后台面板亮出来（本测试只验前端交互与调用参数） */
const ready = await p.evaluate(() => {
  const g = document.getElementById('aGate'); if (g) g.classList.add('ahidden');
  const m = document.getElementById('aMain'); if (m) m.classList.remove('ahidden');
  return !!(document.getElementById('aOvList') && document.getElementById('aOvQ') && typeof aOvLoad === 'function');
});
ok('后台面板与实时改动接口可用', ready);

/* ---- 桩：一条下架记录 + 一条普通修改 ---- */
await p.evaluate(() => {
  window.__C = { calls: [], toggleOK: true, searchCalls: [] };
  const rows = [
    { id: 2342, kind: 'del', okey: 'actor:石炎（石琂）', row: null, note: '下架 石炎（石琂）', enabled: true, created_at: '2026-12-11T11:01:48+08:00' },
    { id: 2343, kind: 'actor', okey: 'actor:杨波', row: { n: '杨波' }, note: '作者编辑 杨波', enabled: true, created_at: '2026-12-11T11:04:02+08:00' }
  ];
  window.__ROWS = rows;
  cloud.database.rpc = (n, a) => {
    window.__C.calls.push({ n, a });
    if (n === 'xs_ov_list') return Promise.resolve({ data: rows.map(r => ({ ...r })), error: null });
    if (n === 'xs_ov_search_v2') {
      window.__C.searchCalls.push(a);
      const q = String(a.p_q || '');
      return Promise.resolve({ data: rows.filter(r => (r.okey + ' ' + r.note).includes(q)).map(r => ({ ...r })), error: null });
    }
    if (n === 'xs_ov_toggle') {
      if (!window.__C.toggleOK) return Promise.resolve({ data: null, error: { message: 'forbidden' } });
      return Promise.resolve({ data: 1, error: null });
    }
    return Promise.resolve({ data: null, error: null });
  };
  /* 阻止 delay 后的真刷新，记录意图 */
  try {
    const t = window.setTimeout;
    window.setTimeout = function (fn, ms) {
      if (ms === 800) { window.__RELOAD_PLAN = 1; return 0; }
      return t(fn, ms);
    };
  } catch (e) { }
  return true;
});

await p.evaluate(() => aOvLoad());
await p.waitForTimeout(400);

/* ---- 1. 下架记录的文案语义 ---- */
const del = await p.evaluate(() => {
  const it = [...document.querySelectorAll('#aOvList .aitem')].find(x => /下架「石炎/.test(x.innerText));
  if (!it) return null;
  const btn = it.querySelector('[data-a="tg"]');
  return { text: it.innerText.replace(/\n+/g, ' | '), btn: btn ? btn.textContent.trim() : '', btnCls: btn ? btn.className : '', chips: it.querySelector('.ovDiffChips') ? it.querySelector('.ovDiffChips').innerText : '' };
});
ok('下架记录标题显示卡名而非后台 key', !!del && /下架「石炎（石琂）」/.test(del.text), del && del.text);
ok('下架记录状态写「卡已下架」', !!del && /卡已下架/.test(del.text), del && del.text);
ok('下架记录按钮是「恢复上架」（不是「停用撤销」）', !!del && del.btn === '恢复上架', del && del.btn);
ok('下架记录 chips 写明「全站下架中」', !!del && /全站下架中/.test(del.chips), del && del.chips);

/* ---- 2. 搜索走服务端全量（不再本地过滤 300 条） ---- */
await p.evaluate(() => { const q = document.getElementById('aOvQ'); q.value = '石炎'; return aOvLoad(); });
await p.waitForTimeout(400);
const searched = await p.evaluate(() => ({
  calls: window.__C.searchCalls.length,
  arg: window.__C.searchCalls[0] || null,
  n: document.querySelectorAll('#aOvList .aitem').length
}));
ok('搜索改调服务端 xs_ov_search_v2', searched.calls === 1, searched.calls);
ok('搜索参数带关键词与上限', !!searched.arg && searched.arg.p_q === '石炎' && searched.arg.p_limit === 400, searched.arg);
ok('搜索命中下架记录', searched.n === 1, searched.n);
ok('列表顶部说明提示可搜更早记录', await p.evaluate(() => /找更早的改动请在上方搜索卡名|检索全库/.test(document.getElementById('aOvStat').innerText)), null);

/* ---- 3. toggle 失败必须出声（旧版静默） ---- */
await p.evaluate(() => { window.__C.toggleOK = false; window.__TOASTS = []; const o = window.toast; window.toast = m => { window.__TOASTS.push(String(m)); try { o && o(m) } catch (e) { } }; });
await p.evaluate(() => { const it = [...document.querySelectorAll('#aOvList .aitem')].find(x => /下架「石炎/.test(x.innerText)); it.querySelector('[data-a="tg"]').click(); });
await p.waitForTimeout(600);
const failed = await p.evaluate(() => ({ toasts: window.__TOASTS || [], plans: !!window.__RELOAD_PLAN, enabled: (aOvRows.find(r => r.id === 2342) || {}).enabled }));
ok('失败时弹出明确错误（不再静默）', failed.toasts.some(t => /操作失败/.test(t)), failed.toasts);
ok('失败时不触发刷新', failed.plans === false, failed.plans);
ok('失败时本地状态不被改写（记录仍为已下架）', failed.enabled === true, failed.enabled);

/* ---- 4. 恢复成功：调用参数 + 刷新重建卡池 ---- */
const before = await p.evaluate(() => ({ plans: !!window.__RELOAD_PLAN, calls: window.__C.calls.filter(c => c.n === 'xs_ov_toggle').length }));
await p.evaluate(() => { window.__C.toggleOK = true; window.__C.calls = []; window.__TOASTS = []; });
await p.evaluate(() => { const it = [...document.querySelectorAll('#aOvList .aitem')].find(x => /下架「石炎/.test(x.innerText)); it.querySelector('[data-a="tg"]').click(); });
await p.waitForTimeout(700);
const restored = await p.evaluate(() => {
  const c = window.__C.calls.find(x => x.n === 'xs_ov_toggle');
  return { arg: c ? c.a : null, toasts: window.__TOASTS || [], plans: !!window.__RELOAD_PLAN, enabled: (aOvRows.find(r => r.id === 2342) || {}).enabled };
});
ok('恢复时调用 toggle 且 p_on=false', !!restored.arg && restored.arg.p_on === false && restored.arg.p_id === 2342, restored.arg);
ok('恢复后本地记录标记为已停用', restored.enabled === false, restored.enabled);
ok('恢复后提示「已恢复上架」', restored.toasts.some(t => /已恢复上架/.test(t)), restored.toasts);
ok('恢复后安排整页重建（卡池才能真正长回来）', restored.plans === true, restored.plans);

/* ---- 5. 普通修改记录的按钮语义保持原样 ---- */
await p.evaluate(() => { const q = document.getElementById('aOvQ'); q.value = ''; return aOvLoad(); });
await p.waitForTimeout(400);
const normal = await p.evaluate(() => {
  const it = [...document.querySelectorAll('#aOvList .aitem')].find(x => /杨波/.test(x.innerText) && !/下架/.test(x.innerText));
  if (!it) return null;
  const btn = it.querySelector('[data-a="tg"]');
  return { btn: btn ? btn.textContent.trim() : '', badge: /生效中/.test(it.innerText) };
});
ok('普通修改记录仍是「停用撤销」+「生效中」', !!normal && normal.btn === '停用撤销' && normal.badge === true, normal);

ok('无页面脚本异常', errs.length === 0, errs.slice(0, 3));

await b.close();
console.log('\n结果: PASS=' + pass + ' FAIL=' + fail);
process.exit(fail ? 1 : 0);
