import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const URL='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin';
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844}});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,180)));
await p.addInitScript(()=>{try{localStorage.setItem('ann_v12490','1')}catch(e){}});
await p.goto(URL,{waitUntil:'load',timeout:90000});
await p.waitForTimeout(3500);
// 打开审查站内嵌谱系
await p.evaluate(()=>{const b=document.getElementById('aTreeBtn');if(b)b.click()});
await p.waitForTimeout(4000);
const fr=p.frames().find(f=>f.url().includes('lineage.html'));
console.log('IFRAME_FOUND',!!fr, fr&&fr.url().slice(0,90));
if(fr){
  await fr.evaluate(()=>{window.__m='actor:测试师父甲';const o=cloud.database.rpc.bind(cloud.database);cloud.database.rpc=async(n,a)=>n==='xs_lin_graph_v1'?{data:[{id:990001,parent_key:window.__m,child_key:'actor:沈春和',rel:'shicheng',status:'confirmed',yes:1,note:''}]}:o(n,a)});
  await fr.evaluate(async()=>{await refresh(true)});
  const before=await fr.evaluate(()=>{const e=EDGES.find(x=>x.child_key==='actor:沈春和');return {n:EDGES.length,p:e&&e.parent_key}});
  await p.evaluate(()=>XS_LIN_SYNC.notify('probe-admin-save'));
  await p.waitForTimeout(4500);
  const after=await fr.evaluate(()=>{const e=EDGES.find(x=>x.child_key==='actor:沈春和');return {n:EDGES.length,p:e&&e.parent_key}});
  console.log('IFRAME_BEFORE',JSON.stringify(before));
  console.log('IFRAME_AFTER ',JSON.stringify(after));
  console.log('IFRAME_CHANGED',before.p!==after.p,'hasLinRefresh',await fr.evaluate(()=>typeof window.linRefresh));
}
console.log('ERRS',JSON.stringify(errs.slice(0,3)));
await b.close();
