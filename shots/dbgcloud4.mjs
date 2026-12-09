import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const BASE='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage();
page.on('pageerror',e=>console.log('[err]',e.message.slice(0,180)));
await page.goto(BASE);await page.waitForTimeout(2500);
const st1=await page.evaluate(()=>({hash:location.hash,gate:!document.getElementById('aGate').classList.contains('ahidden')}));
console.log('进入前:',JSON.stringify(st1));
await page.fill('#aKey','jiachi2026');
await page.click('#aKeyBtn');
await page.waitForTimeout(300);
const st2=await page.evaluate(()=>({gate:!document.getElementById('aGate').classList.contains('ahidden'),main:!document.getElementById('aMain').classList.contains('ahidden'),stat:document.getElementById('aCloudStat').textContent}));
console.log('点击后:',JSON.stringify(st2));
const st3=await page.evaluate(async()=>{
  try{await aCloudLoad();return {stat:document.getElementById('aCloudStat').textContent,rows:lastCloudRows.length}}
  catch(e){return {throw:String(e).slice(0,200)}}
});
console.log('手动 aCloudLoad:',JSON.stringify(st3));
await browser.close();
