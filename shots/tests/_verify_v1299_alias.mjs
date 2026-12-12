/* v12.99 卡 key 别名迁移验证
   场景复现：作者在审查站把「侍平羽(region)」「魏昊辰(work)」改成演员类型，
   实际动作是 add actor 卡 + del 旧卡；玩家存档里仍是旧 key → 图鉴显示未拥有。
   这里在内存里造一份带旧 key 的存档，验证加载后持有量并到新 key、图鉴显示已拥有。
   全程不带 sharecode，不碰云端任何玩家存档。 */
import { createRequire } from 'node:module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const URL = 'http://127.0.0.1:4239/index.html';
let pass = 0, fail = 0;
const ok = (n, c, extra) => { c ? (pass++, console.log('  ✓ ' + n)) : (fail++, console.log('  ✗ ' + n + (extra !== undefined ? '  → ' + JSON.stringify(extra) : ''))); };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 160)));

// 先打开一次拿到干净的 localStorage 基线键
await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
await p.waitForTimeout(1500);

// 造存档：旧 key 各若干张，新 key 为 0
await p.evaluate(() => {
  const SKEY = 'xs_cards_v4';
  const s = JSON.parse(localStorage.getItem(SKEY) || '{}');
  s.got = s.got || {};
  s.got['region-new-2392'] = 3;
  s.got['work-new-2367'] = 2;
  delete s.got['actor:侍平羽'];
  delete s.got['actor:魏昊辰'];
  s.cloud = null;
  s._ovrn = [];
  localStorage.setItem(SKEY, JSON.stringify(s));
  localStorage.removeItem('xs_cards_v4'); // 触发重新读，避免 _guardMerge 干扰前先清掉
  localStorage.setItem(SKEY, JSON.stringify(s));
});

// 重载，等卡池加载完
await p.reload({ waitUntil: 'domcontentloaded' });
await p.waitForTimeout(9000);

const r = await p.evaluate(() => ({
  oldRegion: save.got['region-new-2392'] || 0,
  oldWork: save.got['work-new-2367'] || 0,
  newShp: save.got['actor:侍平羽'] || 0,
  newWhc: save.got['actor:魏昊辰'] || 0,
  alias: typeof CARD_ALIAS !== 'undefined' ? CARD_ALIAS : null,
  diskOld: (() => { try { return (JSON.parse(localStorage.getItem('xs_cards_v4')).got['region-new-2392'] || 0) } catch (e) { return -1 } })(),
  hasShp: !!ALL.find(c => c.key === 'actor:侍平羽'),
  hasWhc: !!ALL.find(c => c.key === 'actor:魏昊辰'),
  nameOld: typeof tradeCardName === 'function' ? tradeCardName('region-new-2392') : null,
  ver: typeof XS_VER !== 'undefined' ? XS_VER : '?'
}));
console.log('  state:', JSON.stringify(r));
console.log('--- 别名迁移 ---');
/* 版本号会持续往后推，这里只校验是 20261212 这一轮之后，不再钉死具体字母 */
ok('版本号已推进到 20261212e 之后', /^2026121[2-9][a-z]$/.test(r.ver), r.ver);
ok('旧 key 持有量已清空 region', r.oldRegion === 0, r.oldRegion);
ok('旧 key 持有量已清空 work', r.oldWork === 0, r.oldWork);
ok('旧 key → 新 key 迁移数量正确 (3)', r.newShp === 3, r.newShp);
ok('旧 key → 新 key 迁移数量正确 (2)', r.newWhc === 2, r.newWhc);
ok('别名表已建立 region-new-2392', r.alias && r.alias['region-new-2392'] === 'actor:侍平羽', r.alias && r.alias['region-new-2392']);
ok('别名表已建立 work-new-2367', r.alias && r.alias['work-new-2367'] === 'actor:魏昊辰', r.alias && r.alias['work-new-2367']);
ok('磁盘旧 key 未被 _guardMerge 补回', r.diskOld === 0, r.diskOld);
ok('新 key 卡在卡池里（侍平羽）', r.hasShp);
ok('新 key 卡在卡池里（魏昊辰）', r.hasWhc);
ok('交易记录旧 key 能显示中文名', r.nameOld === '侍平羽', r.nameOld);

console.log('--- 图鉴显示 ---');
await p.evaluate(() => document.getElementById('codexBtn').click());
await p.waitForTimeout(1800);
// 切到「已拥有」，把范围收窄到手里真有的卡，避免分批渲染只渲染前 100 多格
await p.evaluate(() => {
  const chip = document.getElementById('ownChip');
  if (chip && (chip.textContent || '').indexOf('已拥有') < 0) chip.click();
});
await p.waitForTimeout(1600);
const g = await p.evaluate(() => {
  const cells = [...document.querySelectorAll('#grid .cell')];
  const find = n => cells.find(c => (c.textContent || '').indexOf(n) >= 0);
  const info = n => {
    const el = find(n);
    if (!el) return { found: false };
    const txt = el.textContent || '';
    return { found: true, cls: el.className, own: txt.indexOf('未拥有') < 0, txt: txt.slice(0, 40) };
  };
  return {
    n: cells.length,
    ownChip: (document.getElementById('ownChip') || {}).textContent,
    ivan: info('侍平羽'),
    wei: info('魏昊辰')
  };
});
console.log('  codex:', JSON.stringify(g));
ok('图鉴能渲染', g.n > 0, g.n);
ok('图鉴里有侍平羽这张卡', g.ivan.found, g.ivan);
ok('图鉴里有魏昊辰这张卡', g.wei.found, g.wei);
ok('侍平羽显示为已拥有', g.ivan.found && g.ivan.own === true, g.ivan);
ok('魏昊辰显示为已拥有', g.wei.found && g.wei.own === true, g.wei);

console.log('--- 二次进入不重复累加 ---');
await p.reload({ waitUntil: 'domcontentloaded' });
await p.waitForTimeout(9000);
const r2 = await p.evaluate(() => ({ s: save.got['actor:侍平羽'] || 0, w: save.got['actor:魏昊辰'] || 0 }));
ok('重载后不重复累加 侍平羽=3', r2.s === 3, r2.s);
ok('重载后不重复累加 魏昊辰=2', r2.w === 2, r2.w);

console.log('--- JS 错误 ---');
ok('无 JS 报错', errs.length === 0, errs);

await p.evaluate(() => { try { localStorage.removeItem('xs_cards_v4') } catch (e) {} });
await b.close();
console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
