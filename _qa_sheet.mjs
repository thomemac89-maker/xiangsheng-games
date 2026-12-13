import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const URL = 'file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/dang/index.html';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(e.message));
await p.goto(URL, { waitUntil: 'load' });
await p.waitForTimeout(400);

/* 一组：搭档半卡（左半/右半）+ 整卡 */
const ids = ['p001', 'p015', 'p023', 'p042', 'p005'];
await p.evaluate((ids) => {
  const box = document.createElement('div');
  box.id = 'qa';
  box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff;padding:16px;display:flex;flex-wrap:wrap;gap:14px;align-content:flex-start';
  document.body.appendChild(box);
  ids.forEach(id => {
    const c = window.__qa.byId(id);
    ['a', 'b'].forEach(side => {
      const w = document.createElement('div');
      w.style.cssText = 'width:150px';
      w.innerHTML = window.__qa.half(c, side) + '<div style="font:11px/1.4 sans-serif;color:#333;text-align:center">' + id + ' ' + side + '</div>';
      box.appendChild(w);
    });
    const f = document.createElement('div');
    f.style.cssText = 'width:220px';
    f.innerHTML = window.__qa.full(c) + '<div style="font:11px/1.4 sans-serif;color:#333;text-align:center">' + id + ' 整卡</div>';
    box.appendChild(f);
  });
}, ids);
await p.waitForTimeout(500);
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/qa_pairs.png', fullPage: false });
console.log('errs', errs);
await b.close();
