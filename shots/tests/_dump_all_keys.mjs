/* 从线上页面读出当前卡池全部 key + 稀有度，落盘供构造存档用 */
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL = 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const b = await chromium.launch({channel:'msedge', headless:true});
const ctx = await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p = await ctx.newPage();
await p.goto(URL,{waitUntil:'load',timeout:120000});
await p.waitForTimeout(7000);
const cards = await p.evaluate(() => ALL.map(c=>({key:c.key,type:c.type,rare:c.rare,hidden:!!c.hidden,hardest:!!c.hardest})));
await b.close();
fs.writeFileSync('shots/_all_keys.json', JSON.stringify(cards));
const byType={}, byRare={}, hid=[];
for(const c of cards){byType[c.type]=(byType[c.type]||0)+1;byRare[c.rare]=(byRare[c.rare]||0)+1;if(c.hidden||c.rare==='H')hid.push(c.key)}
console.log('总数',cards.length);
console.log('按类型',JSON.stringify(byType));
console.log('按稀有度',JSON.stringify(byRare));
console.log('隐藏/SX 数',hid.length,'sx:sx3在?',cards.some(c=>c.key==='sx:sx3'));
