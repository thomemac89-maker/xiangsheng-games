import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const p = await (await b.newContext({ viewport: { width: 760, height: 620 }, deviceScaleFactor: 2 })).newPage();
await p.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/dang/index.html', { waitUntil: 'load' });
await p.waitForTimeout(300);
const out = await p.evaluate(() => {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#fff;padding:20px;width:320px';
  box.innerHTML = window.__qa.full(window.__qa.byId('p015'));
  document.body.appendChild(box);
  const q = s => box.querySelector(s).getBoundingClientRect();
  const card = q('.dcard'), face = q('.card-face'), art = q('.card-art');
  const info = q('.card-info'), nm = q('.cname'), meta = Math.round(q('.cmeta').height), desc = q('.cdesc');
  return {
    card: [Math.round(card.width), Math.round(card.height)],
    face: [Math.round(face.width), Math.round(face.height)],
    artH: Math.round(art.height), infoTop: Math.round(info.top - card.top), infoH: Math.round(info.height),
    nameH: Math.round(nm.height), metaH: meta,
    descBottom: Math.round(desc.bottom - card.top), cardBottom: Math.round(card.height)
  };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
