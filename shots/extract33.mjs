import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
import fs from 'fs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage();
await page.goto(URL);await page.waitForTimeout(1200);
const r=await page.evaluate(async()=>{
  try{
    const {data,error}=await cloud.database.from('xs_feedback').select('id,payload').in('id',[33]);
    return {ok:1,data,error};
  }catch(e){return {throw:String(e)}}
});
await browser.close();
if(r.throw){console.log('THROW',r.throw);process.exit(1)}
if(r.error){console.log('ERR',JSON.stringify(r.error));process.exit(1)}
const row=r.data?.[0];
const img=row?.payload?.img;
if(!img||!img.startsWith('data:image')){console.log('NO IMG',JSON.stringify(row).slice(0,200));process.exit(1)}
fs.writeFileSync('jianbing_img.txt',img);
console.log('OK img length',img.length, img.slice(0,40));
