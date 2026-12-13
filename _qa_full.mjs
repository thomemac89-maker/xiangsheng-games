import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const URL = 'file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/dang/index.html';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 760, height: 620 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
await p.goto(URL, { waitUntil: 'load' });
await p.waitForTimeout(400);
await p.evaluate(() => {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff;padding:20px;display:flex;gap:20px';
  const list = ['p042', 'p001', 'p015'];
  list.forEach(id => {
    const c = window.__qa.byId(id);
    const w = document.createElement('div');
    w.style.cssText = 'width:320px';
    w.innerHTML = window.__qa.full(c);
    box.appendChild(w);
  });
  document.body.appendChild(box);
});
await p.waitForTimeout(400);
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/qa_full.png' });
await b.close();
