import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/xiangsheng-single.html';
let pass=0,fail=0;
function assert(name,ok,extra){console.log((ok?'✅':'❌')+' '+name+(extra?' :: '+extra:''));ok?pass++:fail++}
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:390,height:844}});
page.on('pageerror',e=>console.log('[pageerror]',String(e).slice(0,150)));
await page.goto(URL);await page.waitForTimeout(1600);
await page.evaluate(()=>{const m=document.getElementById('mask');if(m)m.classList.add('hidden')});
// ---- 图鉴搜索/排序 ----
await page.evaluate(()=>document.getElementById('codexBtn').click());
assert('图鉴打开',await page.evaluate(()=>document.getElementById('codexSheet').classList.contains('on')));
assert('搜索框+排序按钮存在',await page.evaluate(()=>!!document.getElementById('codexSearch')&&!!document.getElementById('sortChip')));
// 先灌两张卡再搜索
await page.evaluate(()=>{save.got['actor:郭德纲']=1;save.got['actor:郭麒麟']=1;persist()});
await page.evaluate(()=>{const s=document.getElementById('codexSearch');s.value='郭德纲';s.dispatchEvent(new Event('input'))});
await page.waitForTimeout(500);
const vis=await page.evaluate(()=>[...document.querySelectorAll('#grid .cell:not(.locked) .nm')].map(x=>x.textContent));
const cells=await page.evaluate(()=>document.querySelectorAll('#grid .cell').length);
assert('搜索"郭德纲"命中且大幅收窄',cells>=1&&cells<50,vis.join(',')+' cells='+cells);
// 团体搜索
await page.evaluate(()=>{const s=document.getElementById('codexSearch');s.value='青曲社';s.dispatchEvent(new Event('input'))});
await page.waitForTimeout(500);
const vis2=await page.evaluate(()=>document.querySelectorAll('#grid .cell').length);
assert('搜索"青曲社"按团体命中',vis2>=1&&vis2<50,'cells='+vis2);
// 清空 + 拼音排序（需要先拥有一批卡才能看顺序，未收录卡也会排序）
await page.evaluate(()=>{const s=document.getElementById('codexSearch');s.value='';s.dispatchEvent(new Event('input'))});
await page.waitForTimeout(500);
await page.evaluate(()=>document.getElementById('sortChip').click());
await page.waitForTimeout(300);
const names=await page.evaluate(()=>[...document.querySelectorAll('#grid .cell .nm')].filter(n=>n.textContent!=='未收录').map(x=>x.textContent).slice(0,8));
assert('拼音排序开启',await page.evaluate(()=>document.getElementById('sortChip').classList.contains('on')),names.join(','));
await page.screenshot({path:'v914-codex.png'});
await page.evaluate(()=>{const b=document.querySelector('#codexSheet .closeBtn');b&&b.click()});
// ---- 边框系统：直接给测试存档灌重复卡 ----
const brd=await page.evaluate(()=>{
  const k='actor:马三立';
  save.got[k]=12;persist();
  const t=brdTier(k),n=brdNext(k);
  return {t,n};
});
assert('重复12张→紫电边框(3阶)',brd.t===3,JSON.stringify(brd));
await page.evaluate(()=>{
  const c=ALL.find(x=>x.key==='actor:马三立');showDetail(c,[c]);
});
await page.waitForTimeout(400);
const note=await page.evaluate(()=>{const el=[...document.querySelectorAll('#detailBody div')].find(d=>/边框/.test(d.textContent));return el?el.textContent:''});
assert('详情页显示边框进度',/边框「紫电」/.test(note)&&/再集/.test(note),note);
const faceBrd=await page.evaluate(()=>{const f=document.querySelector('#detailBody .card-face');return f&&f.className.includes('brd3')});
assert('卡面带紫电边框class',!!faceBrd);
await page.screenshot({path:'v914-brd.png'});
await page.evaluate(()=>$('dtClose').click());
// ---- 光效：高级卡 rareFx 注入 ----
const fx=await page.evaluate(()=>{
  const c=ALL.find(x=>x.rare==='UR');showDetail(c,[c]);
  const f=document.querySelector('#detailBody .rareFx');
  return f?f.className:'NONE';
});
assert('UR 卡带专属光效层',/rareFx fx-UR/.test(fx),fx);
const ssrfx=await page.evaluate(()=>{
  const c=ALL.find(x=>x.rare==='SSR');showDetail(c,[c]);
  const f=document.querySelector('#detailBody .rareFx');
  const zr=ALL.find(x=>x.rare==='ZR');
  const f2=document.querySelector('#detailBody');return {ssr:f?f.className:'NONE'};
});
assert('SSR 卡带金色扫光',/fx-SSR/.test(ssrfx.ssr),ssrfx.ssr);
console.log('---');console.log('PASS '+pass+' / FAIL '+fail);
await browser.close();
