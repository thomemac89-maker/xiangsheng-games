import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const WANT = ['刘凤鸣','卢铮','董雯珺','王法起','田昊冉','李悠然','张旭光','宋雨阳'];
const b = await chromium.launch({ channel:'msedge', headless:true });
const p = await b.newPage({viewport:{width:390,height:844}});
const errs=[];
p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
p.on('console',m=>{ if(m.type()==='error') errs.push('CONSOLE '+m.text().slice(0,160)); });
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:90000});
await p.waitForFunction(()=>window.ALL&&window.ALL.length>1000,{timeout:60000});
await p.waitForTimeout(6000);
const out = await p.evaluate((want)=>({
  n: window.ALL.length,
  ovr: (typeof OVR!=='undefined'&&OVR)?OVR.length:'?',
  found: want.map(n=>{
    const c=window.ALL.find(x=>x.name===n);
    return c?{name:n,key:c.key,rare:c.rare,type:c.type,found:true}:{name:n,found:false};
  }),
  codex: (typeof CODEX_ALL!=='undefined'&&CODEX_ALL)?CODEX_ALL.length:'?'
}),WANT);
console.log('ALL',out.n,'CODEX',out.codex,'OVR',out.ovr);
console.log('FOUND',JSON.stringify(out.found,null,1));
console.log('OK',out.found.filter(x=>x.found).length+'/'+out.found.length);
console.log('ERRS',JSON.stringify(errs.slice(0,10)));
await b.close();
