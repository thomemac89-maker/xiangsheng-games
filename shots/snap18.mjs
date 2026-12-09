import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage();
const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.goto(URL);await page.waitForTimeout(900);
// 1) SDK 加载与 cloud 初始化
const r1=await page.evaluate(()=>({sdk:!!window.WorkBuddyCloud,cloud:!!cloud}));
console.log('SDK/cloud:',JSON.stringify(r1));
// 2) 申卡查重：输入已有人物
await page.evaluate(()=>{save.seen=true;document.getElementById('mask').classList.add('hidden');document.getElementById('addBtn').onclick()});
await page.fill('#addName','马三立');
await page.fill('#addMsg','测试查重');
await page.click('#addSubmit');
await page.waitForTimeout(800);
const t1=await page.evaluate(()=>document.getElementById('toast').textContent);
console.log('查重已收录提示:',t1);
// 3) 提交新人到云端（file:// 下若被 Origin 拦截则验证回退逻辑）
await page.fill('#addName','__测试人物__');
await page.fill('#addMsg','云端连通性测试');
await page.click('#addSubmit');
await page.waitForTimeout(1800);
const t2=await page.evaluate(()=>document.getElementById('toast').textContent);
const sheetClosed=await page.evaluate(()=>!document.getElementById('addSheet').classList.contains('on'));
console.log('云端提交(file://):',t2,'| 弹层关闭:',sheetClosed);
console.log('JS错误:',errs.length?errs.join(';'):'无');
await browser.close();
