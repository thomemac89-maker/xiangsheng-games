import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const URL = process.env.URL || 'http://127.0.0.1:4194/index.html?sharecode=DGZL52ZCWR';
const log = (...a) => { console.log(...a); };
log('START');
const b = await chromium.launch({ channel: 'msedge', headless: true });
log('LAUNCHED');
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
log('GOTO');
await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
log('LOADED');
await p.waitForTimeout(5000);
log('READY', JSON.stringify(await p.evaluate(() => ({ has: !!window.__XS_CAPY__, man: window.__XS_CAPY__ && window.__XS_CAPY__.man(), ALL: window.ALL && window.ALL.length }))));

const state = () => p.evaluate(() => {
  const host = document.getElementById('detailBody');
  const buy = host && host.querySelector('.capy-buy');
  const face = host && host.querySelector('.card-face');
  const layer = face && face.querySelector('.capy-layer');
  const cardAttr = face && face.querySelector('[data-card]');
  return {
    man: window.__XS_CAPY__ ? window.__XS_CAPY__.man() : '?',
    detailOn: (document.getElementById('detailSheet') || {}).className,
    card: cardAttr ? cardAttr.getAttribute('data-card') : null,
    buy: buy ? buy.textContent.replace(/\s+/g, ' ').trim() : null,
    layer: !!layer,
    layerShow: layer ? layer.classList.contains('show') : null,
    cellLayers: document.querySelectorAll('.cell .capy-layer').length,
    faceCount: document.querySelectorAll('.card-face').length,
    ownedStore: localStorage.getItem('xs_capy_fx_v1')
  };
});

async function openCard(name) {
  await p.evaluate(() => {
    try { const s = document.getElementById('detailSheet'); if (s) s.classList.remove('on'); } catch (e) {}
    const x = document.getElementById('codexBtn'); if (x) x.click();
  });
  await p.waitForTimeout(400);
  await p.evaluate((nm) => {
    const i = document.getElementById('codexSearch');
    if (i) { i.value = nm; i.dispatchEvent(new Event('input', { bubbles: true })); }
  }, name);
  await p.waitForTimeout(600);
  const n = await p.evaluate(() => document.querySelectorAll('#grid .cell').length);
  const ok = await p.evaluate(() => { const c = document.querySelector('#grid .cell'); if (!c) return false; c.click(); return true; });
  await p.waitForTimeout(700);
  return n + '/' + ok;
}

log('OPEN_ZTQ', await openCard('张天奇'));
log('BEFORE', JSON.stringify(await state()));

await p.evaluate(() => { const f = document.querySelector('#detailBody .card-face'); if (f) f.click(); });
await p.waitForTimeout(400);
log('UNOWNED_SHOW', (await state()).layerShow);

await p.evaluate(() => { const x = document.querySelector('#detailBody .capy-buy'); if (x) x.click(); });
await p.waitForTimeout(700);
log('AFTER_BUY', JSON.stringify(await state()));

await p.evaluate(() => { const f = document.querySelector('#detailBody .card-face'); if (f) f.click(); });
await p.waitForTimeout(300);
log('PLAYING', (await state()).layerShow);
await p.screenshot({ path: 'verify_capy_play.png' });
log('SHOT_OK');
await p.waitForTimeout(4100);
log('AFTER_4S', (await state()).layerShow);

log('OPEN_OTHER', await openCard('马三立'));
log('OTHER', JSON.stringify(await state()));
log('ERRS', JSON.stringify(errs.slice(0, 6)));
await b.close();
log('DONE');
