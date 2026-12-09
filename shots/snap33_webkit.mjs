import { webkit } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/xiangsheng-single.html';
const browser=await webkit.launch({headless:true,executablePath:'C:/Users/12464/AppData/Local/ms-playwright/webkit-2388/Playwright.exe'});
const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const page=await ctx.newPage();
const errs=[];
page.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
page.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE: '+m.text().slice(0,150))});
await page.goto(URL);await page.waitForTimeout(2000);
console.log('--- JS errors on load:',errs.length?errs:'none');
// 玩法 sheet 打开 + 云端区滚动可达
await page.evaluate(()=>{document.getElementById('mask')&&document.getElementById('mask').classList.add('hidden')});
const openRes=await page.evaluate(()=>{
  const b=[...document.querySelectorAll('button,.navBtn,div')].find(x=>x.id==='ruleBtn');
  if(b){b.click();return 'ruleBtn clicked'}
  return 'ruleBtn NOT FOUND';
});
console.log('--- open rule sheet:',openRes);
await page.waitForTimeout(400);
const sheetInfo=await page.evaluate(()=>{
  const on=document.querySelector('.sheet.on');
  if(!on)return {err:'no sheet on'};
  const sb=on.querySelector('.sheetBody');
  const inp=document.getElementById('cloudCodeInput');
  inp.scrollIntoView({block:'center'});
  const r=inp.getBoundingClientRect();
  return {id:on.id,oy:getComputedStyle(sb).overflowY,inpVisible:r.top>=0&&r.bottom<=innerHeight,inpH:r.height};
});
console.log('--- sheet:',JSON.stringify(sheetInfo));
// 模拟云备份按钮点击（mock rpc 记录调用）
const rpcRes=await page.evaluate(async()=>{
  window._calls=[];
  cloud.database.rpc=(n,o)=>{window._calls.push(n);return Promise.resolve({data:1})};
  document.getElementById('cloudCodeInput').value='鸡翅测试码';
  document.getElementById('cloudSaveBtn').click();
  await new Promise(r=>setTimeout(r,400));
  return {calls:window._calls,cloud:save.cloud,stat:document.getElementById('cloudSaveStat').textContent.slice(0,40)};
});
console.log('--- cloud save:',JSON.stringify(rpcRes));
// 勘误提交
const fixRes=await page.evaluate(async()=>{
  document.querySelector('.sheet.on .closeBtn')?.click();
  // open fix sheet via card detail? directly trigger submit path pieces
  const ta=document.getElementById('fixMsg');
  return {hasFix:!!ta,disabled:ta?ta.disabled:null};
});
console.log('--- fix form exists:',JSON.stringify(fixRes));
console.log('--- JS errors total:',errs.length?errs:'none');
await browser.close();
