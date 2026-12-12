/* v12.96 图鉴「全部 / 已拥有 / 未拥有」三态筛选验收 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

let pass = 0, fail = 0;
const ok = (n, c, e) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' · ' + n + (c ? '' : '  → ' + JSON.stringify(e))); };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => {
  try { localStorage.setItem('ann_v12871', '1'); localStorage.setItem('xs_disc_ok', '1') } catch (e) { }
});
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 180)));
p.on('dialog', d => d.accept());

/* 不带 sharecode：用本地空存档 + 内存里造 60 张已拥有，绝不上传线上任何号 */
await p.goto('http://127.0.0.1:4239/', { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(9000);
await p.evaluate(() => { const m = document.getElementById('mask'); if (m) { m.style.display = 'none'; m.style.pointerEvents = 'none' } });

/* 打开图鉴，并造一份「拥有前 60 张」的本地存档（只进内存，不触发云端备份） */
const seeded = await p.evaluate(() => {
  save.cloud = null;
  const keys = ALL.filter(c => c.rare !== 'ki').slice(0, 60).map(c => c.key);
  save.got = {};
  keys.forEach(k => { save.got[k] = 1 });
  try { refreshPool(false) } catch (e) { }
  buildFilters(); buildGrid();
  document.getElementById('codexSheet').classList.add('on');
  return { all: ALL.length, got: Object.keys(save.got).length, pool: (typeof POOL !== 'undefined' ? POOL.length : -1) };
});
ok('测试存档已就绪（60 张已拥有）', seeded.got === 60 && seeded.all > 60, seeded);
await p.waitForTimeout(1200);

/* 1 初始态 */
const init = await p.evaluate(() => ({
  txt: document.getElementById('ownChip').textContent.trim(),
  on: document.getElementById('ownChip').classList.contains('on'),
  cur: typeof curOwn !== 'undefined' ? curOwn : null,
  plan: _GRID_PLAN.filter(x => x.t === 'cell').length
}));
ok('图鉴工具行有「全部」筛选 chip，默认未高亮', init.txt === '全部' && init.on === false && init.cur === 'all', init);
ok('全部态网格有卡', init.plan > 0, init.plan);

/* 2 切到「已拥有」 */
const own = await p.evaluate(() => {
  document.getElementById('ownChip').click();
  const cells = _GRID_PLAN.filter(x => x.t === 'cell').map(x => x.c);
  return {
    txt: document.getElementById('ownChip').textContent.trim(),
    on: document.getElementById('ownChip').classList.contains('on'),
    n: cells.length,
    allGot: cells.every(c => (save.got[c.key] || 0) > 0),
    sample: cells.slice(0, 3).map(c => c.name)
  };
});
ok('点一下切到「已拥有」并高亮', own.txt === '已拥有' && own.on === true, own);
ok('已拥有态下每一张都是自己有的', own.n > 0 && own.allGot, own);

/* 3 切到「未拥有」 */
const miss = await p.evaluate(() => {
  document.getElementById('ownChip').click();
  const cells = _GRID_PLAN.filter(x => x.t === 'cell').map(x => x.c);
  return {
    txt: document.getElementById('ownChip').textContent.trim(),
    on: document.getElementById('ownChip').classList.contains('on'),
    n: cells.length,
    allMiss: cells.every(c => (save.got[c.key] || 0) === 0)
  };
});
ok('再点一下切到「未拥有」并高亮', miss.txt === '未拥有' && miss.on === true, miss);
ok('未拥有态下每一张都是自己缺的', miss.n > 0 && miss.allMiss, miss);
ok('已拥有与未拥有两种筛选结果不重叠、合起来接近全量', own.n + miss.n >= init.plan - 40 && own.n > 0 && miss.n > 0,
  { own: own.n, miss: miss.n, all: init.plan });

/* 4 与类型筛选叠加 */
const withType = await p.evaluate(() => {
  const before = _GRID_PLAN.filter(x => x.t === 'cell').length;
  curFilter = 'actor'; buildGrid();
  const cells = _GRID_PLAN.filter(x => x.t === 'cell').map(x => x.c);
  const r = {
    before, n: cells.length,
    allActor: cells.every(c => c.type === 'actor'),
    allMiss: cells.every(c => (save.got[c.key] || 0) === 0),
    chip: document.getElementById('ownChip').textContent.trim()
  };
  curFilter = 'all'; buildGrid();
  return r;
});
ok('未拥有筛选能和类型筛选叠加', withType.allActor && withType.allMiss && withType.n > 0 && withType.n <= withType.before, withType);
ok('叠加时 chip 不会被重置回「全部」', withType.chip === '未拥有', withType.chip);

/* 5 与稀有度筛选叠加 */
const withRare = await p.evaluate(() => {
  curRareFilter = 'UR'; buildGrid();
  const cells = _GRID_PLAN.filter(x => x.t === 'cell').map(x => x.c);
  const r = { n: cells.length, allUR: cells.every(c => c.rare === 'UR'), allMiss: cells.every(c => (save.got[c.key] || 0) === 0) };
  curRareFilter = 'all'; buildGrid();
  return r;
});
ok('未拥有筛选能和稀有度筛选叠加', withRare.allUR && withRare.allMiss, withRare);

/* 6 与搜索叠加：未拥有态下搜到的必须全是未拥有（同名多版本也算命中） */
const withSearch = await p.evaluate(async () => {
  const some = ALL.find(c => (save.got[c.key] || 0) > 0 && c.name === '郭德纲') || ALL.find(c => (save.got[c.key] || 0) > 0 && c.name);
  const i = document.getElementById('codexSearch');
  i.value = some.name; i.dispatchEvent(new Event('input'));
  await new Promise(r => setTimeout(r, 400));
  const cells = _GRID_PLAN.filter(x => x.t === 'cell').map(x => x.c);
  const r = {
    name: some.name, n: cells.length,
    allMiss: cells.every(c => (save.got[c.key] || 0) === 0),
    hitAll: ALL.filter(c => c.name === some.name).length
  };
  return r;
});
ok('未拥有态下搜到的结果全是未拥有', withSearch.n > 0 && withSearch.allMiss, withSearch);

/* 7 空态文案：搜一个绝不存在的名字，未拥有 / 已拥有 两种态提示不同且都写明当前筛选 */
const emptyMsg = await p.evaluate(async () => {
  const i = document.getElementById('codexSearch');
  const read = async () => { await new Promise(r => setTimeout(r, 400)); return (document.getElementById('grid').innerText || '').slice(0, 80) };
  curOwn = 'miss'; renderOwnChip();
  i.value = 'zzzzzzzqq'; i.dispatchEvent(new Event('input'));
  const tMiss = await read();
  curOwn = 'own'; renderOwnChip();
  i.value = 'zzzzzzzqq2'; i.dispatchEvent(new Event('input'));
  const tOwn = await read();
  i.value = ''; i.dispatchEvent(new Event('input'));
  curOwn = 'all'; renderOwnChip();
  await read();
  return { tMiss, tOwn };
});
ok('未拥有态空提示写明「只看未拥有」', /只看未拥有/.test(emptyMsg.tMiss), emptyMsg.tMiss);
ok('已拥有态空提示写明「只看已拥有」，两者不串', /只看已拥有/.test(emptyMsg.tOwn) && !/只看未拥有/.test(emptyMsg.tOwn), emptyMsg.tOwn);

/* 8 点第三次回到「全部」 */
const back = await p.evaluate(() => {
  curOwn = 'miss'; renderOwnChip();
  document.getElementById('ownChip').click();
  return { txt: document.getElementById('ownChip').textContent.trim(), on: document.getElementById('ownChip').classList.contains('on'), cur: curOwn };
});
ok('第三次点回到「全部」并取消高亮', back.txt === '全部' && back.on === false && back.cur === 'all', back);

/* 9 布局不挤：工具行不换行、搜索框仍有可用宽度、右侧不超出工具行右边界 */
const layout = await p.evaluate(() => {
  const tools = document.querySelector('.codexTools');
  const box = tools.getBoundingClientRect();
  const si = document.getElementById('codexSearch').getBoundingClientRect();
  const oc = document.getElementById('ownChip').getBoundingClientRect();
  const sc = document.getElementById('sortChip').getBoundingClientRect();
  const bl = document.getElementById('blChip').getBoundingClientRect();
  return {
    left: Math.round(box.left), right: Math.round(box.right), toolsW: Math.round(box.width),
    searchW: Math.round(si.width),
    tops: [oc, sc, bl, si].map(r => Math.round(r.top)),
    blRight: Math.round(bl.right), sn: Math.round(sc.width), on: Math.round(oc.width), bl: Math.round(bl.width),
    wrap: getComputedStyle(tools).flexWrap
  };
});
ok('四项在同一行（顶部坐标一致）', new Set(layout.tops).size === 1, layout.tops);
ok('搜索框仍有足够宽度（≥155px）', layout.searchW >= 155, layout);
ok('右侧不超出工具行右边界', layout.blRight <= layout.right + 1, layout);

/* 10 三种状态下都没有 JS 报错 */
ok('无 JS 错误', errs.length === 0, errs);

/* 截图存档 */
await p.evaluate(() => { curOwn = 'miss'; renderOwnChip(); buildGrid(); });
await p.waitForTimeout(600);
await p.screenshot({ path: 'shots/tests/_v1296_miss.png' }).catch(() => { });

console.log(`\n=== ${pass} pass / ${fail} fail ===`);
await b.close();
process.exit(fail ? 1 : 0);
