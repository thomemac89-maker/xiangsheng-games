/* v12.73 审查站批量评级：全类型卡（演员/搭档/师徒/作品/春晚/事件/地区/秘境） */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const URL = process.argv[2] || 'http://127.0.0.1:4221/index.html#admin';
let fail = 0;
const ok = (n, c, i) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  [' + JSON.stringify(i) + ']' : '')); if (!c) fail++; };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => {
  try { localStorage.setItem('ann_v12490', '1'); } catch (e) {}
  window.__rpc = [];
  const hide = () => { const a = document.getElementById('annMask'); if (a) a.style.display = 'none'; };
  const t = setInterval(hide, 200); setTimeout(() => clearInterval(t), 15000);
});
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 240)));
await p.goto(URL, { waitUntil: 'load', timeout: 120000 });
await p.waitForTimeout(9000);

/* 放开审查站（未登录时 aMain 带 ahidden），并桩掉云端写入 */
await p.evaluate(() => {
  const m = document.getElementById('aMain'); if (m) { m.classList.remove('ahidden'); m.style.display = 'block'; }
  document.querySelectorAll('#adminRoot > div').forEach(d => { if (/登录/.test(d.textContent || '')) d.style.display = 'none'; });
  try {
    const __rpc = cloud.database.rpc.bind(cloud.database);
    cloud.database.rpc = async (fn, args) => { window.__rpc.push([fn, args]); return { data: null, error: null }; };
    window.confirm = () => true;
  } catch (e) { window.__stubErr = String(e); }
});
await p.click('.aTab[data-p="grade"]');
await p.waitForTimeout(900);

const info = await p.evaluate(() => {
  const pool = grPool();
  const byType = {};
  pool.forEach(c => { byType[c.type] = (byType[c.type] || 0) + 1; });
  const tyChips = [...document.querySelectorAll('#grTyChips .grChip')].map(x => x.textContent);
  const t0 = performance.now(); grRender(); const ms = +(performance.now() - t0).toFixed(1);
  const items = [...document.querySelectorAll('#grList .grItem')];
  return {
    total: ALL.length, poolN: pool.length, byType, tyChips, ms,
    items: items.length,
    tagN: items.filter(e => e.querySelector('.ty2')).length,
    actorNoTag: items.filter(e => !e.querySelector('.ty2')).every(e => true),
    stubErr: window.__stubErr || null,
    typesInAll: [...new Set(ALL.map(c => c.type))]
  };
});
ok('卡池里有全部八种卡类型', ['actor', 'duo', 'master', 'work', 'spring', 'history', 'region', 'sx'].every(t => (info.byType[t] || 0) > 0), info.byType);
ok('评级池不再只含演员卡（总数 > 演员数）', info.poolN > (info.byType.actor || 0), { pool: info.poolN, actor: info.byType.actor });
ok('类型筛选有 8 类 + 全部类型', info.tyChips.length === 9, info.tyChips);
ok('特殊档不再被当成「其他类型」漏掉（sx 也在池内）', (info.byType.sx || 0) > 0, info.byType.sx);
ok('非演员卡带类型小标，演员卡不带', info.tagN > 0 && info.tagN === info.poolN - info.byType.actor, { tag: info.tagN, pool: info.poolN, actor: info.byType.actor });
ok('全类型一次渲染耗时可接受（<600ms）', info.ms < 600, info.ms);

/* 类型筛选：点「事件」只剩事件卡 */
const ev = await p.evaluate(() => {
  const chip = [...document.querySelectorAll('#grTyChips .grChip')].find(x => x.textContent === '事件');
  chip.click();
  const items = [...document.querySelectorAll('#grList .grItem')];
  const tags = [...new Set(items.map(e => { const t = e.querySelector('.ty2'); return t ? t.textContent : '(无)'; }))];
  const pool = grPool();
  return { n: items.length, tags, poolN: pool.length, allHistory: pool.every(c => c.type === 'history') };
});
ok('点「事件」后池里只剩事件卡', ev.allHistory === true && ev.poolN > 0, { pool: ev.poolN });
ok('事件列表每格都有「事件」小标', ev.n > 0 && ev.tags.length === 1 && ev.tags[0] === '事件', ev.tags);

/* 批量降级一条事件卡：验 rpc 的 p_kind/p_okey/p_row */
const pub = await p.evaluate(async () => {
  GR_SEL.clear();
  const pool = grPool().filter(c => c.rare === 'SSR');
  if (!pool.length) return { skip: true };
  const target = pool[0];
  const it = [...document.querySelectorAll('#grList .grItem')].find(e => e.title.includes(target.key));
  it.click();
  const selN = GR_SEL.size;
  grApply('down');
  await new Promise(r => setTimeout(r, 600));
  const call = (window.__rpc || []).find(x => x[0] === 'xs_ov_set' && x[1] && /批量评级/.test(x[1].p_note || ''));
  return { skip: false, selN, key: target.key, rare: target.rare, call: call ? call[1] : null, n: window.__rpc.length };
});
ok('能选中事件卡（不是灰掉不可选）', pub.skip ? false : pub.selN === 1, pub);
ok('同步时 p_kind=事件卡类型、p_okey=卡 key', pub.skip ? false : (pub.call && pub.call.p_kind === 'history' && pub.call.p_okey === pub.key), pub.call);
ok('同步档位正确（SSR → SR）', pub.skip ? false : (pub.call && pub.call.p_row && pub.call.p_row.rare === 'SR'), pub.call && pub.call.p_row);

/* 特殊档仍不可选 */
const sp = await p.evaluate(() => {
  const chip = [...document.querySelectorAll('#grTyChips .grChip')].find(x => x.textContent === '全部类型'); chip.click();
  const noEls = [...document.querySelectorAll('#grList .grItem.no')];
  if (!noEls.length) return { n: 0 };
  const before = GR_SEL.size; noEls[0].click();
  return { n: noEls.length, added: GR_SEL.size - before };
});
ok('特殊档（H/X/ZR/SX/SH）仍置灰且点不进去', sp.n > 0 && sp.added === 0, sp);

/* 数据完整性：只带 {rare} 的 override 落到非演员卡上，其他字段不能被抹掉 */
const keep = await p.evaluate(() => {
  const out = {};
  ['duo', 'master', 'work', 'spring', 'history', 'region'].forEach(t => {
    const c = ALL.find(x => x.type === t);
    if (!c) { out[t] = 'no-card'; return; }
    const before = JSON.stringify(ovFieldsOf(c));
    const n = ovApplyRow(c, { rare: 'UR' }, false);
    const after = ovFieldsOf(n);
    const lost = Object.keys(before ? JSON.parse(before) : {}).filter(k => k !== 'rare' && String(after[k] || '') !== String(JSON.parse(before)[k] || ''));
    out[t] = { rare: n.rare, name: n.name, lost };
  });
  return out;
});
ok('非演员卡只改档位时，名字与内容不丢', Object.values(keep).every(v => v !== 'no-card' && v.rare === 'UR' && v.lost.length === 0), keep);

ok('无脚本报错', errs.length === 0, errs.slice(0, 2));

await b.close();
console.log('\n失败 ' + fail);
process.exit(fail ? 1 : 0);
