/* v12.94 线上验收：评级批量里能直接把卡设成 X（打桩，不写云端数据） */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
let pass = 0, fail = 0;
const ok = (n, c, e) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' · ' + n + (c ? '' : '  → ' + JSON.stringify(e))); };
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 430, height: 860 } });
await ctx.addInitScript(() => { try { localStorage.setItem('ann_v12871', '1'); localStorage.setItem('xs_disc_ok', '1') } catch (e) { } });
const p = await ctx.newPage(); const errs = [];
p.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
p.on('dialog', d => d.accept());
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR&_t=' + Date.now() + '#admin', { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(9000);
const ready = await p.evaluate(() => {
  const g = document.getElementById('aGate'); if (g) g.classList.add('ahidden');
  const m = document.getElementById('aMain'); if (m) m.classList.remove('ahidden');
  return !!(document.getElementById('grSetBtns') && typeof grApply === 'function' && typeof GR_TARGETS !== 'undefined');
});
ok('线上后台可打开、评级批量已加载', ready);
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
const btns = await p.evaluate(() => [...document.querySelectorAll('#grSetBtns .grChip')].map(x => x.textContent.trim()));
ok('线上「设为」里有 X', btns.includes('X'), btns);
const run = await p.evaluate(async () => {
  const sec = [...document.querySelectorAll('#grList .grSec')].find(s => (s.querySelector('b') || {}).textContent === 'UR');
  if (!sec) return { ok: false };
  GR_SEL.clear(); sec.nextElementSibling.querySelector('.grItem').click();
  [...document.querySelectorAll('#grSetBtns .grChip')].find(x => x.textContent.trim() === 'X').click();
  await new Promise(r => setTimeout(r, 1500));
  const sets = window.__CALLS.filter(c => c.n === 'xs_ov_set').map(c => ({ rare: c.a.p_row && c.a.p_row.rare, note: c.a.p_note }));
  return { ok: true, sets };
});
ok('线上选中 UR 点 X → 写入 rare=X', run.ok && run.sets.length === 1 && run.sets[0].rare === 'X', run);
ok('线上榜单仍是四榜', await p.evaluate(() => JSON.stringify(LB_METRICS.map(x => x.k))) === '["cards","total","lv","draws"]');
ok('无 JS 错误', errs.length === 0, errs);
console.log(`\n=== ${pass} pass / ${fail} fail ===`);
await b.close(); process.exit(fail ? 1 : 0);
