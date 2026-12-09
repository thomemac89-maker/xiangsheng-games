import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const BASE = 'file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/index.html';
const SAVE = { lv:5, exp:120, man:3000, draws:42, seen:true, packs:{classic:5}, ach:{}, got:{} };
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport:{width:390,height:844} });
await ctx.addInitScript(s => { localStorage.setItem('xs_cards_v4', s); localStorage.setItem('ann_v930','1'); }, JSON.stringify(SAVE));
const p = await ctx.newPage();
p.on('console', m => console.log('[pg]', m.text().slice(0,120)));
p.on('pageerror', e => console.log('[PE]', String(e).slice(0,200)));
await p.goto(BASE, { waitUntil:'load', timeout:30000 });
await p.waitForTimeout(1200);
// 页面内挂探针
await p.evaluate(() => {
  window._log=[];
  const pk=document.getElementById('pack3d');
  ['pointerdown','pointermove','pointerup','pointercancel'].forEach(t=>
    pk.addEventListener(t,e=>{ if(window._log.length<40) window._log.push(t+' y='+Math.round(e.clientY)+' tear='+document.getElementById('pack3d').style.getPropertyValue('--tear')); }));
  pk.addEventListener('pack:opened',()=>window._log.push('PACK:OPENED'));
  const or=reveal; window.reveal=or; // ensure accessible
});
await p.evaluate(() => startOpen('classic',1));
await p.waitForTimeout(400);
const bb = await p.locator('#pack3d').boundingBox();
const cx = bb.x + bb.width/2, cy = bb.y + bb.height*0.75;
console.log('bb', JSON.stringify(bb), 'cy', cy);
await p.mouse.move(cx, cy);
await p.mouse.down();
for(let i=1;i<=10;i++) await p.mouse.move(cx, cy - i*16, {steps:2});
await p.mouse.up();
await p.waitForTimeout(1800);
const log = await p.evaluate(() => ({log: window._log, tear: document.getElementById('pack3d').style.getPropertyValue('--tear'), on: document.getElementById('opResult').classList.contains('on')}));
console.log(log.log.join('\n'));
console.log('tear=', log.tear, 'opResult.on=', log.on);
await b.close();
