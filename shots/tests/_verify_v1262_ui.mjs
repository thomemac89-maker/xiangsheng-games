/** v12.62 念招换+换卡大厅 UI 端到端：入口/面板/卡面/选卡不卡/稀有度上报 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL='http://127.0.0.1:4220/index.html?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;
const ok=(n,c,i)=>{console.log((c?'PASS ':'FAIL ')+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
  userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 15_6 like Mac OS X) AppleWebKit/605.1.15 Version/15.6 Mobile/15E148 Safari/604.1'});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto(URL,{waitUntil:'load',timeout:120000});
await p.waitForTimeout(7000);

// 基础：版本、函数就位、稀有度上报
const base=await p.evaluate(()=>({
  ver:XS_VER, cloud:!!cloud,
  mjr:typeof openMjrPanel,hall:typeof openHallPanel,
  rareFn:typeof reportCardRares,
  rareLocal:localStorage.getItem('xs_rare_ver'),
  mMjr:!!document.getElementById('mMjr'),mHall:!!document.getElementById('mHall'),
  all:ALL.length
}));
console.log('BASE',JSON.stringify(base));
ok('版本=20261209j',base.ver==='20261209j',base.ver);
ok('cloud 可用',base.cloud===true);
ok('念招换函数就位',base.mjr==='function');
ok('大厅函数就位',base.hall==='function');
ok('菜单入口在',base.mMjr&&base.mHall);
ok('稀有度上报函数就位',base.rareFn==='function');

// 注入存档码 + 测试卡（仅内存，不落云端）
await p.evaluate(()=>{
  save.cloud=save.cloud||{};save.cloud.on=true;save.cloud.code='UITESTCODE';
  save.got=save.got||{};
  const hi=ALL.filter(c=>c.rare==='SR'||c.rare==='SSR'||c.rare==='UR');
  hi.slice(0,5).forEach(c=>save.got[c.key]=2);
  const lo=ALL.filter(c=>!['SR','SSR','UR','X','ZR','H','SH','SX'].includes(c.rare));
  lo.slice(0,3).forEach(c=>save.got[c.key]=3);
});

// 直接调函数打开念招换（绕过菜单动画）
await p.evaluate(()=>openMjrPanel());
await p.waitForTimeout(600);
const mjr=await p.evaluate(()=>{
  const ui=document.getElementById('__swapUI');
  return {shown:!!ui,title:ui?ui.innerText.slice(0,60):'',
    tabs:[...document.querySelectorAll('#__swapUI [data-tab]')].map(b=>b.textContent),
    hasPick:!!document.getElementById('__mjrPick'),hasPut:!!document.getElementById('__mjrPut')};
});
console.log('MJR',JSON.stringify(mjr));
ok('念招换面板打开',mjr.shown===true);
ok('含投入/我的两个tab',mjr.tabs.length===2,mjr.tabs);
ok('选卡与投入按钮在',mjr.hasPick&&mjr.hasPut);
await p.screenshot({path:'shots/_v1262_mjr.png'});

// 选卡：测 SR+ 过滤 + 不卡顿（计时）
const pick=await p.evaluate(async()=>{
  document.getElementById('__mjrPick').click();
  await new Promise(r=>setTimeout(r,400));
  const list=document.getElementById('__tpList');
  const rows=list.querySelectorAll('[data-k]').length;
  const rareTags=[...list.querySelectorAll('[data-k]')].map(el=>{
    const k=el.getAttribute('data-k');const c=ALL.find(x=>x.key===k);return c&&c.rare;
  });
  return {rows, allSRplus:rareTags.every(r=>['SR','SSR','UR','X','ZR','H','SH','SX'].includes(r)),
    hasImg:list.querySelectorAll('img').length, counter:document.getElementById('__tpCount').textContent};
});
console.log('PICK',JSON.stringify(pick));
ok('选卡分批渲染≤40行',pick.rows>0&&pick.rows<=40,pick.rows);
ok('念招换选卡全是SR+',pick.allSRplus===true);
ok('选卡显示卡面',pick.hasImg>0,pick.hasImg);
ok('显示进度提示',/已显示 \d+/.test(pick.counter),pick.counter);
await p.screenshot({path:'shots/_v1262_pick.png'});

// 关闭选卡、关闭面板，打开大厅
await p.evaluate(()=>{const t=document.getElementById('__tradePick');if(t)t.remove();const s=document.getElementById('__swapUI');if(s)s.remove();openHallPanel()});
await p.waitForTimeout(800);
const hall=await p.evaluate(()=>{
  const ui=document.getElementById('__swapUI');
  return {shown:!!ui, tabs:[...document.querySelectorAll('#__swapUI [data-tab]')].map(b=>b.textContent),
    title:ui?ui.innerText.slice(0,50):''};
});
console.log('HALL',JSON.stringify(hall));
ok('大厅面板打开',hall.shown===true);
ok('大厅三个tab',hall.tabs.length===3,hall.tabs);
await p.screenshot({path:'shots/_v1262_hall.png'});

// 切到挂卡 tab，验证选卡+写想要
await p.evaluate(()=>document.querySelector('#__swapUI [data-tab="hang"]').click());
await p.waitForTimeout(300);
const hang=await p.evaluate(()=>({hasPick:!!document.getElementById('__hallPick'),hasWant:!!document.getElementById('__hallWant'),hasHang:!!document.getElementById('__hallHang')}));
console.log('HANG',JSON.stringify(hang));
ok('挂卡tab控件齐全',hang.hasPick&&hang.hasWant&&hang.hasHang);

ok('无页面错误',errs.length===0,errs.slice(0,3));
await b.close();
console.log(fail?'\n✗ '+fail+' 项失败':'\n✓ v12.62 UI 全部通过');
process.exit(fail?1:0);
