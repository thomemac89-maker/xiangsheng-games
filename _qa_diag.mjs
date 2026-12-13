import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
await p.goto('https://dangjianghu.app.workbuddy.host/?sharecode=FT5CDK2BB6', { waitUntil: 'domcontentloaded', timeout: 60000 });
await p.waitForTimeout(5000);
await p.evaluate(() => { document.querySelectorAll('.guide,#mask,.sheet').forEach(e => e.classList.remove('on')); });
await p.click('#tabs [data-t="more"]').catch(()=>{});
await p.waitForTimeout(500);
await p.click('#mAch').catch(()=>{});
await p.waitForTimeout(700);
const d = await p.evaluate(() => {
  const btn = document.querySelector('#achClose');
  const r = btn.getBoundingClientRect();
  const cx = r.x + r.width/2, cy = r.y + r.height/2;
  const hit = document.elementFromPoint(cx, cy);
  const chain = [];
  let e = hit;
  while (e && e !== document.documentElement) {
    const cs = getComputedStyle(e);
    chain.push((e.id||e.className||e.tagName) + ' z=' + cs.zIndex + ' pe=' + cs.pointerEvents + ' pos=' + cs.position);
    e = e.parentElement;
  }
  const overlays = [...document.querySelectorAll('.mask,.opResult,#payZoom,#guide,#openMask,#openLayer')]
    .filter(x => getComputedStyle(x).display !== 'none')
    .map(x => ({ id: x.id || x.className, z: getComputedStyle(x).zIndex, pe: getComputedStyle(x).pointerEvents }));
  return { rect: [r.x, r.y, r.width, r.height], hit: hit && (hit.id || hit.className), chain, overlays };
});
console.log(JSON.stringify(d, null, 1));
await b.close();
