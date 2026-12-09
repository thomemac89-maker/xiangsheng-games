import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
import fs from 'fs';
const URL='http://127.0.0.1:8931/index.html';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
const errors=[];
page.on('pageerror',e=>errors.push('PAGEERROR: '+e.message));
/* 预置拥有卡（含改名前后混合、照片卡、history 卡），验证详情页照片与迁移共存 */
await page.goto(URL);await page.waitForTimeout(400);
await page.evaluate(()=>{
  localStorage.setItem('xs_cards_v4',JSON.stringify({lv:9,exp:50,got:{'actor:常贵田':3,'actor:康云飞':1,'actor:钱城':2,'history-1':1,'duo:马驰·康云飞':1,'actor:皮克斯':1},draws:30,seen:true}));
  const orig=localStorage.setItem.bind(localStorage);localStorage.setItem=(k,v)=>{if(k==='xs_cards_v4')return;orig(k,v)};
});
await page.reload();await page.waitForTimeout(1400);

const shot=async(name)=>{await page.screenshot({path:name});console.log('SHOT',name)};

/* 1. 图鉴搜索 常贵田 → 详情页照片 */
await page.evaluate(()=>document.getElementById('codexBtn').click());
await page.waitForTimeout(400);
await page.evaluate(()=>{const s=document.getElementById('codexSearch');s.value='常贵田';s.dispatchEvent(new Event('input'))});
await page.waitForTimeout(300);
await page.evaluate(()=>{const cell=[...document.querySelectorAll('#codexList .cell')].find(x=>x.textContent.includes('常贵田'));if(cell)cell.click()});
await page.waitForTimeout(500);
const art=await page.evaluate(()=>{const img=document.querySelector('#detailSheet .card-art img');return img?{src:img.src.slice(0,30),ok:img.complete&&img.naturalWidth>0}:'NO IMG'});
console.log('常贵田详情图:',JSON.stringify(art));
await shot('v918_changguidian.png');
await page.evaluate(()=>{document.querySelector('#detailSheet .closeBtn')?.click()});

/* 2. history 卡照片（朱绍文天桥献艺） */
await page.evaluate(()=>{const s=document.getElementById('codexSearch');s.value='朱绍文天桥';s.dispatchEvent(new Event('input'))});
await page.waitForTimeout(300);
await page.evaluate(()=>{const cell=[...document.querySelectorAll('#codexList .cell')].find(x=>x.textContent.includes('朱绍文天桥'));if(cell)cell.click()});
await page.waitForTimeout(500);
const art2=await page.evaluate(()=>{const img=document.querySelector('#detailSheet .card-art img');return img?{ok:img.complete&&img.naturalWidth>0}:'NO IMG'});
console.log('朱绍文事件卡图:',JSON.stringify(art2));
await shot('v918_history.png');
await page.evaluate(()=>{document.querySelector('#detailSheet .closeBtn')?.click()});

/* 3. 改名后钱城在图鉴可搜索、显示 R */
await page.evaluate(()=>{const s=document.getElementById('codexSearch');s.value='钱城';s.dispatchEvent(new Event('input'))});
await page.waitForTimeout(300);
const q=await page.evaluate(()=>{const cells=[...document.querySelectorAll('#codexList .cell')].map(x=>x.textContent.replace(/\s+/g,' ').slice(0,40));return cells});
console.log('搜索钱城:',JSON.stringify(q.slice(0,5)));
await shot('v918_qiancheng.png');
console.log('ERRORS:',errors.length?errors:'none');
await browser.close();
