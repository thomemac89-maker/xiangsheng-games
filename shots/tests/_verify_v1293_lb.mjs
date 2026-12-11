/* v12.93 排行榜换指标验收：只剩集卡数 / 稀有种数两个榜，且稀有种数取的是真数据 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:4234';
let pass = 0, fail = 0;
const ok = (n, c, extra) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' · ' + n + (c ? '' : '  → ' + JSON.stringify(extra))); };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { try { localStorage.setItem('ann_v12871', '1'); localStorage.setItem('xs_disc_ok', '1') } catch (e) { } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e.message).slice(0, 200)));
await p.goto(BASE + '/?sharecode=DGZL52ZCWR', { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(6000);
await p.evaluate(() => { const m = document.getElementById('mask'); if (m) { m.style.display = 'none'; m.style.pointerEvents = 'none'; } });

/* 1) 指标只剩两个 */
const r1 = await p.evaluate(() => ({
  metrics: (typeof LB_METRICS !== 'undefined') ? LB_METRICS.map(x => x.k) : null,
  names: (typeof LB_METRICS !== 'undefined') ? LB_METRICS.map(x => x.n) : null
}));
ok('榜单指标只剩 cards + rare', JSON.stringify(r1.metrics) === '["cards","rare"]', r1.metrics);
ok('名称是「集卡数」「稀有种数」', r1.names && r1.names[0] === '集卡数' && r1.names[1] === '稀有种数', r1.names);
ok('抽卡数/总卡数/等级三个榜已撤', !r1.metrics.includes('draws') && !r1.metrics.includes('total') && !r1.metrics.includes('lv'));

/* 2) 打开榜单：tab 数量与首个榜数据 */
await p.click('#lbCircle');
await p.waitForTimeout(3500);
const r2 = await p.evaluate(() => {
  const tabs = [...document.querySelectorAll('#lbTabs [data-m]')].map(b => b.innerText.trim());
  const txt = (document.getElementById('leaderboardContent') || {}).innerText || '';
  return { tabs, txt: txt.slice(0, 220) };
});
ok('榜单 tab 只有 2 个', r2.tabs.length === 2, r2.tabs);
ok('tab 文案正确', r2.tabs[0] === '集卡数' && r2.tabs[1] === '稀有种数', r2.tabs);
ok('集卡数榜出数据（有「张」与排名）', /共 \d+ 人上榜/.test(r2.txt) && r2.txt.includes('张'), r2.txt.slice(0, 80));

/* 3) 切到稀有种数：数值应为 70 以内，且带「种」 */
await p.evaluate(() => { const b = [...document.querySelectorAll('#lbTabs [data-m]')].find(x => x.dataset.m === 'rare'); if (b) b.click(); });
await p.waitForTimeout(3000);
const r3 = await p.evaluate(() => {
  const txt = (document.getElementById('leaderboardContent') || {}).innerText || '';
  const vals = [...txt.matchAll(/(\d+)\s*种/g)].map(m => +m[1]);
  return { txt: txt.slice(0, 260), vals: vals.slice(0, 8), hasHint: txt.includes('UR 及以上') };
});
ok('稀有种数榜有数据', r3.vals.length > 0, r3.txt.slice(0, 60));
ok('稀有种数值都在 1~70 之间（有天花板）', r3.vals.length > 0 && r3.vals.every(v => v >= 1 && v <= 70), r3.vals);
ok('榜单带口径说明', r3.hasHint === true, r3.txt.slice(0, 80));

ok('无 JS 运行时错误', errs.length === 0, errs);
await p.screenshot({ path: 'tests/_v1293_lb.png' }).catch(() => { });
console.log(`\n=== ${pass} pass / ${fail} fail ===`);
await b.close();
process.exit(fail ? 1 : 0);
