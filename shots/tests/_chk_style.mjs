import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => { try { localStorage.setItem('ann_v12490', '1') } catch (e) { } });
const p = await ctx.newPage();
await p.goto((process.argv[2]||'http://127.0.0.1:4221') + '/?sharecode=DGZL52ZCWR', { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(9000);
await p.evaluate(() => { try { document.getElementById('mask').classList.add('hidden') } catch (e) { } });
await p.evaluate(() => openAddSheet());
await p.waitForTimeout(300);
const r = await p.evaluate(() => ['addName','addNameB','addEra','addRegion','addOrg'].map(id => {
  const el = document.getElementById(id); if (!el) return { id, missing: true };
  const cs = getComputedStyle(el); const rc = el.getBoundingClientRect();
  return { id, w: Math.round(rc.width), h: Math.round(rc.height), fs: cs.fontSize, lh: cs.lineHeight, disp: cs.display, mb: cs.marginBottom };
}));
console.log(JSON.stringify(r, null, 1));
await b.close();
