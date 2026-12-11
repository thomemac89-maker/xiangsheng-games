/* 服务端 xs_leaderboard_v2 换过定义后，线上老前端四个榜是否仍正常（只读） */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
let pass=0,fail=0;const ok=(n,c,e)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' · '+n+(c?'':'  → '+JSON.stringify(e)))};
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.addInitScript(()=>{try{localStorage.setItem('ann_v12871','1');localStorage.setItem('xs_disc_ok','1')}catch(e){}});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e.message).slice(0,160)));
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR&_t='+Date.now(),{waitUntil:'load',timeout:180000});
await p.waitForTimeout(8000);
await p.evaluate(()=>{const m=document.getElementById('mask');if(m){m.style.display='none';m.style.pointerEvents='none'}});
const tabs=await p.evaluate(()=>{openLeaderboardForTest=null;return (typeof LB_METRICS!=='undefined')?LB_METRICS.map(x=>x.k):null});
ok('线上仍是原来的四个榜',JSON.stringify(tabs)==='["cards","total","lv","draws"]',tabs);
await p.click('#lbCircle');await p.waitForTimeout(3500);
for(const m of ['cards','total','lv','draws']){
  await p.evaluate(k=>{const b=[...document.querySelectorAll('#lbTabs [data-m]')].find(x=>x.dataset.m===k);if(b)b.click()},m);
  await p.waitForTimeout(2200);
  const t=await p.evaluate(()=>({txt:(document.getElementById('leaderboardContent')||{}).innerText||''}));
  ok('榜 '+m+' 仍能出数据',/共 \d+ 人上榜/.test(t.txt)&&/[\d,]{2,}/.test(t.txt),t.txt.slice(0,50));
}
ok('无 JS 错误',errs.length===0,errs);
console.log(`\n=== ${pass} pass / ${fail} fail ===`);
await b.close();process.exit(fail?1:0);
