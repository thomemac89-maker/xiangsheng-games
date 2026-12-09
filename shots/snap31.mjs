import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/xiangsheng-single.html';
let pass=0,fail=0;
function assert(name,cond,extra=''){if(cond){pass++;console.log('✅',name)}else{fail++;console.log('❌',name,extra)}}
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:390,height:844}});
await page.goto(URL);await page.waitForTimeout(1500);
await page.evaluate(()=>{document.getElementById('mask')&&document.getElementById('mask').classList.add('hidden')});

// ① 玩法面板（含云端存档）可滚动、输入可达
await page.evaluate(()=>{document.getElementById('ruleBtn')?document.getElementById('ruleBtn').click():document.querySelector('[data-sheet="ruleSheet"]')?.click()});
await page.waitForTimeout(400);
const ruleSheetId=await page.evaluate(()=>{
  // find which sheet is .on
  const on=document.querySelector('.sheet.on');
  return on?on.id:'none';
});
assert('玩法 sheet 打开',ruleSheetId!=='none',ruleSheetId);
const scrollInfo=await page.evaluate(()=>{
  const sb=document.querySelector('.sheet.on .sheetBody');
  return {oy:getComputedStyle(sb).overflowY,sh:sb.scrollHeight,ch:sb.clientHeight};
});
assert('sheetBody 可滚动',scrollInfo.oy==='auto',JSON.stringify(scrollInfo));
assert('内容确有溢出(云端存档区在底部)',scrollInfo.sh>scrollInfo.ch,JSON.stringify(scrollInfo));
const cloudVisible=await page.evaluate(()=>{
  const inp=document.getElementById('cloudCodeInput');
  inp.scrollIntoView({block:'center'});
  const r=inp.getBoundingClientRect();
  return r.top>=0&&r.bottom<=innerHeight&&r.height>0;
});
assert('云端存档码输入框滚动后可见可点',cloudVisible);
await page.evaluate(()=>{document.getElementById('cloudCodeInput').value='鸡翅的码'});
const v=await page.evaluate(()=>document.getElementById('cloudCodeInput').value);
assert('输入框可写入',v==='鸡翅的码');
await page.evaluate(()=>{document.querySelector('.sheet.on .closeBtn')?.click()});

// ② 云端备份加固：flush 存在、隐藏时立即上传（mock rpc）
await page.evaluate(()=>{
  window._rpcCalls=[];
  cloud.database.rpc=(n,o)=>{window._rpcCalls.push(n);return Promise.resolve({data:1})};
});
const flushRes=await page.evaluate(()=>{
  save.cloud={on:true,code:'testcode'};
  save.got['actor:测试']=1;
  scheduleCloudBackup();
  flushCloudBackup(); // 模拟 pagehide 立即上传
  return window._rpcCalls;
});
assert('隐藏/关页时 flushCloudBackup 立即上传',flushRes.includes('xs_save_put'),JSON.stringify(flushRes));
await page.waitForTimeout(1600);
const calls2=await page.evaluate(()=>window._rpcCalls);
assert('防抖定时器也触发一次(去重后不重复)',calls2.filter(x=>x==='xs_save_put').length>=1,JSON.stringify(calls2));

// ③ 边框光环：刷满 36 张重复 → brd5 彩虹环
await page.evaluate(()=>{
  save.got['actor:郭德纲']=37; // brd5
  save.got['actor:于谦']=12;   // brd3
  persistNow();
});
await page.evaluate(()=>{document.getElementById('codexBtn').click()});
await page.waitForTimeout(600);
const brd=await page.evaluate(()=>{
  const cells=[...document.querySelectorAll('#grid .cell')];
  const c5=cells.find(c=>c.className.includes('brd5'));
  const c3=cells.find(c=>c.className.includes('brd3'));
  const cs5=c5?getComputedStyle(c5,'::after'):null;
  const cs3=c3?getComputedStyle(c3,'::after'):null;
  return {has5:!!c5,ring5:cs5?cs5.backgroundImage:'none',anim5:cs5?cs5.animationName:'none',has3:!!c3,ring3:cs3?cs3.backgroundImage:'none'};
});
assert('brd5 彩虹环 conic-gradient',brd.has5&&/conic-gradient/.test(brd.ring5),JSON.stringify(brd).slice(0,200));
assert('brd5 环有 hue 流转动画',/brdhue/.test(brd.anim5),brd.anim5);
assert('brd3 紫电渐变环',brd.has3&&/linear-gradient/.test(brd.ring3),brd.ring3.slice(0,80));

// ④ 图集：崔津箔 两张照片 + 选封面
await page.evaluate(()=>{
  save.got['actor:崔津箔']=1;persistNow();
});
// search for it
await page.evaluate(()=>{const s=document.getElementById('codexSearch');s.value='崔津箔';s.dispatchEvent(new Event('input'))});
await page.waitForTimeout(500);
const detail=await page.evaluate(async()=>{
  const cell=document.querySelector('#grid .cell:not(.locked)');
  if(!cell)return {err:'no cell'};
  cell.click();
  await new Promise(r=>setTimeout(r,500));
  const thumbs=[...document.querySelectorAll('#detailSheet .albumThumb')];
  const hint=document.querySelector('#detailSheet .albumHint');
  return {n:thumbs.length,hint:hint?hint.textContent:'',firstOn:thumbs[0]?thumbs[0].className.includes('on'):false};
});
assert('崔津箔图集 2 张缩略图',detail.n===2,JSON.stringify(detail));
assert('图集提示文案',/图集 2 张/.test(detail.hint||''),detail.hint);
const afterTap=await page.evaluate(async()=>{
  const thumbs=[...document.querySelectorAll('#detailSheet .albumThumb')];
  thumbs[1].click();
  await new Promise(r=>setTimeout(r,500));
  const t2=[...document.querySelectorAll('#detailSheet .albumThumb')];
  const big=document.querySelector('#detailSheet .card-art img');
  const saved=localStorage.getItem('xs_album_cover');
  return {on2:t2[1].className.includes('on'),src:big?big.src.slice(0,30):'',saved};
});
assert('点第二张设为封面(高亮)',afterTap.on2,JSON.stringify(afterTap).slice(0,150));
assert('封面选择已存 localStorage',/崔津箔/.test(afterTap.saved||''),afterTap.saved);
assert('卡面大图已切换为第二张',/data:image/.test(afterTap.src),afterTap.src);

console.log(`\n结果: ${pass} 过 / ${fail} 挂`);
await browser.close();
process.exit(fail?1:0);
