import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:1200,height:820}});
const errs=[];p.on('pageerror',e=>errs.push(String(e)));
// 1) 主页入口
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR');
await p.waitForTimeout(2200);
const entry=await p.evaluate(()=>{const e=document.getElementById('lineageEntry');return {exists:!!e,text:e?e.textContent.replace(/\s+/g,' ').trim():'',href:location.origin+'/lineage.html'+location.search}});
console.log('ENTRY',JSON.stringify(entry));
// 2) 谱系页线上
await p.goto('https://xiangsheng-cards.app.workbuddy.host/lineage.html?sharecode=DGZL52ZCWR');
await p.waitForTimeout(3200);
const r=await p.evaluate(()=>({edges:EDGES.length,nodes:document.querySelectorAll('.node').length,paths:document.querySelectorAll('#links path').length,root:!!document.querySelector('.node.root'),cloud:!!cloud,scale:+scale.toFixed(2),names:[...document.querySelectorAll('.node .cap')].map(e=>e.textContent)}));
console.log('LIVE',JSON.stringify(r));
console.log('ERRS',errs.length,errs.slice(0,4));
await p.screenshot({path:'lineage_live.png'});
await b.close();
