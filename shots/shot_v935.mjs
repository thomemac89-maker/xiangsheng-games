import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=req('playwright-core');
const BASE='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:430,height:900}});
// 测试服：解锁神卡+特效，看特效面板
await p.goto(BASE+'&beta=1',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(1800);
// 关闭可能弹出的更新公告 / 免责声明等首屏弹窗
for(let i=0;i<5;i++){
  await p.evaluate(()=>{
    const ids=['annOk','disclaimOk','discOk','dutyOk'];
    for(const id of ids){const b=document.getElementById(id);if(b&&b.offsetParent!==null){b.click();return true}}
    // 兜底：点任何可见的确认按钮
    const bs=[...document.querySelectorAll('button')].filter(x=>x.offsetParent!==null&&/知道|已阅读|同意|确定|进入|继续/.test(x.textContent));
    if(bs.length)bs[0].click();
    return false;
  });
  await p.waitForTimeout(250);
}
await p.evaluate(()=>{
  const sh=ALL.find(c=>c.rare==='SH');save.got[sh.key]=1;
  const c=ALL.find(x=>x.rare==='SSR'&&x.type==='actor')||ALL[0];
  save.got[c.key]=10;save.man=9999;
  openFxPanel(c);
});
await p.waitForTimeout(400);
await p.screenshot({path:'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/v935_fxpanel.png'});
console.log('特效面板截图 OK');
await b.close();
})();
