import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/xiangsheng-single.html';
let pass=0,fail=0;
function assert(name,cond,extra=''){if(cond){pass++;console.log('✅',name)}else{fail++;console.log('❌',name,extra)}}
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:390,height:844}});
const dialogs=[];
page.on('dialog',async d=>{dialogs.push(d.message().slice(0,30));await d.accept()});
await page.goto(URL);await page.waitForTimeout(1500);
await page.evaluate(()=>{document.getElementById('mask')&&document.getElementById('mask').classList.add('hidden')});

// ① 兑换码
const r1=await page.evaluate(async()=>{
  document.getElementById('ruleBtn').click();
  await new Promise(r=>setTimeout(r,300));
  const inp=document.getElementById('redeemInput');inp.scrollIntoView({block:'center'});
  // 无效码
  inp.value='wrongcode';document.getElementById('redeemBtn').click();
  const invalid=!save.got['actor:后天也不能努力'];
  // 正确码（小写输入）
  inp.value='kilukiya';document.getElementById('redeemBtn').click();
  const granted=save.got['actor:后天也不能努力']===1;
  // 重复使用
  inp.value='KILUKIYA';document.getElementById('redeemBtn').click();
  const noDup=save.got['actor:后天也不能努力']===1&&save.redeemed.KILUKIYA===true;
  return {invalid,granted,noDup};
});
assert('无效码拒绝',r1.invalid);
assert('KILUKIYA(大小写不敏感)兑换成功',r1.granted);
assert('重复兑换拒绝',r1.noDup,JSON.stringify(r1));
// 兑换后图鉴可见
await page.evaluate(async()=>{document.querySelector('.sheet.on .closeBtn')?.click();document.getElementById('codexBtn').click();const s=document.getElementById('codexSearch');s.value='后天';s.dispatchEvent(new Event('input'))});
await page.waitForTimeout(400);
const vis=await page.evaluate(()=>[...document.querySelectorAll('#grid .cell:not(.locked) .nm')].map(n=>n.textContent));
assert('兑换后图鉴可见该卡',vis.includes('后天也不能努力'),JSON.stringify(vis));
// 抽卡池 300 抽零命中（兑换后虽拥有也不入池）
const drawn=await page.evaluate(()=>{let h=0;for(let i=0;i<300;i++){if(drawCard({pool:'mixed',tier:1}).key==='actor:后天也不能努力')h++}return h});
assert('专属卡 300 抽零命中',drawn===0,'命中'+drawn);
// CODEX_ALL 排除（重铸不要求）
const codex=await page.evaluate(()=>({inCodex:CODEX_ALL.some(c=>c.key==='actor:后天也不能努力')}));
assert('重铸集齐不要求兑换卡',codex.inCodex===false,JSON.stringify(codex));
// 老档删除：清掉 redeemed 模拟老玩家 → 重载后卡消失
await page.evaluate(()=>{localStorage.setItem('xs_cards_v4',JSON.stringify({lv:3,got:{'actor:后天也不能努力':2},draws:5,man:0,packs:{classic:2},blacklist:[],ach:{}}))});
await page.reload();await page.waitForTimeout(1500);
const afterLoad=await page.evaluate(()=>({has:!!save.got['actor:后天也不能努力'],others:!save.got['actor:张三禄']}));
assert('老档中该卡自动删除',afterLoad.has===false,JSON.stringify(afterLoad));
await page.evaluate(()=>{document.getElementById('mask')&&document.getElementById('mask').classList.add('hidden')});

// ② 黑卡完全匿名（换郭德纲）
await page.evaluate(()=>{save.got['actor:郭德纲']=2;save.blacklist=['actor:郭德纲'];persistNow()});
await page.evaluate(()=>{document.getElementById('codexBtn').click();const s=document.getElementById('codexSearch');s.value='';s.dispatchEvent(new Event('input'))});
await page.waitForTimeout(500);
const blk=await page.evaluate(()=>{
  const c=[...document.querySelectorAll('#grid .cell.blacked')][0];
  if(!c)return {err:'no blacked cell'};
  return {nm:c.querySelector('.nm').textContent,img:!!c.querySelector('img'),html:c.innerHTML};
});
assert('黑卡显示「已屏蔽」不显人名',blk.nm==='已屏蔽',JSON.stringify(blk).slice(0,120));
assert('黑卡不显示照片',blk.img===false);

// ③ 商店：10 份库存 + 品质 + ×10 批量
await page.evaluate(()=>{save.man=100000;save.shop=null});
await page.evaluate(()=>{document.querySelector('.sheet.on .closeBtn')?.click();document.getElementById('shopBtn')?.click()||document.querySelector('[id*=shop]')?.click()});
await page.waitForTimeout(400);
const shop=await page.evaluate(()=>({items:save.shop.map(x=>({id:x.id,stock:x.stock,tier:x.tier}))}));
assert('商店 3 个上架各 10 份库存+随机品质',shop.items.length===3&&shop.items.every(x=>x.stock===10&&x.tier>=1&&x.tier<=5),JSON.stringify(shop.items));
const buyRes=await page.evaluate(()=>{
  const it=save.shop[0];const before=save.packs[it.id]||0;
  buyPack(it.id,60,10);
  return {stock:it.stock,got:(save.packs[it.id]||0)-before,tiers:(save.packTiers[it.id]||[]).length,man:save.man};
});
assert('×10 批量购买成功',buyRes.stock===0&&buyRes.got===10&&buyRes.tiers===10,JSON.stringify(buyRes));
const sold=await page.evaluate(()=>({btn:document.body.innerHTML.includes('已售'),allSoldUI:document.getElementById('refreshBtn').textContent}));
assert('买空后显示已售',sold.btn===true,JSON.stringify(sold).slice(0,80));

// ④ 品质抽卡
const tierRes=await page.evaluate(()=>{
  const t=[];for(let i=0;i<200;i++)t.push(packTierOf('work'));
  save.packTiers.work=[3,4];
  const a=packTierOf('work'),b=packTierOf('work'),c=packTierOf('work');
  return {rollRange:t.every(x=>x>=1&&x<=5),storedFirst:[a,b,c].join('')};
});
assert('品质随机 1~5',tierRes.rollRange,tierRes.rollRange);
assert('购入批次品质优先消耗(4,3先出)',tierRes.storedFirst.slice(0,2)==='43',tierRes.storedFirst);

// ⑤ 库存品质星显示
const stars=await page.evaluate(()=>{
  save.packTiers={work:[2,5]};save.packs.work=2;
  const el=document.createElement('div');
  return packStars('work');
});
assert('混合品质显示 ★2~5',stars==='★2~5',stars);

console.log(`\n结果: ${pass} 过 / ${fail} 挂`);
await browser.close();
process.exit(fail?1:0);
