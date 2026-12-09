import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:1280,height:860}});
p.on('pageerror',e=>console.log('PAGEERR',String(e)));
p.on('console',m=>console.log('CONSOLE',m.text()));
await p.goto('http://localhost:8791/lineage.html');
await p.waitForTimeout(2800);

// 注入探针
await p.evaluate(()=>{
  window.__log=[];
  const el=nodeEl('actor:阿彦涛');
  el.addEventListener('pointerdown',e=>window.__log.push('node down '+e.target.className),true);
  document.querySelector('.anchor.r').addEventListener('pointerdown',e=>window.__log.push('anchor down '+e.target.className),true);
  addEventListener('pointerup',e=>window.__log.push('up'),true);
});

const box=await p.evaluate(()=>{const r=nodeEl('actor:阿彦涛').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}});
await p.mouse.move(box.x,box.y);
await p.mouse.down();
await p.waitForTimeout(200);
console.log('AFTER DOWN',JSON.stringify(await p.evaluate(()=>({log:window.__log,drag:!!drag,moved:drag&&drag.moved,timer:!!pressTimer}))));
await p.waitForTimeout(650);
console.log('AFTER HOLD',JSON.stringify(await p.evaluate(()=>({log:window.__log,drag:!!drag,moved:drag&&drag.moved,longFired,radial:document.querySelectorAll('#radial .rb').length}))));
await p.mouse.up();
await p.waitForTimeout(200);

// 拉线
const link=await p.evaluate(()=>{
  const a=nodeEl('actor:沈春和').querySelector('.anchor.r').getBoundingClientRect();
  const b=nodeEl('actor:范有缘').getBoundingClientRect();
  return {ax:a.x+a.width/2,ay:a.y+a.height/2,bx:b.x+b.width/2,by:b.y+b.height/2};
});
await p.mouse.move(link.ax,link.ay);
await p.mouse.down();
console.log('LINK DOWN',JSON.stringify(await p.evaluate(()=>({log:window.__log,linking:!!linking,from:linking&&linking.from,temp:document.getElementById('tempLine').style.display}))));
await p.mouse.move(link.bx,link.by,{steps:10});
await p.mouse.up();
await p.waitForTimeout(200);
console.log('LINK UP',JSON.stringify(await p.evaluate(()=>({log:window.__log,linking:!!linking,mask:document.getElementById('linkMask').classList.contains('on')}))));
await b.close();
