import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const base='C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/';
const b = await chromium.launch({ channel:'msedge', headless:true });
const ctx = await b.newContext({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:2 });
const p = await ctx.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:90000});
await p.waitForTimeout(7000);
const diag=await p.evaluate(()=>({title:document.title,all:typeof window.ALL,allLen:window.ALL&&window.ALL.length,sync:typeof window.XS_LIN_SYNC,cloud:typeof window.cloud,body:(document.body.innerText||'').slice(0,120)}));
console.log('DIAG',JSON.stringify(diag));
if(!diag.sync){console.log('ERRS',JSON.stringify(errs));await b.close();process.exit(1)}
const st=await p.evaluate(async()=>{
  const before=(LIN_EDGES||[]).length;
  await linLoad(true);
  const after=(LIN_EDGES||[]).length;
  const confirmed=(LIN_EDGES||[]).filter(e=>e.status==='confirmed').length;
  const withParent=(LIN_EDGES||[]).filter(e=>e.parent_key&&e.parent_key.indexOf(':')>0).length;
  return {before,after,confirmed,withParent,t:LIN_T,sample:(LIN_EDGES||[]).slice(0,2)};
});
console.log('LIN',JSON.stringify(st,null,1));
await p.evaluate(()=>{
  document.querySelectorAll('.mask').forEach(m=>m.classList.remove('on'));
  const el=document.getElementById('mask');if(el){el.classList.remove('on');el.style.display='none'}
  const an=document.getElementById('annMask');if(an)an.style.display='none';
  document.querySelectorAll('.notice').forEach(n=>{const m=n.closest('.mask')||n;m.classList.remove('on');m.style.display='none'});
});
// 找一张有师承的 actor 卡，打开详情
const picked=await p.evaluate(()=>{
  const e=(LIN_EDGES||[]).find(x=>x.status==='confirmed'&&x.child_key.indexOf('actor:')===0);
  const c=e&&window.ALL.find(x=>x.key===e.child_key);
  if(!c)return null;
  save=save||{};save.got=save.got||{};save.got[c.key]=1;
  if(typeof showDetail==='function')showDetail(c,[c]);
  return {key:c.key,name:c.name,parent:e.parent_key,rel:e.rel};
});
await p.waitForTimeout(1500);
const slot=await p.evaluate(()=>{const s=document.querySelector('.linSlot');return s?{text:s.innerText.slice(0,300),h:Math.round(s.getBoundingClientRect().height)}:null});
console.log('PICK',JSON.stringify(picked),'SLOT',JSON.stringify(slot));
await p.screenshot({path:'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/verify_live_detail.png'});
console.log('ERRS',JSON.stringify(errs));
await b.close();
