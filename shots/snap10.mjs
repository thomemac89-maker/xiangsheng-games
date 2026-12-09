import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CON ' + m.text()); });
page.on('dialog', async d => { await d.accept(); });

async function passMask() {
  const vis = await page.evaluate(() => !document.getElementById('mask').classList.contains('hidden'));
  if (vis) await page.click('#okBtn');
  await page.waitForTimeout(200);
}

await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html', { waitUntil: 'networkidle' });
await passMask();

// 场景A：bug修复——连点卡包不再多开
const A = await page.evaluate(async () => {
  save.packs.classic = 1;
  renderPacks();
  // 模拟连点：startOpen 后狂点 pack3d
  startOpen('classic', 1);
  for (let i = 0; i < 8; i++) { $('pack3d').click(); $('opHint').click(); await new Promise(r => setTimeout(r, 30)); }
  await new Promise(r => setTimeout(r, 700));
  return { packsLeft: save.packs.classic, draws: save.draws, resultOn: $('opResult').classList.contains('on') };
});
console.log('A 连点防重:', JSON.stringify(A), A.packsLeft === 10 && A.draws === 1 ? '✅（开完自动补10包）' : '❌');

// 场景B：一键开包开关 + 单包直接出结果
const B = await page.evaluate(async () => {
  $('openMask').classList.remove('on');
  $('quickBtn').click();
  save.packs.classic = 3; renderPacks();
  startOpen('classic', 1);
  await new Promise(r => setTimeout(r, 700));
  return { quick: save.quick, resultOn: $('opResult').classList.contains('on'), btn: $('quickBtn').textContent, draws: save.draws };
});
console.log('B 一键开包:', JSON.stringify(B), B.quick && B.resultOn ? '✅' : '❌');
await page.screenshot({ path: 'v9_quick.png' });

// 场景B2：golden 包不允许一键开（即使开关打开也走动画）
const B2 = await page.evaluate(async () => {
  $('openMask').classList.remove('on');
  save.packs.golden = 2; save.packs.shiny = 2; renderPacks();
  startOpen('golden', 1);
  await new Promise(r => setTimeout(r, 120));
  const midOn = $('opResult').classList.contains('on'); // 不应自动出结果，需手动点包
  const draws = save.draws;
  $('pack3d').click();
  await new Promise(r => setTimeout(r, 700));
  return { midOn, resultOn: $('opResult').classList.contains('on'), draws, after: save.draws };
});
console.log('B2 golden 不可一键开(需手动点):', JSON.stringify(B2), !B2.midOn && B2.resultOn && B2.after === B2.draws + 1 ? '✅' : '❌');

// 场景B3：golden/shiny 包无 ×N 连开按钮
const B3 = await page.evaluate(() => {
  $('openMask').classList.remove('on');
  renderPacks();
  return { goldenMulti: !!document.querySelector('[data-multi="golden"]'), shinyMulti: !!document.querySelector('[data-multi="shiny"]'), classicMulti: !!document.querySelector('[data-multi="classic"]') };
});
console.log('B3 连开按钮仅普通包:', JSON.stringify(B3), !B3.goldenMulti && !B3.shinyMulti ? '✅' : '❌');

// 场景C：×10 连开——先测 packCard 上的 ×N 连开按钮真实点击
const C0 = await page.evaluate(async () => {
  $('openMask').classList.remove('on');
  save.packs.classic = 7; renderPacks();
  const btn = document.querySelector('[data-multi="classic"]');
  const label = btn ? btn.textContent : '无';
  btn.click();
  await new Promise(r => setTimeout(r, 900));
  const cells = document.querySelectorAll('#tenGrid .tenCell').length;
  return { label, packsLeft: save.packs.classic, cells };
});
console.log('C0 ×7连开按钮:', JSON.stringify(C0), C0.cells === 7 ? '✅' : '❌');

// 场景C：startOpen 直连开 5 包
const C = await page.evaluate(async () => {
  $('openMask').classList.remove('on');
  save.packs.classic = 5; renderPacks();
  startOpen('classic', 10);
  await new Promise(r => setTimeout(r, 900));
  const cells = document.querySelectorAll('#tenGrid .tenCell').length;
  return { packsLeft: save.packs.classic, cells, title: $('opResultTitle').textContent, gain: $('gainMan').textContent };
});
console.log('C 五连开:', JSON.stringify(C), C.packsLeft === 0 && C.cells === 5 && C.gain.includes('5 张') ? '✅' : '❌');
await page.screenshot({ path: 'v9_multi5.png' });

// 场景D：隐藏变体——直接抽1000次经典包统计H出现
const D = await page.evaluate(() => {
  let h = 0, total = 0;
  for (let i = 0; i < 20000; i++) { const c = drawCard(PACKS.find(p => p.id === 'classic')); if (c.rare === 'H') h++; total++; }
  return { h, total, pct: (h / total * 100).toFixed(4) + '%' };
});
console.log('D 隐藏概率:', JSON.stringify(D));
// 强制注入一张H验证大弹窗
const D2 = await page.evaluate(async () => {
  save.rich1k = undefined;
  const hid = ALL.find(c => c.rare === 'H');
  save.got[hid.key] = (save.got[hid.key] || 0) + 1;
  checkAch();
  showHidPop(hid);
  return { popOn: $('hidDialog').classList.contains('on'), name: $('hidName').textContent };
});
console.log('D2 隐藏弹窗:', JSON.stringify(D2), D2.popOn ? '✅' : '❌');
await page.screenshot({ path: 'v9_hidden.png' });

// 场景E：卡包等级与概率加成
const E = await page.evaluate(() => {
  const tiers = PACKS.map(p => p.id + ':' + (p.tier || 0) + '★').join(' ');
  // 低等级下 shiny(4★) vs classic(1★) 的SSR概率对比
  const o1 = odds(1, 0), o4 = odds(1, 0.36);
  return { tiers, ssr1: o1.SSR.toFixed(2), ssr4: o4.SSR.toFixed(2) };
});
console.log('E 卡包等级:', JSON.stringify(E));

// 场景F：抽一张隐藏看光效与chip显示"隐"
const F = await page.evaluate(async () => {
  $('hidDialog').classList.remove('on');
  $('openMask').classList.remove('on');
  const hid = ALL.find(c => c.rare === 'H');
  $('bigCardWrap').innerHTML = ''; $('bigCardWrap').appendChild(makeBigCard(hid));
  const stage = $('cardStage'); stage.className = 'card-stage set-' + hid.rare;
  $('bigCardWrap').style.display = ''; $('tenGrid').style.display = 'none';
  $('openMask').classList.add('on'); $('opResult').classList.add('on');
  $('opResultTitle').textContent = '获得 · ' + hid.name;
  return { chip: $('bigCardWrap').querySelector('.rareChip').textContent };
});
console.log('F 隐藏卡chip:', JSON.stringify(F), F.chip === '隐' ? '✅' : '❌');
await page.screenshot({ path: 'v9_hidcard.png' });

// 场景G：图鉴隐藏分组 + 新成就渲染
const G = await page.evaluate(() => {
  $('openMask').classList.remove('on');
  curFilter = 'all'; curRareFilter = 'all';
  buildFilters(); buildGrid();
  const secTitles = [...document.querySelectorAll('.secRare .rb')].map(e => e.textContent).join(',');
  renderAch();
  const achCount = document.querySelectorAll('.achRow').length;
  return { secTitles, achCount };
});
console.log('G 图鉴+成就:', JSON.stringify(G));
await page.screenshot({ path: 'v9_codex.png' });

console.log(errs.length ? '页面错误:\n' + errs.join('\n') : '✅ 无页面错误');
await browser.close();
