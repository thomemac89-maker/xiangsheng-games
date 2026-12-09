import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});

// A) 主页：横幅隐藏 + 长按 logo 出密码框 + 正确口令跳转
const p=await b.newPage({viewport:{width:420,height:860}});
const errs=[];p.on('pageerror',e=>errs.push(String(e)));
await p.goto('http://localhost:8791/index.html');
await p.waitForTimeout(1800);
await p.evaluate(()=>document.getElementById('mask').classList.add('hidden'));
const hidden=await p.evaluate(()=>({entryHidden:getComputedStyle(document.getElementById('lineageEntry')).display==='none',pwOpen:document.getElementById('pwMask').classList.contains('on')}));
console.log('HOME',JSON.stringify(hidden));
// 长按 brand 1.7s
const bb=await p.evaluate(()=>{const r=document.querySelector('.brand').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}});
await p.mouse.move(bb.x,bb.y);await p.mouse.down();await p.waitForTimeout(1750);await p.mouse.up();
const pwOpen=await p.evaluate(()=>document.getElementById('pwMask').classList.contains('on'));
console.log('LONGPRESS',pwOpen);
// 错误口令
await p.fill('#pwInput','wrong');await p.click('#pwOk');await p.waitForTimeout(150);
const wrong=await p.evaluate(()=>({err:document.getElementById('pwErr').textContent,still:document.getElementById('pwMask').classList.contains('on')}));
console.log('WRONG',JSON.stringify(wrong));
// 正确口令
await p.fill('#pwInput','jizhidejichi');await p.click('#pwOk');
await p.waitForTimeout(3200);
const jumped=await p.evaluate(()=>({url:location.pathname,gateOff:document.getElementById('gate').classList.contains('off'),nodes:document.querySelectorAll('.node').length,pass:localStorage.getItem('lin_pass')}));
console.log('JUMP',JSON.stringify(jumped));
await p.screenshot({path:'gate_home_flow.png'});

// B) 全新页面：直接输网址，无密码 → 门挡住；输对 → 放行
const q=await b.newPage({viewport:{width:1280,height:860}});
q.on('pageerror',e=>errs.push('Q:'+String(e)));
await q.goto('http://localhost:8791/lineage.html');
await q.waitForTimeout(1200);
const gateOn=await q.evaluate(()=>({gateVisible:getComputedStyle(document.getElementById('gate')).display!=='none',nodes:document.querySelectorAll('.node').length}));
console.log('DIRECT_GATE',JSON.stringify(gateOn));
await q.screenshot({path:'gate_direct.png'});
await q.fill('#gateInput','jizhidejichi');await q.click('#gateOk');
await q.waitForTimeout(3000);
const passed=await q.evaluate(()=>({gateOff:document.getElementById('gate').classList.contains('off'),nodes:document.querySelectorAll('.node').length,edges:EDGES.length}));
console.log('DIRECT_PASS',JSON.stringify(passed));

console.log('ERRS',errs.length,errs.slice(0,5));
await b.close();
