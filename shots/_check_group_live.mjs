import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
p.on('console', m => { if (m.type() === 'error') errs.push('C:' + m.text().slice(0, 160)); });

await p.addInitScript(() => { try { localStorage.setItem('ann_v12490', '1'); } catch (e) { } });
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR', { waitUntil: 'load', timeout: 60000 });
await p.waitForTimeout(3200);

// 清掉公告等遮罩，只留群面板
await p.evaluate(() => {
  ['annMask'].forEach(id => { const e = document.getElementById(id); if (e) { e.style.display = 'none'; e.classList.remove('on'); } });
  document.querySelectorAll('.mask,.sheet,.wxDialog,.fxMask,.toast').forEach(m => { m.classList.remove('on'); if (m.id !== 'groupSheet') m.style.display = 'none'; });
});
await p.evaluate(() => {
  const g = document.getElementById('groupSheet');
  g.style.display = '';
  g.classList.add('on');
});
await p.waitForTimeout(600);

const info = await p.evaluate(() => {
  const g = document.getElementById('groupSheet');
  const aud = document.getElementById('grpAudience');
  const img = aud && aud.querySelector('img');
  const body = g.querySelector('.sheetBody');
  return {
    hasAud: !!aud,
    expire: aud && aud.getAttribute('data-expire'),
    imgSrc: img ? img.src.slice(0, 40) : null,
    imgNatural: img ? { w: img.naturalWidth, h: img.naturalHeight, loaded: img.complete } : null,
    sheetH: body.scrollHeight,
    viewH: body.clientHeight,
    scrollable: body.scrollHeight > body.clientHeight,
    tagText: aud && aud.querySelector('.grpTag') && aud.querySelector('.grpTag').textContent,
    nameText: aud && aud.querySelector('.grpName') && aud.querySelector('.grpName').textContent,
  };
});
console.log(JSON.stringify(info, null, 1));

await p.screenshot({ path: 'verify_group.png', fullPage: false });
await p.evaluate(() => { const b = document.querySelector('#groupSheet .sheetBody'); b.scrollTop = b.scrollHeight; });
await p.waitForTimeout(300);
await p.screenshot({ path: 'verify_group_bottom.png', fullPage: false });

console.log('ERRS', JSON.stringify(errs.slice(0, 5)));
await b.close();
