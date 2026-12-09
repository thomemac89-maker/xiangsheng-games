import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto('http://127.0.0.1:4190/index.html?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(1800);
// 去掉开场遮罩
await p.evaluate(()=>{document.querySelectorAll('.mask,.mask.on').forEach(m=>m.classList.remove('on','hidden'));try{document.getElementById('mask').style.display='none'}catch(e){}});
// 打开打赏面板
await p.evaluate(()=>{if(typeof rewardOpen==='function')rewardOpen();else document.getElementById('rewardSheet').classList.add('on')});
await p.waitForTimeout(400);
const st1=await p.evaluate(()=>{
  const wx=document.getElementById('rwWx'),im=wx&&wx.querySelector('img');
  return {sheetOn:document.getElementById('rewardSheet').classList.contains('on'),
    wxImg:im?{src:im.getAttribute('src'),naturalW:im.naturalWidth,naturalH:im.naturalHeight,complete:im.complete}:null,
    zoomOn:document.getElementById('rwZoom').classList.contains('on')};
});
console.log('STEP1 rewardSheet:',JSON.stringify(st1));
// 点微信码放大层
await p.evaluate(()=>document.getElementById('rwWx').click());
await p.waitForTimeout(500);
const st2=await p.evaluate(()=>{
  const box=document.getElementById('rwzImgBox'),im=box&&box.querySelector('img');
  const z=document.getElementById('rwZoom'),cs=getComputedStyle(z);
  return {zoomOn:z.classList.contains('on'),img:im?{src:im.getAttribute('src'),naturalW:im.naturalWidth,naturalH:im.naturalHeight,complete:im.complete}:null,
    backdrop:cs.backdropFilter||cs.webkitBackdropFilter,touchCallout:im?getComputedStyle(im).webkitTouchCallout:null,
    userSelect:im?getComputedStyle(im).userSelect:null};
});
console.log('STEP2 rwZoom:',JSON.stringify(st2));
// 模拟长按图片：mousedown 900ms -> mouseup
const box=await p.locator('#rwzImgBox img').boundingBox();
if(box){
  await p.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await p.mouse.down();
  await p.waitForTimeout(900);
  const mid=await p.evaluate(()=>({zoomOn:document.getElementById('rwZoom').classList.contains('on'),imgCount:document.querySelectorAll('#rwzImgBox img').length}));
  console.log('STEP3 长按中:',JSON.stringify(mid));
  await p.mouse.up();
  await p.waitForTimeout(300);
  const after=await p.evaluate(()=>({zoomOn:document.getElementById('rwZoom').classList.contains('on'),imgCount:document.querySelectorAll('#rwzImgBox img').length,sheetOn:document.getElementById('rewardSheet').classList.contains('on')}));
  console.log('STEP4 松手后:',JSON.stringify(after));
}
console.log('ERRS:',JSON.stringify(errs));
await b.close();
