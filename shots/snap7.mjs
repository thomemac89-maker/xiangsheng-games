import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await (await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2})).newPage();
const errs=[];page.on('pageerror',e=>errs.push(e.message));
page.on('console',m=>{if(m.type()==='error')errs.push('CON '+m.text())});
async function passMask(){
  const vis=await page.evaluate(()=>!document.getElementById('mask').classList.contains('hidden'));
  if(vis)await page.click('#okBtn');
  await page.waitForTimeout(200);
}

// 场景1：升到第 5 级 → 里程碑赠礼（10经典+1~3特殊）；第30级 → 黄金卡包
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html',{waitUntil:'networkidle'});
await passMask();
const r1=await page.evaluate(()=>{
  const before={...save.packs};
  while(save.lv<5){save.exp+=expNeed(save.lv);addExp(0)} // 升到 5 级
  const r={lv:save.lv,classicGain:save.packs.classic-(before.classic||0),golden:save.packs.golden||0};
  while(save.lv<30){save.exp+=expNeed(save.lv);addExp(0)} // 升到 30 级
  r.lv2=save.lv;r.golden2=save.packs.golden||0;
  r.dialogOn=document.getElementById('lvDialog').classList.contains('on');
  return r;
});
console.log('场景1 里程碑:',JSON.stringify(r1));
await page.evaluate(()=>{document.getElementById('lvDialog').classList.remove('on')});

// 场景2：黄金卡包必出 SSR/UR
await page.evaluate(()=>{save.packs.golden=5;persist()});
await page.click('#shopBtn');await page.waitForTimeout(400);
await page.screenshot({path:'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/v7-shop.png'});
await page.keyboard.press('Escape');
await page.evaluate(()=>{document.querySelectorAll('.sheet').forEach(s=>s.classList.remove('on'))});
await page.click('[data-open="golden"]');
await page.click('#pack3d',{force:true});
await page.waitForTimeout(900);
const r2=await page.evaluate(()=>document.querySelector('.rareChip')?.textContent);
await page.click('#opClose3',{force:true});
console.log('场景2 黄金包出卡稀有度:',r2,'（应为SSR/UR）');

// 场景3：时间赠礼——把 lastTimeGift 拨回 16 分钟前 → 商城出现待领取
await page.evaluate(()=>{save.lastTimeGift=Date.now()-16*60*1000;save.pending=null;persist()});
await page.click('#shopBtn');await page.waitForTimeout(500);
const r3=await page.evaluate(()=>{
  const b=document.getElementById('claimBtn');
  return {claimVisible:!!b,text:document.querySelector('#giftClaim .cc-l')?.textContent.replace(/<br>/g,' ')};
});
console.log('场景3 时间赠礼出现:',JSON.stringify(r3));
await page.click('#claimBtn');
await page.waitForTimeout(300);
const r3b=await page.evaluate(()=>({classic:save.packs.classic,pending:save.pending?1:0,
  cd:document.getElementById('giftCd')?.textContent}));
console.log('场景3 领取后:',JSON.stringify(r3b));
await page.screenshot({path:'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/v7-shop-claimed.png'});

// 场景4：新增演员与图鉴计数
await page.evaluate(()=>{document.querySelectorAll('.sheet').forEach(s=>s.classList.remove('on'))});
await page.click('#codexBtn');await page.waitForTimeout(700);
const r4=await page.evaluate(()=>({total:TOTAL,hasNew:!!ACTORS.find(a=>a[0]==='贫有本')&&!!ACTORS.find(a=>a[0]==='张鹤伦')&&!!ACTORS.find(a=>a[0]==='崔曙光')}));
console.log('场景4 图鉴:',JSON.stringify(r4));
await page.screenshot({path:'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/v7-codex.png'});

console.log('JS错误:',errs.length?errs:'无');
await browser.close();
