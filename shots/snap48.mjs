import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
page.on('pageerror', e => console.log('PAGEERROR', e.message));
const close = () => { const a=$('annOk');if(a)a.click();const o=$('okBtn');if(o)o.click();document.querySelectorAll('.mask,#annMask').forEach(m=>{if(m)m.style.display='none'}); const l=$('lvDialog');if(l)l.classList.remove('on'); };
await page.goto('http://127.0.0.1:8932/index.html'); await page.waitForTimeout(3200);
await page.evaluate(close);

const codex = await page.evaluate(() => ({ len: codexAll().length, excl: EXCL_KEYS, xCount: codexAll().filter(c=>c.rare==='X').length, fullX: fullRare('X') }));
console.log('CODEX15', JSON.stringify(codex));

await page.evaluate(() => {
  save.packs = { classic: 5, triple: 5, shiny: 5, quint: 5 };
  save.draws = 0; save.author10 = true; save.seen = true; save.lv = 8;
  renderPacks();
});
const multi = await page.evaluate(() => Array.from(document.querySelectorAll('[data-multi]')).map(b => b.dataset.multi));
console.log('MULTI_BTNS', JSON.stringify(multi));

await page.evaluate(() => { const b = document.querySelector('[data-multi="triple"]'); if (b) b.click(); });
await page.waitForTimeout(1900);
const reveal = await page.evaluate(() => ({ on: $('opResult').classList.contains('on'), grid: $('tenGrid').style.display, cells: $('tenGrid').children.length, title: $('opResultTitle').textContent }));
console.log('REVEAL', JSON.stringify(reveal));
await page.evaluate(close);
await page.screenshot({ path: 'v923_ten.png' });

await page.evaluate(() => { $('opResult').classList.remove('on'); $('openMask').classList.remove('on'); save.packs.triple = 5; renderPacks(); startOpen('triple', 1); reveal(true); });
await page.waitForTimeout(1900);
await page.evaluate(close);
const faceOrder = await page.evaluate(() => {
  const el = $('bigCardWrap').querySelector('.card-face'); if (!el) return null;
  const art = el.querySelector('.card-art'), info = el.querySelector('.card-info');
  return { artTop: Math.round(art.getBoundingClientRect().top), infoTop: Math.round(info.getBoundingClientRect().top) };
});
console.log('FACE_ORDER', JSON.stringify(faceOrder));
await page.screenshot({ path: 'v923_bigcard.png' });
const spin = await page.evaluate(() => {
  const el = $('bigCardWrap').querySelector('.card3d'); if (!el) return null;
  const before = getComputedStyle(el).getPropertyValue('--ry');
  const r = el.getBoundingClientRect();
  const opt = { bubbles: true, pointerId: 1, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
  el.dispatchEvent(new PointerEvent('pointerdown', opt));
  el.dispatchEvent(new PointerEvent('pointermove', Object.assign({}, opt, { clientX: opt.clientX + 100 })));
  el.dispatchEvent(new PointerEvent('pointerup', opt));
  return { before, after: getComputedStyle(el).getPropertyValue('--ry') };
});
console.log('SPIN', JSON.stringify(spin));
await page.screenshot({ path: 'v923_spin.png' });

await page.evaluate(() => { document.querySelectorAll('.sheet').forEach(s => s.classList.remove('on')); $('opResult').classList.remove('on'); $('openMask').classList.remove('on'); });
await page.evaluate(() => {
  const c = ALL.find(x => { const a = albumImgs(x); return a && a.length > 1; });
  if (c) { window.__tc = c.key; showDetail(c, [c]); }
});
await page.waitForTimeout(600);
const al = await page.evaluate(() => ({ key: window.__tc, thumbs: document.querySelectorAll('#detailBody .albumThumb').length }));
console.log('ALBUM', JSON.stringify(al));
await page.evaluate(() => { const t = document.querySelector('#detailBody .albumThumb'); if (t) t.click(); });
await page.waitForTimeout(400);
console.log('VIEWER', await page.evaluate(() => !!document.querySelector('#photoViewer.on')));
await page.screenshot({ path: 'v923_album.png' });
await browser.close();
console.log('done');
