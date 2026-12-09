import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/preview_swap_v1262.html',{waitUntil:'load'});
await p.waitForTimeout(500);
console.log('errs',JSON.stringify(errs));
console.log('title',await p.title());
await p.screenshot({path:'shots/_pv_mjr1.png'});
// 念招换：选卡→投入→模拟匹配
await p.click('#mjrPick');await p.waitForTimeout(300);
await p.click('#pkList [data-k]:first-child');await p.waitForTimeout(300);
await p.click('#mjrPut');await p.waitForTimeout(300);
await p.screenshot({path:'shots/_pv_mjr2.png'});
await p.click('#mjrSim');await p.waitForTimeout(300);
await p.screenshot({path:'shots/_pv_mjr3.png'});
// 切大厅
await p.click('[data-tab="hall"]');await p.waitForTimeout(300);
await p.screenshot({path:'shots/_pv_hall1.png'});
await b.close();
console.log('done');
