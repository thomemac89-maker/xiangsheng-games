import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const errs=[];
const BASE='https://xiangsheng-cards.app.workbuddy.host';

// 主页：横幅隐藏 + 长按 logo
const p=await b.newPage({viewport:{width:420,height:860}});
p.on('pageerror',e=>errs.push('H:'+String(e)));
await p.goto(BASE+'/?sharecode=DGZL52ZCWR');
await p.waitForTimeout(2500);
await p.evaluate(()=>document.getElementById('mask')&&document.getElementById('mask').classList.add('hidden'));
const home=await p.evaluate(()=>({entryHidden:getComputedStyle(document.getElementById('lineageEntry')).display==='none',hasPw:!!document.getElementById('pwMask')}));
const bb=await p.evaluate(()=>{const r=document.querySelector('.brand').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}});
await p.mouse.move(bb.x,bb.y);await p.mouse.down();await p.waitForTimeout(1700);await p.mouse.up();
const pw=await p.evaluate(()=>document.getElementById('pwMask').classList.contains('on'));
console.log('HOME',JSON.stringify(home),'LONGPRESS',pw);

// 谱系页直连：门挡住 → 输对 → 画布
const q=await b.newPage({viewport:{width:1280,height:860}});
q.on('pageerror',e=>errs.push('L:'+String(e)));
await q.goto(BASE+'/lineage.html?sharecode=DGZL52ZCWR');
await q.waitForTimeout(2500);
const before=await q.evaluate(()=>({gate:getComputedStyle(document.getElementById('gate')).display!=='none',nodes:document.querySelectorAll('.node').length}));
await q.screenshot({path:'gate_live_gate.png'});
await q.fill('#gateInput','jizhidejichi');await q.click('#gateOk');
await q.waitForTimeout(3500);
const after=await q.evaluate(()=>({gateOff:document.getElementById('gate').classList.contains('off'),nodes:document.querySelectorAll('.node').length,edges:EDGES.length,paths:document.querySelectorAll('.edge-line').length,cloud:!!cloud,ayi:EDGES.find(e=>e.child_key==='actor:阿彦涛')?.rel}));
await q.screenshot({path:'gate_live_canvas.png'});
console.log('LINEAGE_BEFORE',JSON.stringify(before));
console.log('LINEAGE_AFTER',JSON.stringify(after));
console.log('ERRS',errs.length,errs.slice(0,5));
await b.close();
