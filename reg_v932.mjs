/* v9.32 回归：扣蔓/余额/50连/审查站照片/无照片模式 */
import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const BASE = process.env.XS_BASE || 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const ADMIN_URL = BASE + (BASE.includes('?') ? '&' : '?') + 'admin=1#admin';
const SAVE={lv:5,exp:120,man:50000,draws:42,seen:true,packs:{classic:60},ach:{},got:{},quick:false,noPhoto:false};
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.addInitScript(s=>{localStorage.setItem('xs_cards_v4',s);localStorage.setItem('ann_v932','1');localStorage.setItem('ann_v933','1');localStorage.setItem('ann_v936','1')},JSON.stringify(SAVE));
const p=await ctx.newPage();
const errs=[];
p.on('pageerror',e=>errs.push('PE: '+String(e).slice(0,220)));
p.on('console',m=>{if(m.type()==='error')errs.push('CE: '+m.text().slice(0,150))});
await p.goto(BASE,{waitUntil:'load',timeout:30000});
await p.waitForTimeout(1500);
let pass=0,fail=0;
const chk=(n,c)=>{if(c){pass++;console.log('✅ '+n)}else{fail++;console.log('❌ '+n)}};

// 1. 扣蔓三处一致
await p.evaluate(()=>document.getElementById('shopBtn').click());
await p.waitForTimeout(300);
for(let i=0;i<5;i++){await p.evaluate(()=>{const x=[...document.querySelectorAll('#shopList .buyBtn')].find(b=>!/蔓不足|已售/.test(b.textContent));if(x)x.click()});await p.waitForTimeout(240)}
const buy=await p.evaluate(()=>({man:save.man,ui1:document.getElementById('manNum').textContent,ui2:document.getElementById('manNum2').textContent,ui3:document.getElementById('manNum3').textContent,disk:JSON.parse(localStorage.getItem('xs_cards_v4')||'{}').man}));
chk('连续5次买包扣蔓且三处余额一致 '+JSON.stringify(buy), buy.man===buy.disk&&+buy.ui1===buy.man&&+buy.ui2===buy.man&&+buy.ui3===buy.man&&buy.man<50000);
await p.evaluate(()=>document.querySelector('#shopSheet .closeBtn').click());
await p.waitForTimeout(200);

// 2. 价格与五十连
const price=await p.evaluate(()=>({shopTen:SHOP_PRICE.ten,selTen:SELECT_PRICE.ten,sel50:SELECT_50.classic}));
chk('十连涨价 货架'+price.shopTen+' 自选'+price.selTen, price.shopTen===170&&price.selTen===1200);
chk('经典包五十连价 '+price.sel50, price.sel50===6000);
await p.evaluate(()=>{document.getElementById('shopBtn').click();document.getElementById('buyCardBtn').click()});
await p.waitForTimeout(300);
const b50=await p.evaluate(()=>[...document.querySelectorAll('#buyCardList .b50')].map(b=>b.textContent));
chk('自选页 ×50 按钮 '+JSON.stringify(b50), b50.some(x=>x.includes('6000')));
await p.evaluate(()=>{document.querySelectorAll('#buyCardSheet .closeBtn')[0].click();document.querySelector('#shopSheet .closeBtn').click()});
await p.waitForTimeout(200);
await p.evaluate(()=>startOpen('classic',50));
await p.waitForTimeout(300);
const cc=await p.evaluate(()=>curCount);
chk('startOpen 支持 50 连 curCount='+cc, cc===50);
await p.evaluate(()=>document.getElementById('opClose').click());
await p.waitForTimeout(200);

// 3. 无照片模式
const noPin=await p.evaluate(()=>{
  const older=ALL.find(c=>c.type==='actor'&&/清|民国/.test(c.data[1])&&coverImg(c));
  const modern=ALL.find(c=>c.type==='actor'&&c.data[1]==='当代'&&coverImg(c));
  document.getElementById('noPhotoBtn').click();
  return {older:older&&older.name,modern:modern&&modern.name,oldImg:older?!!coverImg(older):null,modernImg:modern?!!coverImg(modern):null,on:save.noPhoto};
});
chk('无照片模式只留老先生 '+JSON.stringify(noPin), noPin.on&&noPin.oldImg===true&&noPin.modernImg===false);
await p.evaluate(()=>document.getElementById('codexBtn').click());
await p.waitForTimeout(500);
const cells=await p.evaluate(()=>{
  const cs=[...document.querySelectorAll('#grid .cell')];
  return {total:cs.length,imgs:cs.filter(c=>c.querySelector('img')).length,names:cs.filter(c=>c.querySelector('.nm')).length};
});
chk('图鉴无照片模式：无图片有名帖 '+JSON.stringify(cells), cells.imgs===0&&cells.names>0);
await p.evaluate(()=>{document.querySelector('#codexSheet .closeBtn').click();document.getElementById('noPhotoBtn').click()});
await p.waitForTimeout(300);

// 4. 审查站手机排版 + 照片编辑器
await p.goto(ADMIN_URL,{waitUntil:'load',timeout:30000});
await p.waitForTimeout(1200);
await p.fill('#aKey','jiachi2026');
await p.click('#aKeyBtn');
await p.waitForTimeout(600);
await p.evaluate(()=>{document.querySelector('.aTab[data-p="photo"]').click()});
await p.waitForTimeout(400);
const pick=await p.evaluate(()=>{const cs=[...document.querySelectorAll('#aPhotoBody .aPick')];const c=cs.find(x=>x.querySelector('img'))||cs[0];if(!c)return false;c.click();return true});
await p.waitForTimeout(500);
const pe=await p.evaluate(()=>({
  grid:!!document.getElementById('peGrid'),
  hero:!!document.getElementById('peHeroImg'),
  up:document.querySelectorAll('#aPhotoBody .peUp').length,
  down:document.querySelectorAll('#aPhotoBody .peDown').length,
  rep:document.querySelectorAll('#aPhotoBody .peRep').length,
  tiles:document.querySelectorAll('#aPhotoBody .peTile').length,
  overflow:document.documentElement.scrollWidth>window.innerWidth+2
}));
chk('审查站照片编辑器网格+上移下移+替换 '+JSON.stringify(pe), pe.grid&&pe.up>0&&pe.down>0&&pe.rep>0&&!pe.overflow);
if(pe.tiles>1){
  const before=await p.evaluate(()=>document.querySelector('#aPhotoBody .peHeroTag').textContent);
  await p.evaluate(()=>document.querySelector('#aPhotoBody .peDown').click());
  await p.waitForTimeout(200);
  const after=await p.evaluate(()=>({tag:document.querySelector('#aPhotoBody .peHeroTag').textContent,cover:document.querySelector('#aPhotoBody .peTile.cover')?.dataset.i}));
  chk('下移按钮生效 '+before+' → '+JSON.stringify(after), after.cover==='1'||before!==after.tag);
}
await p.screenshot({path:'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/admin_mobile_v932.png'});

console.log('errs:',errs.length?errs.slice(0,8):'0 ✅');
console.log(`RESULT: ${pass} pass / ${fail} fail`);
await b.close();
