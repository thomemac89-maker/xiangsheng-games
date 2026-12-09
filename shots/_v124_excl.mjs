import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
p.on('dialog', async d => { try { await d.accept(); } catch (_) {} });

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log('  ✅ ' + name); } else { fail++; console.log('  ❌ ' + name); } };

// 预置一份带旧 sx 包库存的存档，验证加载后被剔除
await p.addInitScript(() => {
  localStorage.setItem('xs_cards_v4', JSON.stringify({
    lv: 3, exp: 0, got: { 'actor:马三立': 1 }, man: 5000, chu: 50,
    packs: { classic: 3, sx1: 7, sx2: 2, sx5: 1 }, draws: 12
  }));
});

await p.goto('http://127.0.0.1:4190/index.html?sharecode=DGZL52ZCWR&v=124', { waitUntil: 'load', timeout: 30000 });
await p.waitForTimeout(2200);
await p.evaluate(() => {
  const m = document.getElementById('annMask'); if (m && m.style.display !== 'none') document.getElementById('annOk').click();
  const d = document.getElementById('mask'); if (d && !d.classList.contains('hidden')) document.getElementById('okBtn').click();
});

console.log('\n== 存档旧 sx 包剔除 ==');
const packState = await p.evaluate(() => ({ packs: JSON.parse(JSON.stringify(save.packs)), man: save.man, chu: save.chu }));
ok('sx 包库存已剔除', !Object.keys(packState.packs).some(k => /^sx\d+$/.test(k)));
ok('经典包保留', (packState.packs.classic || 0) === 3);
ok('蔓/杵未受影响', packState.man === 5000 && packState.chu === 50);

console.log('\n== 普通渠道不再出群口包 ==');
const shop = await p.evaluate(() => { const ids = PACKS.filter(x => !x.cave && x.id !== 'classic' && x.id !== 'golden').map(x => x.id); return ids; });
ok('蔓市渠道无 sx 包', !shop.some(id => /^sx\d+$/.test(id)));
const gifts = await p.evaluate(() => { const r = {}; for (let lv = 5; lv <= 300; lv += 5) Object.assign(r, milestoneGifts(lv)); return r; });
ok('升级赠礼无 sx 包', !Object.keys(gifts).some(k => /^sx\d+$/.test(k)));
const rand = await p.evaluate(() => { const s = new Set(); for (let i = 0; i < 3000; i++) s.add(randPack().id); return [...s]; });
ok('满10抽赠礼无 sx 包', !rand.some(id => /^sx\d+$/.test(id)));

console.log('\n== 随身卡包界面不显示群口包 ==');
const rail = await p.evaluate(() => {
  save.packs.sx1 = 5; renderPacks();
  const names = [...document.querySelectorAll('#packRail .packCard')].map(x => x.textContent);
  return { hasSx: names.some(t => t.includes('五官争功') || t.includes('群口') || t.includes('秘境')), html: document.getElementById('packRail').innerHTML };
});
ok('即便存档有 sx 包也不渲染', !rail.hasSx);

console.log('\n== 普通开包入口拒绝群口包 ==');
const blocked = await p.evaluate(() => {
  const before = save.packs.sx1;
  let toasted = ''; const ot = window.toast; window.toast = m => { toasted = String(m); };
  startOpen('sx1', 1);
  window.toast = ot;
  return { before, after: save.packs.sx1, toasted, maskOn: document.getElementById('openMask').classList.contains('on') };
});
ok('startOpen 拒绝且未扣包', blocked.after === blocked.before && !blocked.maskOn && blocked.toasted.includes('水穴'));

console.log('\n== 水穴渠道完好 ==');
const cave = await p.evaluate(() => {
  document.getElementById('caveEntry').click();
  return {
    on: document.getElementById('caveApp').classList.contains('on'),
    packs: PACKS.filter(x => x.cave).length,
    sx: ALL.filter(c => c.rare === 'SX').length,
    hardest: ALL.filter(c => c.hardest).length,
    cost: CAVE_COST
  };
});
ok('水穴界面可进入', cave.on);
ok('水穴 10 个群口包完好', cave.packs === 10);
ok('11 张 SX + 1 隐藏卡完好', cave.sx === 11 && cave.hardest === 1);
ok('1 杵一包不变', cave.cost === 1);

console.log('\n== 无限钱码已移除 ==');
ok('无限钱码已删除', await p.evaluate(() => REDEEM_CODES['JICHI2026MONEY'] === undefined));

console.log('\n== 敏感词 ==');
const html = await p.evaluate(() => document.documentElement.outerHTML);
ok('无隐藏卡明文', !html.includes('后天也不能努力'));
ok('无「不可言说者」', !html.includes('不可言说'));

ok('零页面报错', errs.length === 0);
if (errs.length) console.log('   errors:', errs.join(' | '));

console.log('\n结果: ' + pass + ' PASS / ' + fail + ' FAIL');
await b.close();
process.exit(fail ? 1 : 0);
