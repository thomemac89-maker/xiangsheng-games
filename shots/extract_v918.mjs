import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
import fs from 'fs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html';
const IDS=[45,72,74,79,80,84,86,89,90,91,92,93,97,100,101,102];
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage();
await page.goto(URL);await page.waitForTimeout(1500);
const r=await page.evaluate(async(ids)=>{
  try{
    const {data,error}=await cloud.database.from('xs_feedback').select('id,payload').in('id',ids);
    return {data,error};
  }catch(e){return {throw:String(e)}}
},IDS);
await browser.close();
if(r.throw){console.log('THROW',r.throw);process.exit(1)}
if(r.error){console.log('ERR',JSON.stringify(r.error));process.exit(1)}
const got=new Set((r.data||[]).map(x=>x.id));
for(const id of IDS){
  if(!got.has(id)){console.log(id,'MISSING');continue}
  const img=(r.data.find(x=>x.id===id)||{}).payload?.img;
  if(!img||!img.startsWith('data:image')){console.log(id,'NO IMG');continue}
  fs.writeFileSync('fb_'+id+'.txt',img);
  console.log(id,'OK',img.length,img.slice(5,30));
}
