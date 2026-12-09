import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CON ' + m.text()); });
page.on('dialog', async d => { await d.accept(); });
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html', { waitUntil: 'networkidle' });
await page.evaluate(() => { if(!document.getElementById('mask').classList.contains('hidden'))document.getElementById('okBtn').click(); save.lv=40; });

// S1: 特殊包单点=单张、连点排队连出
const S1 = await page.evaluate(async () => {
  save.packs.shiny = 10; renderPacks();
  startOpen('shiny');
  await new Promise(r => setTimeout(r, 120));
  const autoOpened = document.querySelectorAll('#stagedGrid .stagedCell').length; // 应为0（不再自动开）
  $('pack3d').click();
  await new Promise(r => setTimeout(r, 380));
  const afterOne = document.querySelectorAll('#stagedGrid .stagedCell').length;
  $('pack3d').click(); $('pack3d').click(); $('pack3d').click(); // 快速连点3下
  await new Promise(r => setTimeout(r, 200));
  const midStream = document.querySelectorAll('#stagedGrid .stagedCell').length;
  await new Promise(r => setTimeout(r, 1300));
  const done = document.querySelectorAll('#stagedGrid .stagedCell').length;
  return { autoOpened, afterOne, midStream, done, packsLeft: save.packs.shiny, draws: save.draws };
});
console.log('S1 连点节奏:', JSON.stringify(S1), S1.autoOpened===0 && S1.afterOne===1 && S1.midStream>=2 && S1.done===4 && S1.draws===4 && S1.packsLeft===10-S1.draws ? '✅' : '❌');
await page.screenshot({ path: 'v93_staged.png' });

// S2: 高稀有强化反馈（burst ring + flash.hi + hi 格子）
const S2 = await page.evaluate(async () => {
  $('openMask').classList.remove('on');
  document.querySelectorAll('.stagedCell').forEach(e=>e.remove());
  staged.length = 0; visQ.length = 0; visBusy = false;
  const ssr = ALL.find(c => c.rare === 'SSR');
  visQ.push(ssr); pumpVis();
  await new Promise(r => setTimeout(r, 250));
  return { flashHi: $('flash').classList.contains('hi'), burst: $('burstRing').style.display,
    boom: $('openMask').classList.contains('boom'), hiCell: document.querySelectorAll('.stagedCell.hi').length };
});
console.log('S2 高稀有强化反馈:', JSON.stringify(S2), S2.flashHi && S2.burst==='flex' && S2.hiCell===1 ? '✅' : '❌');

// S3: 经典包一键开出 SSR → 单卡大图高光（方便截图）
const S3 = await page.evaluate(async () => {
  $('openMask').classList.remove('on');
  save.quick = true; save.packs.classic = 5; renderPacks();
  const ssr = ALL.find(c => c.rare === 'SSR');
  const orig = drawCard; drawCard = () => ssr;
  startOpen('classic', 1);
  await new Promise(r => setTimeout(r, 900));
  drawCard = orig;
  return { resultOn: $('opResult').classList.contains('on'), title: $('opResultTitle').textContent,
    bigShown: $('bigCardWrap').style.display !== 'none', seeAllHidden: $('seeAll').style.display === 'none',
    flashHi: $('flash').classList.contains('hi'), flip: !!$('bigCardWrap').querySelector('.card3d.flip') };
});
console.log('S3 一键SSR单卡高光:', JSON.stringify(S3), S3.resultOn && S3.title.includes('获得') && S3.bigShown && S3.seeAllHidden && S3.flashHi ? '✅' : '❌');
await page.screenshot({ path: 'v93_hilight.png' });

// S4: 十连含 SSR → 先高光单卡，点查看全部切网格
const S4 = await page.evaluate(async () => {
  $('openMask').classList.remove('on');
  document.querySelectorAll('.lvDialog').forEach(s=>s.classList.remove('on'));
  save.packs.classic = 10; renderPacks();
  const ssr = ALL.find(c => c.rare === 'SSR');
  const nn = ALL.find(c => c.rare === 'N');
  let i = 0; const orig = drawCard; drawCard = () => (i++ === 0 ? ssr : nn);
  startOpen('classic', 10);
  await new Promise(r => setTimeout(r, 900));
  drawCard = orig;
  const hiPhase = { title: $('opResultTitle').textContent, seeAll: $('seeAll').style.display, gridHidden: $('tenGrid').style.display };
  $('seeAll').click();
  await new Promise(r => setTimeout(r, 150));
  const gridPhase = { title: $('opResultTitle').textContent, cells: document.querySelectorAll('#tenGrid .tenCell').length, gridShown: $('tenGrid').style.display };
  return { hiPhase, gridPhase };
});
console.log('S4 十连高光先行:', JSON.stringify(S4), S4.hiPhase.title.includes('高光时刻') && S4.hiPhase.gridHidden==='none' && S4.gridPhase.cells===10 && S4.gridPhase.gridShown==='grid' ? '✅' : '❌');
await page.screenshot({ path: 'v93_grid.png' });

// S5: 朱冠男
const S5 = await page.evaluate(() => { const a = ACTORS.find(x=>x[0]==='朱冠男'); return a ? a[2] : 'missing'; });
console.log('S5 朱冠男:', S5, S5==='N' ? '✅' : '❌');

console.log(errs.length ? '❌ 页面错误: ' + errs.join(' | ') : '✅ 无页面错误');
await browser.close();
