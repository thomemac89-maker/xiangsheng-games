import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const b = await chromium.launch({ channel:'msedge', headless:true });
const ctx = await b.newContext({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true });
const p = await ctx.newPage();
const rec=[];
p.on('response', async r=>{
  const u=r.url(); if(!u.includes('/.cloud/'))return;
  let len=0; try{const buf=await r.body();len=buf.length}catch(e){}
  rec.push({u:u.split('/.cloud/')[1].slice(0,90), s:r.status(), kb:Math.round(len/1024)});
});
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:90000});
await p.waitForTimeout(9000);
let total=0; rec.forEach(x=>total+=x.kb);
console.log(JSON.stringify(rec,null,1));
console.log('TOTAL_KB',total,'REQS',rec.length);
await b.close();
