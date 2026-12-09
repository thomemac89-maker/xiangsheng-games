import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
import fs from 'fs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html';
const IDS=[48,51,52,53,55,61,65,66];
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage();
await page.goto(URL);await page.waitForTimeout(1200);
const r=await page.evaluate(async(ids)=>{
  try{
    const {data,error}=await cloud.database.from('xs_feedback').select('id,payload').in('id',ids);
    return {ok:1,data,error};
  }catch(e){return {throw:String(e)}}
},IDS);
await browser.close();
if(r.throw){console.log('THROW',r.throw);process.exit(1)}
if(r.error){console.log('ERR',JSON.stringify(r.error));process.exit(1)}
for(const row of r.data||[]){
  const img=row?.payload?.img;
  if(!img||!img.startsWith('data:image')){console.log(row.id,'NO IMG');continue}
  fs.writeFileSync('fb_'+row.id+'.txt',img);
  console.log(row.id,'OK',img.length,img.slice(5,15));
}
