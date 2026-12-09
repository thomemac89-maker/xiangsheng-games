import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await ctx.addInitScript(() => {
  localStorage.setItem('xs_cards_v4', JSON.stringify({ lv: 20, seen: 1, got: { 'actor:马三立': 6, 'actor:侯宝林': 3, 'actor:朱绍文': 2 }, man: 6000, packs: {}, draws: 20, ann_v938: '1', ann_v939: '1', ann_v940: '1', seen_disc: 1 }));
  localStorage.setItem('lin_pass', '1');
  localStorage.setItem('xs_fxUsed', '');
  localStorage.setItem('ann_v938', '1');
  localStorage.setItem('xs_seen_disc', '1');
});
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
p.on('dialog', d => d.accept());
await p.goto('http://127.0.0.1:4183/index.html?beta=1', { waitUntil: 'load' });
await p.waitForTimeout(1600);
// 关掉可能存在的公告/免责
await p.evaluate(() => { document.querySelectorAll('.mask.on').forEach(m => { if (m.id !== 'detailSheet') m.classList.remove('on') }); });
await p.evaluate(() => { const b=[...document.querySelectorAll('button')].find(x=>/知道了|去抽卡/.test(x.textContent)); if(b)b.click(); document.querySelectorAll('.mask.on').forEach(m=>{ if(m.id!=='detailSheet'&&!m.id.startsWith('fx')) m.classList.remove('on') }); });
await p.waitForTimeout(400);
// 打开图鉴
await p.evaluate(() => { document.querySelector('#codexBtn') ? codexBtn.onclick() : null; });
await p.waitForTimeout(900);
const opened = await p.evaluate(() => {
  const cells = [...document.querySelectorAll('.cell')].filter(c => !c.classList.contains('locked'));
  if (!cells.length) return 'no cells';
  cells[0].click(); return cells.length;
});
await p.waitForTimeout(1200);
const st = await p.evaluate(() => ({
  fxBtn: !!document.querySelector('.dtFxBtn2'),
  txt: (document.querySelector('.dtFxBtn2') || {}).textContent,
  detailOn: document.querySelector('#detailSheet').classList.contains('on')
}));
console.log('cells', opened, JSON.stringify(st));
await p.screenshot({ path: '_fx_detail.png' });
if (st.fxBtn) {
  await p.evaluate(() => document.querySelector('.dtFxBtn2').click());
  await p.waitForTimeout(700);
  await p.screenshot({ path: '_fx_panel.png' });
  // 买并装备「流光」
  const r = await p.evaluate(() => {
    const el = document.querySelector('[data-fx="flow"]');
    if (!el) return 'no flow chip';
    el.click();
    return 'clicked';
  });
  await p.waitForTimeout(900);
  const cls = await p.evaluate(() => (document.querySelector('.dtFxBtn2') || {}).textContent + ' || face=' + (document.querySelector('.card-face') || {}).className);
  console.log('flow', r, cls);
  await p.evaluate(() => { const c = document.querySelector('#fxSheet [data-close]'); if (c) c.click(); });
  await p.waitForTimeout(600);
  await p.screenshot({ path: '_fx_applied.png' });
}
console.log('ERR', errs.slice(0, 5).join(' | ') || 'none');
await b.close();
