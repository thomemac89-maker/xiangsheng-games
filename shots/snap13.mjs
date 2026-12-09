import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CON ' + m.text()); });
page.on('dialog', async d => { await d.accept(); });
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html', { waitUntil: 'networkidle' });
await page.evaluate(() => { if(!document.getElementById('mask').classList.contains('hidden'))document.getElementById('okBtn').click(); gainExpByRarity=()=>{}; });

// T1: 特殊包连点中抽到 SSR → 直接出大图，点「继续开包」回到连点界面
const T1 = await page.evaluate(async () => {
  save.packs.master = 10; renderPacks();
  const ssr = ALL.find(c => c.rare === 'SSR');
  const nn = ALL.find(c => c.type === 'master');
  let i = 0; window._od = drawCard; drawCard = () => (++i % 3 === 0 ? ssr : nn);
  startOpen('master');
  $('pack3d').click(); $('pack3d').click(); // 两张 N，小卡飞入
  await new Promise(r => setTimeout(r, 700));
  const cellsBefore = document.querySelectorAll('#stagedGrid .stagedCell').length;
  const noBigYet = !document.getElementById('opResult').classList.contains('on');
  $('pack3d').click(); // 第三张是 SSR → 应直接弹大图
  await new Promise(r => setTimeout(r, 500));
  const bigOn = document.getElementById('opResult').classList.contains('on');
  const title = document.getElementById('opResultTitle').textContent;
  const btnTxt = document.getElementById('opAgain').textContent;
  const bigVisible = document.getElementById('bigCardWrap').style.display !== 'none';
  document.getElementById('opAgain').click(); // 继续开包 → 回连点
  await new Promise(r => setTimeout(r, 150));
  const backToStaged = !document.getElementById('opResult').classList.contains('on') && stagedMode && document.getElementById('stagedWrap').classList.contains('on');
  drawCard = window._od;
  return { cellsBefore, noBigYet, bigOn, title, btnTxt, bigVisible, backToStaged, total: staged.length };
});
console.log('T1 特殊包SSR直接出大图:', JSON.stringify(T1), T1.cellsBefore===2 && T1.noBigYet && T1.bigOn && T1.title.includes('高光时刻') && T1.btnTxt.includes('继续开包') && T1.backToStaged ? '✅' : '❌');
await page.screenshot({ path: 'v94_big.png' });

// T2: 品质标签渲染（主页 + 蔓市）
const T2 = await page.evaluate(() => {
  document.getElementById('openMask').classList.remove('on');
  finishStaged();
  save.packs = { classic: 3, shiny: 2, golden: 1, women: 2 }; renderPacks();
  const home = [...document.querySelectorAll('#packRail .qchip')].map(e => e.textContent);
  renderShop && renderShop();
  const shop = [...document.querySelectorAll('#shopList .qchip, .shopCard .qchip')].map(e => e.textContent);
  return { home: home.slice(0, 12), shopCount: shop.length };
});
console.log('T2 品质标签:', JSON.stringify(T2), T2.home.includes('隐') && T2.home.includes('SSR') && T2.shopCount > 0 ? '✅' : '❌');

// T3: 巾帼包赠礼权重下降（randPack 300 次 women 频率应明显低于均匀 1/13≈7.7%）
const T3 = await page.evaluate(() => {
  let w = 0; for (let i = 0; i < 3000; i++) if (randPack().id === 'women') w++;
  return { freq: +(w / 3000 * 100).toFixed(1) };
});
console.log('T3 巾帼包赠礼频率:', T3.freq + '%', T3.freq < 5.5 ? '✅（低于均匀分布）' : '❌');

// T4: 回归——经典包一键/十连不受影响
const T4 = await page.evaluate(async () => {
  save.quick = true; save.packs.classic = 10; renderPacks();
  const nn = ALL.find(c => c.type === 'actor' && c.rare === 'N');
  window._od = drawCard; drawCard = () => nn;
  startOpen('classic', 10);
  await new Promise(r => setTimeout(r, 900));
  drawCard = window._od;
  const hiPhase = document.getElementById('opResultTitle').textContent.includes('高光');
  document.getElementById('seeAll').click();
  await new Promise(r => setTimeout(r, 150));
  const gridShown = document.getElementById('tenGrid').style.display;
  drawCard = window._od;
  return { hiPhase, gridShown };
});
console.log('T4 十连保底高光→查看全部:', JSON.stringify(T4), T4.gridShown === 'grid' ? '✅' : '❌');

console.log(errs.length ? '❌ 页面错误: ' + errs.join(' | ') : '✅ 无页面错误');
await browser.close();
