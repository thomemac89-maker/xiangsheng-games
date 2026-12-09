import { createRequire } from 'module';
const rq=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium }=rq('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:420,height:900}});
const errs=[];p.on('pageerror',e=>errs.push(String(e.message).slice(0,200)));
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR');
await p.waitForTimeout(2600);
const base=await p.evaluate(()=>({
  ver:typeof synthReady==='function',
  h:SYNTH_H.length,
  gateKeys:SYNTH_GATE_KEYS,
  guard:typeof _guardMerge==='function',
  tabs:typeof aFileToDataUrl==='function'
}));
// 全卡码 + 合成
await p.evaluate(()=>{$('redeemInput').value='JICHI2026ALL';$('redeemBtn').click()});
await p.waitForTimeout(400);
const redeemed=await p.evaluate(()=>({got:Object.keys(save.got).length,all:ALL.length,ready:synthReady(),gateHtml:synthGateHtml(ALL.find(x=>x.key==='actor:郭德纲'))}));
// 审核台
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin');
await p.waitForTimeout(900);await p.reload();await p.waitForTimeout(1600);
await p.evaluate(()=>{$('aKey').value='jiachi2026';$('aKeyBtn').click()});
await p.waitForTimeout(600);
const admin=await p.evaluate(()=>({
  tabs:[...document.querySelectorAll('.aTab')].map(x=>x.dataset.p),
  editGrid:document.querySelectorAll('#aOvAnyList .aPick').length,
  fileFn:typeof aFileToDataUrl==='function'
}));
console.log(JSON.stringify({base,redeemed,admin,errs},null,2));
await b.close();
