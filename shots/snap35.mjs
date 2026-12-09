import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/xiangsheng-single.html';
let pass=0,fail=0;
function assert(name,cond,extra=''){if(cond){pass++;console.log('✅',name)}else{fail++;console.log('❌',name,extra)}}
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:390,height:844}});
const dialogs=[];
page.on('dialog',async d=>{dialogs.push(d.message().slice(0,40));await d.accept()});
await page.goto(URL);await page.waitForTimeout(1500);
await page.evaluate(()=>{document.getElementById('mask')&&document.getElementById('mask').classList.add('hidden')});

// 拥有崔津箔并拉黑（长按 = mouse down 600ms）
await page.evaluate(()=>{save.got['actor:崔津箔']=1;save.got['actor:郭德纲']=1;persistNow()});
await page.evaluate(()=>{document.getElementById('codexBtn').click()});
await page.waitForTimeout(500);
await page.evaluate(()=>{const s=document.getElementById('codexSearch');s.value='崔津箔';s.dispatchEvent(new Event('input'))});
await page.waitForTimeout(400);
const cellBox=await page.evaluate(()=>{const c=document.querySelector('#grid .cell:not(.locked)');const r=c.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+20}});
await page.mouse.move(cellBox.x,cellBox.y);await page.mouse.down();
await page.waitForTimeout(700);await page.mouse.up();
await page.waitForTimeout(400);
const bl=await page.evaluate(()=>({list:save.blacklist,chip:document.getElementById('blChip').textContent,dims:document.querySelector('#grid .cell.blacked')?1:0}));
assert('长按触发拉黑确认',dialogs.some(d=>/拉黑/.test(d)),dialogs.join('|'));
assert('save.blacklist 已记录',bl.list.includes('actor:崔津箔'),JSON.stringify(bl.list));
assert('拉黑计数 🚫 1/5',bl.chip==='🚫 1/5',bl.chip);
assert('图鉴格子变灰(blacked)',bl.dims===1);

// 拉黑后不再抽到：统计 200 次模拟
const drawn=await page.evaluate(()=>{
  const p={pool:'mixed',tier:1};let hit=0;
  for(let i=0;i<200;i++){const c=drawCard(p);if(c.key==='actor:崔津箔')hit++}
  return hit;
});
assert('拉黑后 200 抽零命中',drawn===0,'命中'+drawn);

// 上限 5
const maxRes=await page.evaluate(async()=>{
  save.blacklist=[];const keys=['actor:郭德纲','actor:于谦','actor:赵旭','actor:羽修','actor:李九春'];
  for(const k of keys){save.got[k]=1;const c=ALL.find(x=>x.key===k);save.blacklist.push(k)}
  persistNow();renderBlChip();
  const c=ALL.find(x=>x.key==='actor:李寅飞');save.got[c.key]=1;
  toggleBlack(c); // 第6张应被拒
  return {n:save.blacklist.length,chip:document.getElementById('blChip').textContent};
});
assert('上限 5 张拒绝第 6 张',maxRes.n===5&&maxRes.chip==='🚫 5/5',JSON.stringify(maxRes));

// 解除拉黑
await page.evaluate(()=>{save.blacklist=['actor:崔津箔'];persistNow();renderBlChip();buildGrid()});
dialogs.length=0;
await page.waitForTimeout(300);
const cellBox2=await page.evaluate(()=>{const c=document.querySelector('#grid .cell.blacked');const r=c.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+20}});
await page.mouse.move(cellBox2.x,cellBox2.y);await page.mouse.down();
await page.waitForTimeout(700);await page.mouse.up();
await page.waitForTimeout(400);
const un=await page.evaluate(()=>({list:save.blacklist}));
assert('长按灰卡解除拉黑',un.list.length===0,JSON.stringify(un.list));

// 角标分离：cnt 左上 brdTag 右上
await page.evaluate(()=>{const s=document.getElementById('codexSearch');s.value='';s.dispatchEvent(new Event('input'));save.got['actor:郭德纲']=12;persistNow();buildGrid()});
await page.waitForTimeout(300);
const pos=await page.evaluate(()=>{
  const c=[...document.querySelectorAll('#grid .cell')].find(x=>x.className.includes('brd'));
  const cnt=c.querySelector('.cnt'),tag=c.querySelector('.brdTag');
  if(!cnt||!tag)return {err:'missing'};
  return {cntX:Math.round(cnt.getBoundingClientRect().x),tagX:Math.round(tag.getBoundingClientRect().x),cw:c.getBoundingClientRect().width};
});
assert('数量角标(左上)与阶位角标(右上)分离',pos.cntX<pos.tagX&&pos.tagX-pos.cntX>pos.cw*0.6,JSON.stringify(pos));

// 朱绍文新图（雕像）
const zsw=await page.evaluate(()=>{const k=IMG['Zhu Shaowen.jpg'];return k&&k.startsWith('data:image/jpeg')&&k.length>100000});
assert('朱绍文换为雕像新图',zsw===true,String(zsw));

console.log(`\n结果: ${pass} 过 / ${fail} 挂`);
await browser.close();
process.exit(fail?1:0);
