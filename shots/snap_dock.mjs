import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const errs=[];
// 手机竖屏（模拟微信）
const m=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
m.on('pageerror',e=>errs.push(String(e)));
await m.goto('https://xiangsheng-cards.app.workbuddy.host/lineage.html?sharecode=DGZL52ZCWR');
await m.evaluate(()=>localStorage.setItem('lin_pass','1'));
await m.reload();await m.waitForTimeout(3200);
const dock=await m.evaluate(()=>({dockShown:getComputedStyle(document.querySelector('.dock')).display!=='none',zoomHidden:getComputedStyle(document.querySelector('.zoom')).display==='none',tipAboveDock:document.querySelector('.tipbar').getBoundingClientRect().bottom<=document.querySelector('.dock').getBoundingClientRect().top+2}));
console.log('DOCK',JSON.stringify(dock));
// 双击空白 → 放大；再双击 → 回全貌
await m.evaluate(()=>document.getElementById('detailMask').classList.remove('on'));
await m.touchscreen.tap(24,320);await m.waitForTimeout(120);await m.touchscreen.tap(24,320);await m.waitForTimeout(600);
const z1=await m.evaluate(()=>+scale.toFixed(2));
await m.touchscreen.tap(24,320);await m.waitForTimeout(120);await m.touchscreen.tap(24,320);await m.waitForTimeout(600);
const z2=await m.evaluate(()=>+scale.toFixed(2));
console.log('DBLTAP',z1,'->',z2);
// dock 按钮功能
await m.tap('#dloc');await m.waitForTimeout(300);
const z3=await m.evaluate(()=>({scale:+scale.toFixed(2),zhuCentered:Math.abs(document.querySelector('.node.root').getBoundingClientRect().left+52-innerWidth/2)<60}));
console.log('DOCK_HOME',JSON.stringify(z3));
await m.screenshot({path:'lin_v3_mobile_dock.png'});
// 缩放后线贴合（手机）
await m.evaluate(()=>zoomAt(1.8,innerWidth/2,innerHeight/2));await m.waitForTimeout(250);
const fit=await m.evaluate(()=>{
  const e=EDGES.find(x=>x.child_key==='actor:阿彦涛');
  const n=nodeEl('actor:阿彦涛').getBoundingClientRect();
  const l=pathEls[e.id].line.getBoundingClientRect();
  return {gapToNode:Math.round(n.left-l.right),scale:+scale.toFixed(2)};
});
console.log('LINE_FIT',JSON.stringify(fit));
await m.screenshot({path:'lin_v3_mobile_zoom.png'});
console.log('ERRS',errs.length,errs.slice(0,5));
await b.close();
