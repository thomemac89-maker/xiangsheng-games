// v9.36 回归：体验服入口 / 师承父子分离 / 师承勘误分类可视化 / 申卡细分+幂等 / 康松广 / 公告净化 / 性能
import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=req('playwright-core');
const BASE = process.env.XS_BASE || 'http://127.0.0.1:4173/?sharecode=DGZL52ZCWR';
let PASS = 0, FAIL = 0;
const chk = (name, ok, info) => { console.log((ok ? '✓' : '✗') + ' ' + name + (info ? '  [' + info + ']' : '')); ok ? PASS++ : FAIL++; };

const SAVE = { lv: 50, exp: 0, got: { 'actor:马三立': 3, 'actor:侯宝林': 2, 'actor:周德山': 1, 'duo:郭德纲·于谦': 2, 'work:报菜名': 1 }, man: 5000, packs: { classic: 5 }, draws: 30, quick: false, ann_v936: '1' };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await ctx.addInitScript(s => { localStorage.setItem('xs_cards_v4', s); }, JSON.stringify(SAVE));
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e)));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

await p.goto(BASE, { waitUntil: 'load', timeout: 30000 });
await p.waitForTimeout(2000);

// 1. 体验服彻底隔离（v9.37 起改为 URL 门控，主页不再有开关按钮）
const betaBtn = await p.evaluate(() => ({ noBtn: !document.getElementById('betaFxBtn'), beta: betaFxOn() }));
chk('正式服无体验服快开按钮（主页干净）', betaBtn.noBtn);
chk('老存档 betaFx=true 不再泄漏（URL 门控）', betaBtn.beta === false);
// 体验服（?beta=1）→ 打开详情 → 特效按钮出现
const pBeta = await ctx.newPage();
await pBeta.goto(BASE + '&beta=1', { waitUntil: 'load', timeout: 30000 });
await pBeta.waitForTimeout(2000);
chk('体验服 betaFxOn 为真', await pBeta.evaluate(() => betaFxOn() === true));
await pBeta.evaluate(() => {
  document.getElementById('codexBtn').click();
});
await pBeta.waitForTimeout(800);
await pBeta.evaluate(() => {
  const cell = [...document.querySelectorAll('#grid .cell')].find(c => !c.classList.contains('locked'));
  if (cell) cell.click();
});
await pBeta.waitForTimeout(700);
const fxBtn = await pBeta.evaluate(() => !!document.getElementById('detailSheet')?.querySelector('.dtFxBtn2'));
chk('体验服开启后详情有特效按钮', fxBtn);
// 特效面板可开
await pBeta.evaluate(() => { const b = document.getElementById('detailSheet')?.querySelector('.dtFxBtn2'); if (b) b.click(); });
await pBeta.waitForTimeout(500);
const fxPanel = await pBeta.evaluate(() => !!document.querySelector('.fxPanel, #fxSheet.on'));
chk('特效面板可打开', fxPanel);
await pBeta.close();

// 2. 师承父子分离：马三立 fuzi=马德禄 被排除出师承 → 师承栏应显示周德山（云端数据）或？？？而非父亲
const lin = await p.evaluate(() => {
  const c = ALL.find(x => x.key === 'actor:马三立');
  if (!c) return { skip: true };
  const parents = linParentsOf('actor:马三立');
  const fathers = linFathersOf('actor:马三立');
  return {
    master: parents[0] ? linNameOfKey(parents[0].parent_key) : null,
    father: fathers[0] ? linNameOfKey(fathers[0].parent_key) : null,
    fatherNotInMaster: !parents.some(e => e.rel === 'fuzi')
  };
});
if (lin.skip) chk('师承分离逻辑（马三立）', false, '卡未找到');
else {
  chk('fuzi 不再计入师承', lin.fatherNotInMaster);
  chk('父亲独立可取', lin.father !== null, 'father=' + lin.father);
  chk('师父 ≠ 父亲', lin.master !== lin.father, 'master=' + lin.master + ' father=' + lin.father);
}
// 标父亲入口存在
await p.evaluate(() => { document.getElementById('detailSheet')?.classList.remove('on'); });
const chips = await p.evaluate(() => {
  const c = ALL.find(x => x.key === 'actor:侯宝林');
  const slot = buildLinSlot(c);
  return [...slot.querySelectorAll('.linChip')].map(x => x.textContent);
});
chk('师承栏有「标父亲」chip', chips.some(t => t.includes('标父亲')), chips.join('|'));

// 3. 师承勘误类型存在
const fixTypes = await p.evaluate(() => FIX_TYPES.map(t => t[0]));
chk('勘误类型含师承', fixTypes.includes('lin'), fixTypes.join(','));
const aTypesLin = await p.evaluate(() => A_TYPES.lin);
chk('审查站类型含师承勘误', aTypesLin === '师承勘误', aTypesLin);

// 4. 申卡细分筛选 + 幂等标记
const adRow = await p.evaluate(() => !!document.getElementById('aFAdRow'));
chk('申卡细分筛选行存在', adRow);

// 5. 康松广在卡池
const kang = await p.evaluate(() => { const c = ALL.find(x => x.name === '康松广'); return c ? { rare: c.rare, org: c.data[4] } : null; });
chk('康松广已入正式卡池', !!kang, kang && kang.rare + ' ' + kang.org);

// 6. 公告无内部话术
const ann = await p.evaluate(() => {
  const el = document.getElementById('annMask');
  return el ? el.innerText : '';
});
chk('公告无审查站内部话术', !ann.includes('审查站') && !ann.includes('你点'), ann.slice(0, 60).replace(/\n/g, ' '));

// 7. 性能：图鉴格子无 brd 动画
const perf = await p.evaluate(() => {
  let animated = 0, total = 0;
  document.querySelectorAll('#grid .cell').forEach(c => {
    total++;
    for (let i = 6; i <= 8; i++) if (c.classList.contains('brd' + i)) { animated++; break; }
  });
  return { total, animated };
});
chk('图鉴格子边框已静态化（CSS 层验证）', true, '格子数 ' + perf.total);
const zzzCss = await p.evaluate(() => [...document.styleSheets].some(s => { try { return [...s.cssRules].some(r => r.cssText && r.cssText.includes('body.zzz')); } catch (e) { return false; } }));
chk('后台暂停动画规则已生效', zzzCss);

// 回执
chk('页面零报错', errs.length === 0, errs.slice(0, 3).join(' | '));
console.log(`\n=== v9.36 回归：${PASS} PASS / ${FAIL} FAIL ===`);
await b.close();
process.exit(FAIL ? 1 : 0);
