/* dump 卡池 key/name/rare/type/cover 供预览 UI 用真实数据 */
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();
await p.goto(URL,{waitUntil:'load',timeout:120000});await p.waitForTimeout(7000);
const cards=await p.evaluate(()=>ALL.map(c=>({key:c.key,name:c.name,rare:c.rare,type:c.type,img:(typeof coverImg==='function'?coverImg(c):null)})));
await b.close();
fs.writeFileSync('shots/_cards_full.json',JSON.stringify(cards));
const SRPLUS=['SR','SSR','UR','X','ZR','H','SH','SX'];
const hi=cards.filter(c=>SRPLUS.includes(c.rare));
console.log('总卡',cards.length,'SR+卡',hi.length);
console.log('示例SR+:',hi.slice(0,5).map(c=>c.name+'('+c.rare+')').join(', '));
