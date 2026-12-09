import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();
await p.goto('http://127.0.0.1:4220/index.html?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:120000});
await p.waitForTimeout(6000);
const r=await p.evaluate(async()=>{
  const t=await cloud.database.rpc('xs_hall_take_v1',{p_code:'swape2eb',p_id:3,p_my_key:'actor:丁广泉',p_nick:'乙'});
  return {hasError:!!(t&&t.error),msg:t&&t.error?String(t.error.message||t.error).slice(0,50):null,data:t&&t.data};
});
console.log('DUP',JSON.stringify(r));
await b.close();
process.exit(r.hasError?0:1);
