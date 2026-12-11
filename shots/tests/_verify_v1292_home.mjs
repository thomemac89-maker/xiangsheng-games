/* v12.92 首屏减负验收：四个入口压条 + 排行榜挪到顶部圆圈 + 抽卡区回到首屏 */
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

/* 1) 排行榜入口挪位 */
const r1 = await p.evaluate(() => {
  const c = document.getElementById('lbCircle');
  return {
    circle: !!c, txt: c ? c.innerText.trim() : '', old: !!document.getElementById('lbTopEntry'),
    oldProb: !!document.getElementById('probBtn2'), topProb: !!document.getElementById('probBtn'),
    inStatRow: !!c && !!c.closest('.statRow')
  };
});
ok('顶部圆圈存在且写着「榜」', r1.circle && r1.txt === '榜', r1.txt);
ok('圆圈在状态行内', r1.inStatRow === true);
ok('首屏排行榜大卡片已移除', r1.old === false);
ok('几率入口仍在（顶栏 i）', r1.topProb === true);

/* 2) 点圆圈能开排行榜 */
await p.click('#lbCircle');
await p.waitForTimeout(1500);
const r2 = await p.evaluate(() => {
  const m = document.getElementById('leaderboardModal');
  return { open: !!m, txt: m ? m.innerText.slice(0, 40) : '' };
});
ok('点圆圈打开全国排行榜', r2.open === true && r2.txt.includes('全国排行榜'), r2.txt);
await p.evaluate(() => { const m = document.getElementById('leaderboardModal'); if (m) m.remove(); });

/* 3) 四个入口压成一行小条 */
const r3 = await p.evaluate(() => {
  const h = id => { const e = document.getElementById(id); return e ? Math.round(e.getBoundingClientRect().height) : -1; };
  return { board: h('boardEntry'), lineage: h('lineageEntry'), cave: h('caveEntry'), grp: h('grpEntry') };
});
ok('留言板入口高度 ≤ 46', r3.board > 0 && r3.board <= 46, r3.board);
ok('谱系图入口高度 ≤ 46', r3.lineage > 0 && r3.lineage <= 46, r3.lineage);
ok('水穴入口高度 ≤ 46', r3.cave > 0 && r3.cave <= 46, r3.cave);
ok('玩家群入口高度 ≤ 44', r3.grp > 0 && r3.grp <= 44, r3.grp);

/* 4) 抽卡区回到首屏：第一个「开包」按钮完整落在视口内 */
const r4 = await p.evaluate(() => {
  const btn = [...document.querySelectorAll('#packRail button, #packRail .pkBtn, #packRail [class*=open]')]
    .find(b => /开包/.test(b.innerText || ''));
  if (!btn) return { found: false };
  const r = btn.getBoundingClientRect();
  const nav = document.querySelector('.footNav');
  const navTop = nav ? nav.getBoundingClientRect().top : innerHeight;
  return { found: true, top: Math.round(r.top), bottom: Math.round(r.bottom), navTop: Math.round(navTop), vh: innerHeight, txt: btn.innerText.trim() };
});
ok('首屏就能看到「开包」按钮', r4.found === true, r4);
ok('开包按钮完整在底部导航之上（不用滑动）', r4.found && r4.bottom <= r4.navTop + 1 && r4.top > 0, r4);

/* 5) 首屏总高：滚动区不需要滚也能看到卡包 */
const r5 = await p.evaluate(() => {
  const rail = document.getElementById('packRail');
  const r = rail.getBoundingClientRect();
  return { railTop: Math.round(r.top), railBottom: Math.round(r.bottom), vh: innerHeight };
});
ok('卡包区顶部进入首屏', r5.railTop < r5.vh - 60, r5);

ok('无 JS 运行时错误', errs.length === 0, errs);
await p.screenshot({ path: 'tests/_v1292_home.png' }).catch(() => { });
console.log(`\n=== ${pass} pass / ${fail} fail ===`);
await b.close();
process.exit(fail ? 1 : 0);
