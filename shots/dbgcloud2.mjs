import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const BASE='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage();
page.on('console',m=>console.log('[c]',m.type(),m.text().slice(0,180)));
page.on('pageerror',e=>console.log('[err]',e.message.slice(0,180)));
page.on('requestfailed',r=>console.log('[reqfail]',r.url().slice(0,120),r.failure()?.errorText));
await page.goto(BASE);await page.waitForTimeout(2500);
const r=await page.evaluate(async()=>{
  const out={cloud:!!cloud,adminVisible:!document.getElementById('aGate').classList.contains('ahidden')};
  try{
    const t0=Date.now();
    const {data,error}=await cloud.database.rpc('xs_list',{p_secret:'jiachi2026'});
    out.rpc={ms:Date.now()-t0,n:(data||[]).length,error:JSON.stringify(error)?.slice(0,200)};
  }catch(e){out.rpc={throw:String(e).slice(0,200)}}
  return out;
});
console.log(JSON.stringify(r,null,1));
await browser.close();
