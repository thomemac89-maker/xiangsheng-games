import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=req('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await (await b.newContext()).newPage();
await p.goto('http://127.0.0.1:4181/index.html',{waitUntil:'load'});
await p.waitForTimeout(2000);
const n=await p.evaluate(async()=>{
  const {data}=await cloud.database.from('xs_battle').select('*');
  let del=0;
  for(const r of (data||[])){await cloud.database.from('xs_battle').delete().eq('id',r.id);del++}
  return {total:(data||[]).length,del};
});
console.log('cleaned',JSON.stringify(n));
await b.close();
