import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const url = 'file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
// 模拟 v9.4 老存档：下标 key + 一些其它字段
await ctx.addInitScript(() => {
  if(!localStorage.getItem('_seeded')){localStorage.setItem('_seeded','1');localStorage.setItem('xs_cards_v4', JSON.stringify({
    lv: 7, exp: 3, man: 1234, draws: 23,
    packs: { classic: 8, tianjin: 2 },
    got: { 'actor-17': 3, 'actor-500': 2, 'duo-0': 1, 'master-21': 4, 'work-3': 7 }
  }))}
});
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
await page.goto(url);
await page.waitForTimeout(800);

const mig = await page.evaluate(() => ({
  keyver: save.__keyver,
  got: Object.fromEntries(Object.entries(save.got).filter(([k]) => !k.includes('金价'))),
  legacyActor500: LEGACY_NAMES.actor[500],
  hasOldIndexKey: Object.keys(save.got).some(k => /^actor-\d+$/.test(k)),
  authorKey: AUTHOR_CARD.key
}));
console.log('迁移后 keyver=', mig.keyver, '旧下标 key 残留=', mig.hasOldIndexKey);
console.log('actor-17 →', mig.got['actor:张杰尧'], '| actor-500 →', mig.got['actor:' + mig.legacyActor500]);
console.log('duo-0 →', mig.got['duo:侯宝林·郭启儒'], '| master-21 →', mig.got['master:赵佩茹·李伯祥'], '| work-3 保持=', mig.got['work-3']);
console.log('作者卡 key=', mig.authorKey);

const data = await page.evaluate(() => {
  const g = n => { const a = ACTORS.find(x => x[0] === n); return a ? a.slice(0, 5).join('/') : 'MISSING' };
  return { 张杰: g('张杰'), 张尧: g('张尧'), 钱程: g('钱程'), 隋意: g('隋意'), 洛一桐: g('洛一桐'), 周一凡: g('周一凡'), count: ACTORS.length };
});
console.log('数据:', JSON.stringify(data));

// 抽卡写入新 key + 刷新后仍在
const draw = await page.evaluate(() => {
  const c = drawCard({ pool: 'mixed', tier: 1 });
  const key = c.key;
  save.got[key] = (save.got[key] || 0) + 1;
  persistNow();
  return key;
});
await page.reload();
await page.waitForTimeout(500);
const persisted = await page.evaluate(k => (save.got[k] || 0) > 0, draw);
console.log('抽卡 key=', draw, '刷新后保留=', persisted);

// 性能：10 连开批量渲染次数（原来每张卡都会 renderPacks + persist）
const perf = await page.evaluate(() => {
  let renders = 0;
  const orig = window.renderPacks;
  window.renderPacks = function () { renders++; return orig.apply(this, arguments) };
  curPack = PACKS.find(p => p.id === 'classic'); curCount = 1;
  const t0 = performance.now();
  doReveal();
  const ms = performance.now() - t0;
  window.renderPacks = orig;
  $('lvDialog').classList.remove('on'); $('opResult').classList.remove('on');
  return { renders, ms: Math.round(ms) };
});
console.log('十连开 renderPacks 调用次数=', perf.renders, '耗时=', perf.ms, 'ms');

// 特殊包连点：5 次点击 = 扣 5 包入 5 卡
const tap = await page.evaluate(() => {
  save.packs.tianjin = 5; renderPacks();
  startOpen('tianjin', 1);
  const before = Object.values(save.got).reduce((a, b) => a + b, 0);
  for (let i = 0; i < 5; i++) tapOpen();
  const after = Object.values(save.got).reduce((a, b) => a + b, 0);
  $('lvDialog').classList.remove('on');
  return { packLeft: save.packs.tianjin, gained: after - before, staged: staged.length };
});
console.log('连点5次: 剩余包=', tap.packLeft, '入账卡=', tap.gained, '格位=', tap.staged);
console.log('JS错误:', errs.length ? errs.join('\n') : '无');
await browser.close();
