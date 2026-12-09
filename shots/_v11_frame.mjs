// v11 holo3d+frame 外挂层验收：SSR+ 增强 / SSR- 保持 / 4款相框 / 特效联动 / 零报错
import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium }=req('playwright-core');
let PASS=0,FAIL=0;const chk=(n,v,i)=>{console.log((v?'✓':'✗')+' '+n+(i?'  ['+i+']':''));v?PASS++:FAIL++};
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
p.on('console',m=>{if(m.type()==='error')errs.push('console:'+m.text().slice(0,120))});
const BASE=process.env.BASE||'http://127.0.0.1:4186/index.html';
await p.goto(BASE,{waitUntil:'load',timeout:45000});
await p.waitForTimeout(3000);
// 外挂层存在
const layer=await p.evaluate(()=>({css:!!document.getElementById('holo3d-css'),js:!!document.getElementById('holo3d-js')}));
chk('holo3d 外挂层已注入',layer.css&&layer.js);
// 打开一张 SSR 带照片卡的详情
const st=await p.evaluate(async()=>{
  const c=ALL.find(x=>x.rare==='SSR'&&cardText(x).img)||ALL.find(x=>x.rare==='SSR');
  window.__v11card=c;
  DETAIL_CTX=[c];DETAIL_IDX=0;renderDetail();
  document.getElementById('detailSheet').classList.add('on');
  return {key:c.key,rare:c.rare,name:c.name,img:!!cardText(c).img};
});
await p.waitForTimeout(1800);
const holo=await p.evaluate(()=>{
  const art=document.querySelector('#detailBody .card-face .card-art');
  if(!art)return {art:false};
  return {art:true,rare:art.getAttribute('data-rare'),frame:art.getAttribute('data-frame'),hasHolo:art.classList.contains('has-holo'),pCanvas:!!art.querySelector('canvas.p-holo')};
});
chk('SSR 详情卡面带 data-rare/frame',holo.art&&holo.rare==='SSR'&&holo.frame!==undefined,JSON.stringify(holo));
chk('SSR 卡生成 3D 光栅 canvas',holo.hasHolo&&holo.pCanvas,JSON.stringify(holo));
// 切相框：塞 localStorage 后重渲染，看 data-frame 是否变化
const frame=await p.evaluate(()=>{
  const c=window.__v11card;
  saveFrame[c.key]={owned:['gilded_vine'],frame:'gilded_vine'};framePersist();
  renderDetail();
  const art=document.querySelector('#detailBody .card-face .card-art');
  return {frame:art&&art.getAttribute('data-frame')};
});
chk('相框佩戴后 data-frame 更新',frame.frame==='gilded_vine',JSON.stringify(frame));
await p.waitForTimeout(600);
// 相框面板 4 款 + tab
const panel=await p.evaluate(()=>{
  const c=window.__v11card;fxTab='frame';openFxPanel(c);
  const fr=[...document.querySelectorAll('#fxBody [data-framebuy]')].map(x=>x.dataset.framebuy);
  const tabs=[...document.querySelectorAll('#fxBody [data-tab]')].map(x=>x.textContent);
  document.getElementById('fxSheet').classList.remove('on');
  return {fr,tabs};
});
chk('相框面板含 4 款',panel.fr.length===4,panel.fr.join(','));
chk('面板有特效/相框两 tab',panel.tabs.join('/')==='特效/相框',panel.tabs.join('/'));
// SSR- 卡不做增强
const low=await p.evaluate(async()=>{
  const c=ALL.find(x=>x.rare==='R'&&cardText(x).img)||ALL.find(x=>x.rare==='R');
  DETAIL_CTX=[c];DETAIL_IDX=0;renderDetail();
  await new Promise(r=>setTimeout(r,800));
  const art=document.querySelector('#detailBody .card-face .card-art');
  return {rare:c.rare,hasHolo:art&&art.classList.contains('has-holo'),pCanvas:!!(art&&art.querySelector('canvas.p-holo'))};
});
chk('SSR- 卡不生成光栅 canvas',!low.hasHolo&&!low.pCanvas,JSON.stringify(low));
chk('全程零报错',errs.length===0,errs.slice(0,3).join(' | '));
console.log(`\nv11 相框验收：${PASS} 通过 / ${FAIL} 失败`);
await b.close();process.exit(FAIL?1:0);
