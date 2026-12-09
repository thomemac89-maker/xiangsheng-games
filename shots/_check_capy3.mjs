import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const URL = process.env.URL || 'http://127.0.0.1:4194/index.html?sharecode=DGZL52ZCWR';
const log = (...a) => console.log(...a);
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push('PE:' + String(e).slice(0, 200)));
p.on('console', m => { if (m.type() === 'error') errs.push('CE:' + m.text().slice(0, 180)); });
p.on('dialog', d => d.accept());
await p.addInitScript(() => {
  try {
    if (!sessionStorage.getItem('__capyBoot')) {
      localStorage.setItem('xs_cards_v4', JSON.stringify({ man: 12000, got: { 'actor:张天奇': 1, 'actor:马三立': 1 } }));
      localStorage.setItem('ann_v12490', '1');
      localStorage.removeItem('xs_capy_fx_v1');
      sessionStorage.setItem('__capyBoot', '1');
    }
  } catch (e) {}
});
await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
await p.waitForTimeout(5000);
log('READY', JSON.stringify(await p.evaluate(() => ({ has: !!window.__XS_CAPY__, man: window.__XS_CAPY__ && window.__XS_CAPY__.man() }))));

const layerInfo = () => p.evaluate(() => {
  const f = document.querySelector('#detailBody .card-face');
  const l = f && f.querySelector('.capy-layer');
  const im = l && l.querySelector('img');
  const r = l && l.getBoundingClientRect(), fr = f && f.getBoundingClientRect();
  const flip = f && f.closest('.dcard3d');
  return {
    show: l ? l.classList.contains('show') : null,
    flipped: flip ? flip.classList.contains('flipped') : null,
    opacity: l ? getComputedStyle(l).opacity : null,
    z: l ? getComputedStyle(l).zIndex : null,
    imgComplete: im ? im.complete : null,
    imgW: im ? im.naturalWidth : null,
    imgH: im ? im.naturalHeight : null,
    layerTop: r ? Math.round(r.top) : null,
    layerBottom: r ? Math.round(r.bottom) : null,
    faceTop: fr ? Math.round(fr.top) : null,
    faceBottom: fr ? Math.round(fr.bottom) : null
  };
});
const st = () => p.evaluate(() => {
  const h = document.getElementById('detailBody'), buy = h && h.querySelector('.capy-buy');
  const f = h && h.querySelector('.card-face'), d = f && f.querySelector('[data-card]');
  return {
    man: window.__XS_CAPY__ ? window.__XS_CAPY__.man() : '?',
    detailOn: (document.getElementById('detailSheet') || {}).className,
    card: d ? d.getAttribute('data-card') : null,
    buy: buy ? buy.textContent.replace(/\s+/g, ' ').trim() : null,
    cellLayers: document.querySelectorAll('.cell .capy-layer').length,
    ownedStore: localStorage.getItem('xs_capy_fx_v1')
  };
});
async function openCard(name) {
  await p.evaluate(() => {
    try { const s = document.getElementById('detailSheet'); if (s) s.classList.remove('on'); } catch (e) {}
    const x = document.getElementById('codexBtn'); if (x) x.click();
  });
  await p.waitForTimeout(400);
  await p.evaluate((nm) => { const i = document.getElementById('codexSearch'); if (i) { i.value = nm; i.dispatchEvent(new Event('input', { bubbles: true })); } }, name);
  await p.waitForTimeout(650);
  const n = await p.evaluate(() => document.querySelectorAll('#grid .cell').length);
  const ok = await p.evaluate((nm) => {
    const cells = [...document.querySelectorAll('#grid .cell')];
    let c = cells.find(x => { const q = x.querySelector('.nm'); return q && q.textContent.replace(/\s/g, '') === nm; });
    if (!c) c = cells[0];
    if (!c) return false; c.click(); return true;
  }, name);
  await p.waitForTimeout(750);
  return n + '/' + ok;
}

log('OPEN_ZTQ', await openCard('张天奇'));
log('BEFORE', JSON.stringify(await st()), JSON.stringify(await layerInfo()));

// 购买
await p.evaluate(() => { const x = document.querySelector('#detailBody .capy-buy'); if (x) x.click(); });
await p.waitForTimeout(700);
log('AFTER_BUY', JSON.stringify(await st()));

// 播放：WebP 动画空场→升起→露脸，1.5~3s 才是完全露脸段
await p.evaluate(() => { const f = document.querySelector('#detailBody .card-face'); if (f) f.click(); });
await p.waitForTimeout(1800);
log('AT_1P8S', JSON.stringify(await layerInfo()));
await p.screenshot({ path: 'verify_capy_peak.png' });
log('SHOT_OK');
await p.waitForTimeout(2500);
log('AFTER_4S', JSON.stringify(await layerInfo()));

// 刷新保留
await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
await p.waitForTimeout(4500);
log('OPEN_ZTQ2', await openCard('张天奇'));
log('AFTER_RELOAD', JSON.stringify(await st()));

// 别的卡：详情打开时应无购买按钮
log('OPEN_OTHER', await openCard('马三立'));
log('OTHER', JSON.stringify(await st()));
log('ERRS', JSON.stringify(errs.slice(0, 6)));
await b.close();
log('DONE');
