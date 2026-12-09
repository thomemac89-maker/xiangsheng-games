import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
const errors=[];
page.on('pageerror',e=>errors.push('PAGEERROR: '+e.message));
await page.goto(URL);await page.waitForTimeout(2500);
const t=await page.evaluate(()=>{
  const find=n=>ALL.find(c=>c.name===n);
  const cov=c=>coverImg(c);
  return {
    ver:document.querySelector('.sheetHead span')?.textContent||document.body.innerHTML.match(/v9\.\d+/)?.[0],
    act:ACTORS.length,total:TOTAL,
    qiancheng:!!find('钱城'),qianchengDuo:find('钱城·隋意')?.rare,
    qianchengOld:!!find('钱程'),bo:!!find('薄浩文'),boOld:!!find('薄皓文'),
    zw:find('赵伟洲·杨少华')?.rare,
    photos:{cg:!!cov(find('常贵田')),cy:!!cov(find('陈涌泉')),h1:!!cov(find('朱绍文天桥献艺')),m:!!cov(find('马驰·康云飞')),k:!!cov(find('康云飞')),p:!!cov(find('皮克斯')),g94:find('葛九四').data[5].slice(0,16)},
    newCards:[find('金紫勋'),find('关英'),find('刘超凡'),find('杜翊豪')].map(c=>c?c.rare+' '+c.data[4]:'MISS'),
    spring:SPRING.filter(x=>x[0]==='2021').map(x=>x[1]),
    migr:JSON.parse(localStorage.getItem('xs_cards_v4')||'{}').__keyver||0
  };
});
console.log(JSON.stringify(t,null,1));
await page.screenshot({path:'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/v918_live.png'});
console.log('ERRORS:',errors.length?errors.slice(0,5):'none');
await browser.close();
