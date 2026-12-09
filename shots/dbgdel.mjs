import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const b=await chromium.launch({channel:'msedge'});
const p=await b.newPage();
p.on('console',m=>console.log('[c]',m.text().slice(0,150)));
await p.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html');
await p.waitForTimeout(1200);
const r=await p.evaluate(async()=>{
  try{
    const {data,error}=await cloud.database.from('xs_feedback').insert({kind:'corr',target:'actor:__调试__',payload:{ty:'del',n:'调试',cur:'N',msg:'调试删除理由，长度超过十个字以上。'}});
    return {ok:!error,err:error?JSON.stringify(error).slice(0,300):null,data};
  }catch(e){return {throw:String(e).slice(0,300)}}
});
console.log(JSON.stringify(r).slice(0,500));
// 再查最新
const q=await p.evaluate(async()=>{const {data}=await cloud.database.from('xs_feedback').select('id,target,payload->>ty').order('id',{ascending:false}).limit(3);return data});
console.log('latest:',JSON.stringify(q));
await b.close();
