import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const WANT = ['刘凤鸣','卢铮','董雯珺','王法起','田昊冉','李悠然','张旭光','宋雨阳'];
const b = await chromium.launch({ channel:'msedge', headless:true });

async function check(url, tag, offline){
  const ctx = await b.newContext({ viewport:{width:390,height:844} });
  const p = await ctx.newPage();
  const errs=[];
  p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
  p.on('console',m=>{ if(m.type()==='error') errs.push('CONSOLE '+m.text().slice(0,160)); });
  if(offline){
    await p.route('**/.cloud/**', r=>r.abort());
    await p.route('**/cloudbase*', r=>r.abort());
  }
  await p.goto(url,{waitUntil:'load',timeout:90000});
  await p.waitForFunction(()=>window.ALL&&window.ALL.length>1000,{timeout:60000});
  await p.waitForTimeout(5000);
  const o = await p.evaluate(w=>{
    const names=new Set(window.ALL.map(c=>c.name));
    const ztq=window.ALL.find(c=>c.name==='张天奇');
    const mask=document.querySelector('.mask');
    return {
      n:window.ALL.length,
      codex:(typeof CODEX_ALL!=='undefined'&&CODEX_ALL)?CODEX_ALL.length:'?',
      found:w.filter(n=>names.has(n)),
      missing:w.filter(n=>!names.has(n)),
      ztq:ztq?ztq.rare:null,
      maskZ:mask?getComputedStyle(mask).zIndex:null,
      capyCss:!!document.getElementById('capy-css'),
      capyJs:!!document.getElementById('capy-js'),
      bridge:typeof window.__XS_CAPY__==='object'
    };
  },WANT);
  console.log(tag, JSON.stringify(o));
  console.log(tag+'_ERRS', JSON.stringify(errs.slice(0,8)));
  await ctx.close();
  return o;
}
const r1=await check('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/xiangsheng-single.html','SINGLE_OFF',true);
const r2=await check('http://127.0.0.1:4195/index.html','MULTI_ON',false);
const r3=await check('http://127.0.0.1:4195/index.html','MULTI_OFF',true);
console.log('SUMMARY', JSON.stringify({
  single:r1.found.length+'/8', multiOn:r2.found.length+'/8', multiOff:r3.found.length+'/8',
  ztq:[r1.ztq,r2.ztq,r3.ztq], maskZ:[r1.maskZ,r2.maskZ,r3.maskZ],
  capy:[r1.capyCss&&r1.capyJs,r2.capyCss&&r2.capyJs,r3.capyCss&&r3.capyJs]
}));
await b.close();
