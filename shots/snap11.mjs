import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CON ' + m.text()); });
page.on('dialog', async d => { await d.accept(); });
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html', { waitUntil: 'networkidle' });
await page.evaluate(() => { if(!document.getElementById('mask').classList.contains('hidden'))document.getElementById('okBtn').click(); });

// 场景S1：特殊包连点累积模式
const S1 = await page.evaluate(async () => {
  save.packs.shiny = 4; renderPacks();
  const man0 = save.man, draws0 = save.draws;
  startOpen('shiny');
  await new Promise(r => setTimeout(r, 100));
  const firstCells = document.querySelectorAll('#stagedGrid .stagedCell').length;
  $('pack3d').click(); await new Promise(r => setTimeout(r, 60));
  $('pack3d').click(); await new Promise(r => setTimeout(r, 60));
  const cells = document.querySelectorAll('#stagedGrid .stagedCell').length;
  const hint = $('stagedHint').textContent;
  const packsLeft = save.packs.shiny;
  const names = [...document.querySelectorAll('#stagedGrid .tname2')].map(e => e.textContent).slice(0,3);
  return { firstCells, cells, packsLeft, draws: save.draws - draws0, man: save.man - man0, hint, stagedMode, names };
});
console.log('S1 特殊包连点累积:', JSON.stringify(S1), S1.firstCells === 1 && S1.cells === 3 && S1.packsLeft === 1 && S1.draws === 3 ? '✅' : '❌');
await page.screenshot({ path: 'v92_staged.png' });

// 场景S2：收下结算
const S2 = await page.evaluate(async () => {
  document.getElementById('stagedDone').click();
  await new Promise(r => setTimeout(r, 100));
  return { closed: !document.getElementById('openMask').classList.contains('on'), mode: stagedMode };
});
console.log('S2 收下结算:', JSON.stringify(S2), S2.closed && !S2.mode ? '✅' : '❌');

// 场景S3：小图名字在卡下方（结构校验）
const S3 = await page.evaluate(() => {
  save.packs.classic = 5; renderPacks();
  startOpen('classic', 5);
  return new Promise(res => setTimeout(() => {
    const cell = document.querySelector('#tenGrid .tenCell');
    res({ hasPic: !!cell.querySelector('.tpic'), hasNameBelow: !!cell.querySelector('.tname2'),
      noOldName: !cell.querySelector('.tname'), nameText: cell.querySelector('.tname2')?.textContent,
      cs: getComputedStyle(cell).flexDirection });
  }, 800));
});
console.log('S3 名字在卡下方:', JSON.stringify(S3), S3.hasPic && S3.hasNameBelow && S3.noOldName ? '✅' : '❌');
await page.screenshot({ path: 'v92_ten.png' });

// 场景S4：经典包一键/连开不受影响
const S4 = await page.evaluate(async () => {
  document.getElementById('openMask').classList.remove('on');
  save.quick = true; save.packs.classic = 3; renderPacks();
  startOpen('classic', 1);
  await new Promise(r => setTimeout(r, 700));
  return { resultOn: document.getElementById('opResult').classList.contains('on'), stagedMode };
});
console.log('S4 经典包一键开不受影响:', JSON.stringify(S4), S4.resultOn && !S4.stagedMode ? '✅' : '❌');

// 场景S5：郝梦春SR/赵明轩SR/孙弢/薄皓文
const S5 = await page.evaluate(() => JSON.stringify({
  hm: ACTORS.find(a=>a[0]==='郝梦春')[2], zmx: ACTORS.find(a=>a[0]==='赵明轩')[2],
  st: ACTORS.find(a=>a[0]==='孙弢')[2], bhw: ACTORS.find(a=>a[0]==='薄皓文')[2],
  pair: PAIRS.some(p=>p[0]==='郝梦春'&&p[1]==='赵明轩'), pair2: PAIRS.some(p=>p[0]==='孙弢'&&p[1]==='薄皓文'),
  mast: MASTERS.filter(m=>m[0]==='裘英俊').map(m=>m[1]) }));
console.log('S5 新人物:', S5);

console.log(errs.length ? '❌ 页面错误: ' + errs.join(' | ') : '✅ 无页面错误');
await browser.close();
