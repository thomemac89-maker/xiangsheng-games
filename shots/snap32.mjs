import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/xiangsheng-single.html';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
await page.goto(URL);await page.waitForTimeout(1500);
await page.evaluate(()=>{document.getElementById('mask')&&document.getElementById('mask').classList.add('hidden')});
// ① 玩法面板滚到云端存档区
await page.evaluate(()=>{
  const btn=[...document.querySelectorAll('.navBtn,#ruleBtn,.btnGold')].find(b=>/玩法/.test(b.textContent))||document.querySelector('[onclick*="ruleSheet"]');
  btn&&btn.click();
});
await page.waitForTimeout(500);
await page.evaluate(()=>{
  document.getElementById('cloudCodeInput').scrollIntoView({block:'center'});
  document.getElementById('cloudCodeInput').value='';
});
await page.waitForTimeout(300);
await page.screenshot({path:'v915-cloud.png'});
// ② 崔津箔详情页（图集+封面）
await page.evaluate(async()=>{
  document.querySelector('.sheet.on .closeBtn')?.click();
  save.got['actor:崔津箔']=2;save.got['actor:郭德纲']=37;persistNow();
  document.getElementById('codexBtn').click();
  const s=document.getElementById('codexSearch');s.value='崔津箔';s.dispatchEvent(new Event('input'));
});
await page.waitForTimeout(600);
await page.evaluate(async()=>{document.querySelector('#grid .cell:not(.locked)').click();await new Promise(r=>setTimeout(r,600))});
await page.screenshot({path:'v915-album.png'});
// ③ 边框：郭德纲 brd5 大卡
await page.evaluate(async()=>{
  // 关详情，搜索郭德纲
  document.querySelector('#detailSheet .dtClose')?.click();
  const s=document.getElementById('codexSearch');s.value='郭德纲';s.dispatchEvent(new Event('input'));
});
await page.waitForTimeout(600);
await page.evaluate(async()=>{const c=document.querySelector('#grid .cell.brd5:not(.locked)');c.click();await new Promise(r=>setTimeout(r,600))});
await page.screenshot({path:'v915-brd5.png'});
// 拉黑+朱绍文截图
await page.evaluate(async()=>{document.querySelector('#detailSheet .dtClose')?.click();save.got['actor:朱绍文']=1;persistNow();const s2=document.getElementById('codexSearch');s2.value='朱绍文';s2.dispatchEvent(new Event('input'))});
await page.waitForTimeout(600);
await page.evaluate(async()=>{document.querySelector('#grid .cell:not(.locked)').click();await new Promise(r=>setTimeout(r,600))});
await page.screenshot({path:'v916-zsw.png'});
await browser.close();console.log('shots done');
