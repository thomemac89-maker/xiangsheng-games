import { createRequire } from 'module';
import fs from 'fs';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel:'msedge', headless:true });
const p = await b.newPage({viewport:{width:390,height:844}});
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:90000});
await p.waitForFunction(()=>typeof cloud!=='undefined'&&cloud&&cloud.database&&cloud.database.rpc,{timeout:60000});
// 审查站需要登录态，这里只取公开能拿的；用 rpc 直接查 feedback 需要 reviewer
const out = await p.evaluate(async()=>{
  const r=await cloud.database.rpc('xs_ov_all_v2');
  return {ok:!r.error,n:Array.isArray(r.data)?r.data.length:-1,json:JSON.stringify(r.data||[])};
});
fs.writeFileSync('_ov_live.json',out.json,'utf8');
console.log('ov rows',out.n,'err',out.ok);
await b.close();
