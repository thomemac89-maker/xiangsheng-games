import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });

// 场景 A：模拟旧缓存 —— index.html 里没有 #ach 面板
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs = [];
p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
await p.route('**/index.html*', async route => {
  const r = await route.fetch();
  let body = await r.text();
  body = body.replace(/<div id="ach">[\s\S]*?<div class="codexBody" id="achBody"><\/div>\s*<\/div>/, '');
  await route.fulfill({ response: r, body });
});
await p.addInitScript(() => {
  localStorage.setItem('DANG_HJ_V3', JSON.stringify({
    v: 3, cu: 60, fulls: { p005: 1, p001: 1, p002: 1 }, halfs: { p006_a: 'a' },
    offers: {}, rr: [], pk: 0, dt: [], log: [], ms: {}, day: '', ann: 'ann-v12', sv: 0, gd: 1, st: {}, ach: {}, bp: 'v11'
  }));
});
await p.goto('http://127.0.0.1:8901/index.html', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(2200);

const r = await p.evaluate(() => {
  const a = document.querySelector('#ach');
  return {
    achDomExists: !!a,
    achHasTop: !!(a && a.querySelector('#achClose')),
    cloudTxt: (document.querySelector('#cloudBtn') || {}).textContent,
    tabsRendered: document.querySelectorAll('#tabs button').length,
  };
});
console.log('旧缓存场景:', JSON.stringify(r));
console.log('errors:', errs.slice(0, 4));

const r2 = await p.evaluate(() => { window.__qa.ach(); return { cls: document.querySelector('#ach').className, rows: document.querySelectorAll('#achBody .arow').length }; });
console.log('补出来的面板能开:', JSON.stringify(r2));
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/_v13_ach_fallback.png' });
await b.close();
