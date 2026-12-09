import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:2 });
const p = await ctx.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:60000});
await p.waitForFunction(()=>window.ALL&&window.ALL.length>100,{timeout:60000});
await p.evaluate(()=>{
  const keys=window.ALL.map(c=>c.key);
  const got={}; keys.forEach(k=>got[k]=1);
  localStorage.setItem('xs_cards_v4',JSON.stringify({lv:20,exp:0,got,man:0,chu:0,sxDry:0,packs:{classic:5},draws:50,seen:true,ach:{}}));
});
await p.reload({waitUntil:'load'});
await p.waitForTimeout(2500);
await p.evaluate(()=>{document.querySelectorAll('.mask').forEach(m=>m.classList.remove('on'));const el=document.getElementById('mask');if(el)el.style.display='none';const an=document.getElementById('annMask');if(an)an.style.display='none';document.querySelectorAll('.notice').forEach(n=>{const m=n.closest('.mask')||n;m.classList.remove('on');m.style.display='none'});});
await p.evaluate(()=>document.getElementById('codexBtn').click());
await p.waitForTimeout(1200);
const st=await p.evaluate(()=>{
  const cells=[...document.querySelectorAll('.cell')].slice(0,24);
  return cells.map(c=>{
    const nm=c.querySelector('.nm'), im=c.querySelector('.thumb img'), clin=c.querySelector('.clin');
    const cs=nm?getComputedStyle(nm):null;
    const r=nm?nm.getBoundingClientRect():null;
    let hit=null;
    if(r&&r.width){const e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);hit=e?e.className+'/'+e.tagName:null}
    return {name:nm?nm.textContent.trim():null, z:cs?cs.zIndex:null, disp:cs?cs.display:null, color:cs?cs.color:null, hasImg:!!im, imgOK:im?im.complete&&im.naturalWidth>0:false, clin:clin?clin.textContent:null, topEl:hit};
  });
});
console.log(JSON.stringify(st.slice(0,10),null,1));
console.log('count',st.length,'names',st.filter(x=>x.name&&x.name!=='未收录').length,'imgs',st.filter(x=>x.imgOK).length);
console.log('ERRS',JSON.stringify(errs));
await p.screenshot({path:'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/verify_names.png'});
await b.close();
