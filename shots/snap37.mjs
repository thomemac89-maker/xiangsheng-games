import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/xiangsheng-single.html';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
await page.goto(URL);await page.waitForTimeout(1500);
await page.evaluate(()=>{document.getElementById('mask')&&document.getElementById('mask').classList.add('hidden')});
// ① 商店（品质星 + ×10 按钮）
await page.evaluate(()=>{save.man=9999;save.shop=null;persistNow()});
await page.evaluate(()=>{document.getElementById('shopBtn')?.click()});
await page.waitForTimeout(400);
await page.screenshot({path:'v917-shop.png'});
// ② 兑换码区（玩法面板底部）
await page.evaluate(async()=>{
  document.querySelector('.sheet.on .closeBtn')?.click();
  document.getElementById('ruleBtn').click();
  await new Promise(r=>setTimeout(r,300));
  document.getElementById('redeemInput').scrollIntoView({block:'center'});
});
await page.waitForTimeout(300);
await page.screenshot({path:'v917-redeem.png'});
// ③ 图鉴黑卡匿名
await page.evaluate(async()=>{
  document.querySelector('.sheet.on .closeBtn')?.click();
  save.got['actor:郭德纲']=2;save.blacklist=['actor:郭德纲'];persistNow();
  document.getElementById('codexBtn').click();
  const s=document.getElementById('codexSearch');s.value='郭德纲';s.dispatchEvent(new Event('input'));
});
await page.waitForTimeout(500);
await page.screenshot({path:'v917-blacked.png'});
await browser.close();console.log('done');
