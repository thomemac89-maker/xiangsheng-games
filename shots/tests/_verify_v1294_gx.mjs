/* v12.94 审查站「评级批量」新增 X 档验收
   覆盖：X 目标按钮 / 顺序 / X 组可选中 / 选中后直接设为 X 的写入参数 / X 卡能改回常规档
        / X 卡点「升一级」不写云端 / UR 点「升一级」不窜到 X / 榜单未带改版 / 无 JS 错误
   全部 RPC 打桩，不碰线上数据。 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:4236';
let pass = 0, fail = 0;
const ok = (n, c, extra) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' · ' + n + (c ? '' : '  → ' + JSON.stringify(extra))); };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 1100, height: 900 } });
await ctx.addInitScript(() => { try { localStorage.setItem('ann_v12871', '1'); localStorage.setItem('xs_disc_ok', '1') } catch (e) { } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
p.on('dialog', d => d.accept());
await p.goto(BASE + '/?sharecode=DGZL52ZCWR#admin', { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(6000);

const ready = await p.evaluate(() => {
  const g = document.getElementById('aGate'); if (g) g.classList.add('ahidden');
  const m = document.getElementById('aMain'); if (m) m.classList.remove('ahidden');
  return !!(document.getElementById('grSetBtns') && typeof grApply === 'function');
});
ok('后台与评级批量接口可用', ready);

/* 全局桩：断开所有云端读写，只记录 xs_ov_set */
await p.evaluate(() => {
  window.__CALLS = [];
  cloud.database.rpc = (n, a) => {
    if (n === 'xs_ov_set') { window.__CALLS.push({ n, a }); return Promise.resolve({ data: 999, error: null }); }
    if (n === 'xs_ov_list') return Promise.resolve({ data: [], error: null });
    if (n === 'xs_ov_all_v2') return Promise.resolve({ data: [], error: null });
    if (n === 'xs_leaderboard_v2') return Promise.resolve({ data: { rows: [], total: 0, me: null }, error: null });
    return Promise.resolve({ data: null, error: null });
  };
  document.querySelector('.aTab[data-p="grade"]').click();
});
await p.waitForTimeout(1500);

/* 1. 目标档按钮 */
const btns = await p.evaluate(() => [...document.querySelectorAll('#grSetBtns .grChip')].map(x => x.textContent.trim()));
ok('「设为」按钮里有 X', btns.includes('X'), btns);
ok('X 排最前且常规五档都在', btns[0] === 'X' && ['N', 'R', 'SR', 'SSR', 'UR'].every(x => btns.includes(x)), btns);
ok('X 按钮有独立配色', await p.evaluate(() => !!document.querySelector('#grSetBtns .grXChip')));

/* 2. X 档分组可选中 */
const xGroup = await p.evaluate(() => {
  const sec = [...document.querySelectorAll('#grList .grSec')].find(s => (s.querySelector('b') || {}).textContent === 'X');
  if (!sec) return { found: false };
  const items = [...sec.nextElementSibling.querySelectorAll('.grItem')];
  return { found: true, n: items.length, noCount: items.filter(i => i.classList.contains('no')).length, head: sec.innerText.replace(/\s+/g, ' ').slice(0, 70) };
});
ok('X 档分组在列表里', xGroup.found && xGroup.n > 0, xGroup);
ok('X 档卡可选中（无禁用态）', xGroup.found && xGroup.noCount === 0, xGroup);
ok('X 档标题写明可选中', /可选中/.test(String(xGroup.head || '')), xGroup.head);

/* 3. 选中 UR + SR，点「X」→ 两条写入都是 X */
const submit = await p.evaluate(async () => {
  window.__CALLS = [];
  const pick1 = rare => {
    const sec = [...document.querySelectorAll('#grList .grSec')].find(s => (s.querySelector('b') || {}).textContent === rare);
    if (!sec) return 0;
    const it = sec.nextElementSibling.querySelector('.grItem');
    if (!it) return 0; it.click(); return 1;
  };
  GR_SEL.clear();
  const a = pick1('UR'), b = pick1('SR');
  const sel = GR_SEL.size;
  [...document.querySelectorAll('#grSetBtns .grChip')].find(x => x.textContent.trim() === 'X').click();
  await new Promise(r => setTimeout(r, 1200));
  const sets = window.__CALLS.filter(c => c.n === 'xs_ov_set').map(c => ({ ok: c.a.p_okey, rare: c.a.p_row && c.a.p_row.rare, note: c.a.p_note }));
  return { a, b, sel, sets, busy: GR_BUSY };
});
ok('能选中 UR 与 SR 各一张', submit.a === 1 && submit.b === 1 && submit.sel === 2, submit);
ok('点 X 后提交 2 条评级写入', submit.sets.length === 2, submit.sets);
ok('两条写入稀有度都是 X', submit.sets.length === 2 && submit.sets.every(s => s.rare === 'X'), submit.sets);
ok('备注写明批量评级 →X', submit.sets.every(s => /→X$/.test(String(s.note || ''))), submit.sets);
ok('发布后按钮解除占用', submit.busy === false, submit.busy);

/* 4. X 档卡可改回常规档 R */
const xOut = await p.evaluate(async () => {
  window.__CALLS = [];
  const sec = [...document.querySelectorAll('#grList .grSec')].find(s => (s.querySelector('b') || {}).textContent === 'X');
  if (!sec) return { ok: false, why: 'no X group' };
  GR_SEL.clear();
  sec.nextElementSibling.querySelector('.grItem').click();
  const key = [...GR_SEL][0];
  [...document.querySelectorAll('#grSetBtns .grChip')].find(x => x.textContent.trim() === 'R').click();
  await new Promise(r => setTimeout(r, 1200));
  const sets = window.__CALLS.filter(c => c.n === 'xs_ov_set').map(c => c.a.p_row && c.a.p_row.rare);
  const card = ALL.find(x => x.key === key) || {};
  const stillInX = [...([...document.querySelectorAll('#grList .grSec')].find(s => (s.querySelector('b') || {}).textContent === 'X').nextElementSibling.querySelectorAll('.grItem'))]
    .some(i => (i.textContent || '').indexOf(key.replace(/^[^:]+:/, '')) >= 0);
  return { ok: true, sets, key, rare: card.rare, stillInX };
});
ok('X 档卡能改回 R（写入 1 条 rare=R）', xOut.ok && xOut.sets.length === 1 && xOut.sets[0] === 'R', xOut);

/* 5. 重新取一张真正的 X 卡，点「升一级」不应写云端 */
const upBlocked = await p.evaluate(async () => {
  window.__CALLS = [];
  const sec = [...document.querySelectorAll('#grList .grSec')].find(s => (s.querySelector('b') || {}).textContent === 'X');
  if (!sec) return { ok: false, why: 'no X group' };
  const it = sec.nextElementSibling.querySelector('.grItem');
  if (!it) return { ok: false, why: 'empty X group' };
  GR_SEL.clear();
  it.click();
  const key = [...GR_SEL][0];
  const card = ALL.find(x => x.key === key) || {};
  document.getElementById('grUp').click();
  await new Promise(r => setTimeout(r, 1200));
  return { ok: true, key, rare: card.rare, sets: window.__CALLS.filter(c => c.n === 'xs_ov_set').length };
});
ok('X 卡点「升一级」不写云端（不在升降梯上）', upBlocked.ok && upBlocked.rare === 'X' && upBlocked.sets === 0, upBlocked);

/* 6. UR 点「升一级」不会窜到 X */
const urUp = await p.evaluate(async () => {
  window.__CALLS = [];
  const sec = [...document.querySelectorAll('#grList .grSec')].find(s => (s.querySelector('b') || {}).textContent === 'UR');
  if (!sec) return { ok: false, why: 'no UR group' };
  GR_SEL.clear();
  sec.nextElementSibling.querySelector('.grItem').click();
  document.getElementById('grUp').click();
  await new Promise(r => setTimeout(r, 1200));
  return { ok: true, sets: window.__CALLS.filter(c => c.n === 'xs_ov_set').map(c => c.a.p_row && c.a.p_row.rare) };
});
ok('UR 点「升一级」不会窜到 X', urUp.ok && !urUp.sets.includes('X'), urUp);

/* 7. 服务端确实接受 rare=X（xs_ov_set 无稀有度白名单，实测线上定义） */
ok('榜单未带改版（仍四榜）', await p.evaluate(() => JSON.stringify(LB_METRICS.map(x => x.k))) === '["cards","total","lv","draws"]');
ok('无 JS 错误', errs.length === 0, errs);

console.log(`\n=== ${pass} pass / ${fail} fail ===`);
await b.close();
process.exit(fail ? 1 : 0);
