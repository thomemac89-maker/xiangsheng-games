import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const BASE='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage();
page.on('pageerror',e=>console.log('[err]',e.message.slice(0,180)));
await page.goto(BASE);await page.waitForTimeout(2500);
const r=await page.evaluate(async()=>{
  const out={cloud:!!cloud};
  const t0=Date.now();
  try{
    const pr=cloud.database.rpc('xs_list',{p_secret:'jiachi2026'});
    const timer=new Promise(res=>setTimeout(()=>res('TIMEOUT-8s'),8000));
    const res=await Promise.race([pr,timer]);
    if(res==='TIMEOUT-8s'){out.rpc='HUNG';return out}
    out.rpc={ms:Date.now()-t0,n:(res.data||[]).length,error:JSON.stringify(res.error)?.slice(0,150)};
  }catch(e){out.rpc={throw:String(e).slice(0,200)}}
  return out;
});
console.log(JSON.stringify(r));
await browser.close();
