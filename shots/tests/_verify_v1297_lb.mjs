/* v12.97 验收：榜1 集卡数 / 榜2 稀有种数（含六档构成）、图鉴分母一致、手记 12-12 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

let pass = 0, fail = 0;
const ok = (n, c, e) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' · ' + n + (c ? '' : '  → ' + JSON.stringify(e))); };
const base = process.argv[2] || 'http://127.0.0.1:4241/';

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('ann_v12871', '1'); localStorage.setItem('xs_disc_ok', '1');
    const s = JSON.parse(localStorage.getItem('xs_cards_v4') || '{}');
    s.cloud = null; /* 不发云端备份，只内存造数 */
    localStorage.setItem('xs_cards_v4', JSON.stringify(s));
  } catch (e) { }
});
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 180)));
p.on('dialog', d => d.accept());

await p.goto(base, { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(9000);
await p.evaluate(() => { const m = document.getElementById('mask'); if (m) { m.style.display = 'none'; m.style.pointerEvents = 'none' } });

/* 造 60 张已拥有（只进内存） */
const seed = await p.evaluate(() => {
  save.cloud = null;
  const keys = CODEX_ALL.filter(c => c.rare !== 'SH').slice(0, 60).map(c => c.key);
  save.got = {}; keys.forEach(k => { save.got[k] = 1 });
  return { got: Object.keys(save.got).length };
});
ok('测试存档就绪（60 张）', seed.got === 60, seed);

/* 1 两榜 */
const tabs = await p.evaluate(() => LB_METRICS.map(x => ({ k: x.k, n: x.n, u: x.u })));
ok('只有两个榜：集卡数 + 稀有种数', tabs.length === 2 && tabs[0].n === '集卡数' && tabs[1].n === '稀有种数', tabs);
ok('两榜单位都是「种」', tabs.every(t => t.u === '种'), tabs);
ok('默认停在集卡数', await p.evaluate(() => LB_METRIC) === 'cards');

/* 2 分母一致 */
const denom = await p.evaluate(() => ({ pool: lbPoolN(), rare: lbRareN(), all: ALL.length, codex: CODEX_ALL.length }));
ok('卡池分母 = 服务端 1946', denom.pool === 1946, denom);
ok('稀有上限 = 68（六档扣掉神卡 2 张）', denom.rare === 68, denom);

/* 3 图鉴计数分母与榜单同口径 */
const codex = await p.evaluate(() => {
  try { refreshPool(false) } catch (e) { }
  buildFilters(); buildGrid();
  document.getElementById('codexSheet').classList.add('on');
  return document.getElementById('codexCount').textContent.trim();
});
const codexN = Number(String(codex).split('/')[1]);
ok('图鉴计数分母 = 卡池 1946（与榜单一致）', codexN === 1946, codex);
ok('图鉴分子只算常规卡', Number(String(codex).split('/')[0]) === 60, codex);

/* 4 榜1 数据 */
await p.evaluate(() => { document.getElementById('codexSheet').classList.remove('on'); showLeaderboard() });
const waitRows = async () => { for (let i = 0; i < 30; i++) { if (await p.evaluate(() => document.querySelectorAll('#leaderboardContent .lbRow').length)) return true; await p.waitForTimeout(800) } return false };
await waitRows();
const cards = await p.evaluate(() => {
  const rows = [...document.querySelectorAll('#leaderboardContent .lbRow')];
  const head = document.getElementById('leaderboardContent').innerText || '';
  return { n: rows.length, first: rows[0] ? rows[0].innerText.replace(/\n/g, ' ') : '', hint: /卡池共 1946 种/.test(head), head: head.slice(0, 120) };
});
ok('集卡数榜有数据，榜头写明卡池共 1946 种', cards.n > 0 && cards.hint, cards);
ok('集卡数榜第一行数值 ≤ 1946', (() => { const m = cards.first.match(/([\d,]+)种/); return m && Number(m[1].replace(/,/g, '')) <= 1946 })(), cards.first);

/* 5 切到稀有种数 */
const rare = await p.evaluate(async () => {
  document.querySelector('#lbTabs [data-m="rare"]').click();
  for (let i = 0; i < 30; i++) { if (document.querySelectorAll('#leaderboardContent .lbRow').length) break; await new Promise(r => setTimeout(r, 800)) }
  const rows = [...document.querySelectorAll('#leaderboardContent .lbRow')];
  rows[0] && rows[0].click();
  await new Promise(r => setTimeout(r, 300));
  const det = rows[0] ? (rows[0].querySelector('.lbDet') || {}).innerText || '' : '';
  const head = (document.getElementById('leaderboardContent') || {}).innerText || '';
  const vals = rows.map(r => { const m = (r.innerText || '').match(/([\d,]+)种/); return m ? Number(m[1].replace(/,/g, '')) : null }).filter(x => x != null);
  return { n: rows.length, max: Math.max.apply(null, vals), det, hint: /共 68 种/.test(head), first: rows[0] ? rows[0].innerText.replace(/\n/g, ' ') : '' };
});
ok('稀有种数榜有数据', rare.n > 0, rare);
ok('稀有数值不超过上限 68', rare.max <= 68 && rare.max > 0, rare);
ok('稀有榜头写明共 68 种', rare.hint, rare.first);
ok('点开详情能看到六档构成（UR/X/H/SX/ZR）', /UR\s*\d+/.test(rare.det) && /X\s*\d+/.test(rare.det) && /H\s*\d+/.test(rare.det) && /SX\s*\d+/.test(rare.det) && /ZR\s*\d+/.test(rare.det), rare.det);
ok('详情里集卡分母也是 1946', /卡池 1946 种/.test(rare.det), rare.det);

/* 6 作者手记 */
const note = await p.evaluate(() => {
  closeLeaderboard();
  const cards = [...document.querySelectorAll('#anTrack .anCard')];
  return { n: cards.length, date: (document.getElementById('anDate') || {}).innerText || '', today: (cards[0] ? cards[0].innerText : '') };
});
ok('手记第一条是今天（12月12日）', /12月12日/.test(note.date) && /今天/.test(note.date), note.date);
ok('手记提到图鉴可按辈分 + 拥有/未拥有筛选', /辈分/.test(note.today) && /已拥有/.test(note.today) && /未拥有/.test(note.today), note.today);
ok('手记提到想要新模式去留言', /新模式/.test(note.today) && /留言/.test(note.today), note.today);
ok('手记求点赞推荐（抖音/小红书/B站）', /抖音/.test(note.today) && /小红书/.test(note.today) && /B站/.test(note.today) && /推荐/.test(note.today), note.today);
ok('手记最多 7 条', note.n <= 7, note.n);

ok('无 JS 错误', errs.length === 0, errs);

console.log(`\n=== ${pass} pass / ${fail} fail ===`);
await b.close();
process.exit(fail ? 1 : 0);
