import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const URL='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;const ok=(n,c,i)=>{console.log((c?'PASS':'FAIL')+' '+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();const errs=[];
p.on('pageerror',e=>errs.push(String(e).slice(0,180)));
await p.goto(URL,{waitUntil:'load',timeout:120000});
await p.waitForTimeout(8000);
const base=await p.evaluate(()=>({ver:XS_VER,cloud:!!cloud,sdk:typeof CLOUD_HAS_SDK!=='undefined'?CLOUD_HAS_SDK:null,all:ALL.length,
  tradeFn:typeof openTradePanel,pickFn:typeof openTradePick,errFn:typeof tradeErr,lbEntry:!!document.getElementById('lbTopEntry')}));
console.log('LIVE',JSON.stringify(base));
ok('线上版本=20261209g',base.ver==='20261209g',base.ver);
ok('云端与SDK正常',base.cloud===true&&base.sdk===true);
ok('换卡函数就位',base.tradeFn==='function'&&base.pickFn==='function'&&base.errFn==='function');
ok('排行榜首页入口仍在',base.lbEntry===true);

// 线上真实环境压测选卡（注入全部卡为已拥有，只在内存）
const perf=await p.evaluate(()=>{
  ALL.forEach(c=>{save.got[c.key]=1});
  window.__pk=null;
  const t0=performance.now();openTradePick(k=>{window.__pk=k});
  const cost=performance.now()-t0;
  const rows=document.querySelectorAll('#__tpList [data-k]').length;
  const el=document.getElementById('__tpSearch');
  el.value='郭';const t1=performance.now();el.dispatchEvent(new Event('input'));
  const sCost=performance.now()-t1;
  const sN=document.querySelectorAll('#__tpList [data-k]').length;
  const first=document.querySelector('#__tpList [data-k]');
  const cls=first?first.className:'';
  first.click();
  return {n:ALL.length,cost:Math.round(cost),rows,sCost:Math.round(sCost),sN,picked:window.__pk,gone:!document.getElementById('__tradePick')};
});
console.log('PERF',JSON.stringify(perf));
ok('线上选卡首屏只挂40行',perf.rows<=40&&perf.rows>0,perf.rows);
ok('线上首屏耗时<400ms',perf.cost<400,perf.cost+'ms');
ok('线上搜索耗时<300ms',perf.sCost<300,perf.sCost+'ms');
ok('线上搜索有结果',perf.sN>0,perf.sN);
ok('线上点选能回传并关闭',!!perf.picked&&perf.gone===true,perf.picked);
ok('零页面错误',errs.length===0,errs.slice(0,2));
await b.close();
console.log(fail?('FAILED '+fail):'ALL PASS');
process.exit(fail?1:0);
