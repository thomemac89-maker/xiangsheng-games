import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const URL = process.env.URL || 'http://127.0.0.1:4194/index.html?sharecode=DGZL52ZCWR';
const b = await chromium.launch({ channel: 'msedge', headless: true });

async function boot(man) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PE:' + String(e).slice(0, 220)));
  p.on('console', m => { if (m.type() === 'error') errs.push('CE:' + m.text().slice(0, 200)); });
  p.on('dialog', d => d.accept());
  await p.addInitScript((m) => {
    try {
      if (!sessionStorage.getItem('__capyBoot')) {
        localStorage.setItem('xs_cards_v4', JSON.stringify({
          man: m, got: { 'actor:张天奇': 1, 'actor:马三立': 1 }
        }));
        localStorage.setItem('ann_v12490', '1');
        localStorage.removeItem('xs_capy_fx_v1');
        sessionStorage.setItem('__capyBoot', '1');
      }
    } catch (e) {}
  }, man);
  await p.goto(URL, { waitUntil: 'load', timeout: 90000 });
  await p.waitForTimeout(5000);
  return { ctx, p, errs };
}

// 真实 UI 路径：关详情 → 开图鉴 → 搜索 → 点格子
async function openCard(p, name) {
  await p.evaluate(() => {
    try { const s = document.getElementById('detailSheet'); if (s) s.classList.remove('on'); } catch (e) {}
    const b = document.getElementById('codexBtn'); if (b) b.click();
  });
  await p.waitForTimeout(500);
  await p.fill('#codexSearch', name);
  await p.waitForTimeout(650);
  const n = await p.locator('#grid .cell').count();
  if (!n) return 'no-cell';
  // bindTap 最终绑的是 click；直接 DOM 派发，避开弹层遮挡导致的 Playwright 稳定性等待
  const ok = await p.evaluate(() => { const c = document.querySelector('#grid .cell'); if (!c) return false; c.click(); return true; });
  await p.waitForTimeout(800);
  return 'clicked(' + n + ')' + (ok ? '' : '-fail');
}

const state = (p) => p.evaluate(() => {
  const host = document.getElementById('detailBody');
  const buy = host && host.querySelector('.capy-buy');
  const face = host && host.querySelector('.card-face');
  const layer = face && face.querySelector('.capy-layer');
  const cardAttr = face && face.querySelector('[data-card]');
  return {
    bridge: !!window.__XS_CAPY__,
    man: window.__XS_CAPY__ ? window.__XS_CAPY__.man() : '?',
    detailOn: (document.getElementById('detailSheet') || {}).className,
    card: cardAttr ? cardAttr.getAttribute('data-card') : null,
    buy: buy ? buy.textContent.replace(/\s+/g, ' ').trim() : null,
    buyOwned: buy ? buy.classList.contains('owned') : null,
    layer: !!layer,
    layerShow: layer ? layer.classList.contains('show') : null,
    layerSrc: layer && layer.querySelector('img') ? layer.querySelector('img').getAttribute('src').slice(0, 30) : null,
    cellLayers: document.querySelectorAll('.cell .capy-layer').length,
    faceCount: document.querySelectorAll('.card-face').length,
    ownedStore: localStorage.getItem('xs_capy_fx_v1')
  };
});

// ---------- 场景 A：完整购买 + 播放 ----------
{
  const { ctx, p, errs } = await boot(12000);
  console.log('A_BRIDGE', JSON.stringify(await p.evaluate(() => ({ has: !!window.__XS_CAPY__, man: window.__XS_CAPY__ && window.__XS_CAPY__.man() }))));
  console.log('A_OPEN', await openCard(p, '张天奇'));
  console.log('A_BEFORE', JSON.stringify(await state(p)));

  // 未购买点卡面 → 不播放
  await p.evaluate(() => { const f = document.querySelector('#detailBody .card-face'); if (f) f.click(); });
  await p.waitForTimeout(500);
  console.log('A_UNOWNED_CLICK_SHOW', (await state(p)).layerShow);

  // 购买
  await p.evaluate(() => { const x = document.querySelector('#detailBody .capy-buy'); if (x) x.click(); });
  await p.waitForTimeout(800);
  console.log('A_AFTER_BUY', JSON.stringify(await state(p)));

  // 已购买点卡面 → 播放
  await p.evaluate(() => { const f = document.querySelector('#detailBody .card-face'); if (f) f.click(); });
  await p.waitForTimeout(350);
  console.log('A_PLAYING', (await state(p)).layerShow);
  await p.screenshot({ path: 'verify_capy_play.png' });
  await p.waitForTimeout(4200);
  console.log('A_AFTER_4S', (await state(p)).layerShow);

  // 刷新保留
  await p.reload({ waitUntil: 'load', timeout: 90000 });
  await p.waitForTimeout(4500);
  console.log('A_OPEN2', await openCard(p, '张天奇'));
  console.log('A_AFTER_RELOAD', JSON.stringify(await state(p)));

  // 别的卡不显示购买按钮
  console.log('A_OPEN_OTHER', await openCard(p, '马三立'));
  console.log('A_OTHER', JSON.stringify(await state(p)));
  console.log('A_ERRS', JSON.stringify(errs.slice(0, 6)));
  await ctx.close();
}

// ---------- 场景 B：蔓不足 ----------
{
  const { ctx, p, errs } = await boot(100);
  console.log('B_OPEN', await openCard(p, '张天奇'));
  await p.evaluate(() => { const x = document.querySelector('#detailBody .capy-buy'); if (x) x.click(); });
  await p.waitForTimeout(700);
  console.log('B_POOR', JSON.stringify(await state(p)));
  console.log('B_ERRS', JSON.stringify(errs.slice(0, 5)));
  await ctx.close();
}
await b.close();
