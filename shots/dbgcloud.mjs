import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage();
page.on('console',m=>console.log('[console]',m.type(),m.text().slice(0,200)));
await page.goto(URL);await page.waitForTimeout(800);
const r=await page.evaluate(async()=>{
  try{
    const {data,error}=await cloud.database.rpc('xs_list',{p_secret:'jiachi2026'});
    return {ok:1,data:JSON.stringify(data)?.slice(0,200),error:JSON.stringify(error)?.slice(0,300)};
  }catch(e){return {throw:String(e).slice(0,300)}}
});
console.log('xs_list:',JSON.stringify(r).slice(0,600));
const r2=await page.evaluate(async()=>{
  try{
    const {data,error}=await cloud.database.from('xs_feedback').select('id,kind,target,status').limit(3);
    return {data:JSON.stringify(data)?.slice(0,200),error:JSON.stringify(error)?.slice(0,300)};
  }catch(e){return {throw:String(e).slice(0,300)}}
});
console.log('select:',JSON.stringify(r2).slice(0,600));
await browser.close();
