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
// 场景1：draws=9 时开经典包 → 第十抽必得作者卡 + 50经典包
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html',{waitUntil:'networkidle'});
await passMask();
await page.evaluate(()=>{save.draws=9;save.author10=false;save.packs={classic:1};persist()});
await page.reload({waitUntil:'networkidle'});
await passMask();
await page.click('[data-open="classic"]');
await page.click('#pack3d',{force:true});
await page.waitForTimeout(900);
const r1=await page.evaluate(()=>({
  title:document.getElementById('opResultTitle').textContent,
  author10:save.author10,classic:save.packs.classic,draws:save.draws,
  gotAuthor:Object.keys(save.got).some(k=>k.startsWith('actor-')&&ACTORS[+k.slice(6)]&&ACTORS[+k.slice(6)][0]==='机智的鸡翅'),
  rare:document.querySelector('.rareChip')?.textContent
}));
console.log('场景1 第十抽作者卡:',JSON.stringify(r1));
// 关掉升级赠包弹窗再收下
await page.waitForTimeout(700);
await page.click('#lvOk',{force:true});
await page.waitForTimeout(200);
await page.click('#opClose3');
await page.waitForTimeout(300);
await page.screenshot({path:'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/v6-author.png'});

// 场景2：所有包抽空 → 静默补10个经典包
await page.evaluate(()=>{save.packs={};persist()});
await page.reload({waitUntil:'networkidle'});
await passMask();
await page.waitForTimeout(300);
const r2=await page.evaluate(()=>save.packs);
console.log('场景2 空包静默补充:',JSON.stringify(r2));

// 场景3：图鉴锁定卡不可点开；X/ZR 分组显示
await page.click('#codexBtn');await page.waitForTimeout(600);
const r3=await page.evaluate(()=>{
  const locked=document.querySelectorAll('.cell.locked');
  const titles=[...document.querySelectorAll('.secRare .rb')].map(x=>x.textContent);
  // 点一个锁定卡
  locked[0].click();
  return {lockedCount:locked.length,titles,detailOpen:document.getElementById('detailSheet').classList.contains('on')};
});
console.log('场景3 锁定卡不可看:',JSON.stringify(r3));
await page.screenshot({path:'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/v6-codex.png'});

// 场景4：注入收集到作者卡+名票，验证照片/样式渲染与可点开
await page.evaluate(()=>{
  const i=ACTORS.findIndex(a=>a[0]==='机智的鸡翅');
  const j=ACTORS.findIndex(a=>a[0]==='小紫人');
  save.got['actor-'+i]=1;save.got['actor-'+j]=1;persist();
});
await page.reload({waitUntil:'networkidle'});
await passMask();
await page.click('#codexBtn');await page.waitForTimeout(600);
const r4=await page.evaluate(()=>{
  const cells=[...document.querySelectorAll('.cell')];
  const zr=cells.find(c=>c.querySelector('.rt')?.textContent==='ZR');
  zr?.scrollIntoView();zr?.click();
  return {zrFound:!!zr,detailOpen:document.getElementById('detailSheet').classList.contains('on'),name:document.querySelector('#detailBody .cname')?.textContent};
});
console.log('场景4 ZR卡可查看:',JSON.stringify(r4));
await page.waitForTimeout(400);
await page.screenshot({path:'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/v6-zr-detail.png'});

console.log('JS错误:',errs.length?errs:'无');
await browser.close();
