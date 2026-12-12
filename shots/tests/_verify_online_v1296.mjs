/* v12.96 线上验收：图鉴「全部 / 已拥有 / 未拥有」三态筛选（只读，不造数不写云端） */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

let pass = 0, fail = 0;
const ok = (n, c, e) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' · ' + n + (c ? '' : '  → ' + JSON.stringify(e))); };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { try { localStorage.setItem('ann_v12871', '1'); localStorage.setItem('xs_disc_ok', '1') } catch (e) { } });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 180)));
p.on('dialog', d => d.accept());

await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR&_t=' + Date.now(), { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(9000);
await p.evaluate(() => { const m = document.getElementById('mask'); if (m) { m.style.display = 'none'; m.style.pointerEvents = 'none' } });

const ready = await p.evaluate(() => !!(document.getElementById('ownChip') && typeof curOwn !== 'undefined' && typeof OWN_MODES !== 'undefined'));
ok('线上图鉴工具行已有拥有状态 chip', ready);
if (!ready) { console.log(`\n=== ${pass} pass / ${fail} fail ===`); await b.close(); process.exit(1) }

await p.evaluate(() => { try { refreshPool(false) } catch (e) { } buildFilters(); buildGrid(); document.getElementById('codexSheet').classList.add('on') });
await p.waitForTimeout(1500);

const init = await p.evaluate(() => ({ txt: document.getElementById('ownChip').textContent.trim(), on: document.getElementById('ownChip').classList.contains('on'), plan: _GRID_PLAN.filter(x => x.t === 'cell').length }));
ok('线上默认「全部」且不高亮', init.txt === '全部' && init.on === false && init.plan > 0, init);

const own = await p.evaluate(() => {
  document.getElementById('ownChip').click();
  const cells = _GRID_PLAN.filter(x => x.t === 'cell').map(x => x.c);
  return { txt: document.getElementById('ownChip').textContent.trim(), n: cells.length, allGot: cells.every(c => (save.got[c.key] || 0) > 0), gotTotal: Object.keys(save.got || {}).length };
});
ok('线上切「已拥有」，结果全部是自己有的', own.txt === '已拥有' && own.allGot && own.n === own.gotTotal, own);

const miss = await p.evaluate(() => {
  document.getElementById('ownChip').click();
  const cells = _GRID_PLAN.filter(x => x.t === 'cell').map(x => x.c);
  return { txt: document.getElementById('ownChip').textContent.trim(), n: cells.length, allMiss: cells.every(c => (save.got[c.key] || 0) === 0) };
});
ok('线上切「未拥有」，结果全部是自己缺的', miss.txt === '未拥有' && miss.allMiss && miss.n > 0, miss);

const back = await p.evaluate(() => { document.getElementById('ownChip').click(); return { txt: document.getElementById('ownChip').textContent.trim(), on: document.getElementById('ownChip').classList.contains('on') } });
ok('线上再点一次回到「全部」', back.txt === '全部' && back.on === false, back);

ok('线上无 JS 错误', errs.length === 0, errs);

console.log(`\n=== ${pass} pass / ${fail} fail ===`);
await b.close(); process.exit(fail ? 1 : 0);
