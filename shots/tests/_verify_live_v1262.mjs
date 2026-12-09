/** 线上终验：版本/两功能入口/面板/卡面/RPC/页面错误 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;const ok=(n,c,i)=>{console.log((c?'PASS ':'FAIL ')+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
  userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 15_6 like Mac OS X) AppleWebKit/605.1.15 Version/15.6 Mobile/15E148 Safari/604.1'});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto(URL,{waitUntil:'load',timeout:120000});await p.waitForTimeout(8000);
const base=await p.evaluate(()=>({ver:XS_VER,cloud:!!cloud,mjr:typeof openMjrPanel,hall:typeof openHallPanel,
  mMjr:!!document.getElementById('mMjr'),mHall:!!document.getElementById('mHall'),all:ALL.length,
  staticLeft:(document.documentElement.innerHTML.match(/static\{/g)||[]).length}));
console.log('BASE',JSON.stringify(base));
ok('版本=20261209j',base.ver==='20261209j',base.ver);
ok('cloud 可用',base.cloud===true);
ok('念招换/大厅函数就位',base.mjr==='function'&&base.hall==='function');
ok('菜单两入口在',base.mMjr&&base.mHall);
ok('卡池正常',base.all>1900,base.all);
ok('页面无 static 块',base.staticLeft===0,base.staticLeft);
// 注入测试码打开面板（不落库：只开 UI）
await p.evaluate(()=>{save.cloud={on:true,code:'LIVEUITEST'};save.got={};ALL.filter(c=>['SR','SSR','UR'].includes(c.rare)).slice(0,4).forEach(c=>save.got[c.key]=1)});
await p.evaluate(()=>openMjrPanel());await p.waitForTimeout(500);
const ui=await p.evaluate(()=>{const u=document.getElementById('__swapUI');return{shown:!!u,tabs:[...document.querySelectorAll('#__swapUI [data-tab]')].map(b=>b.textContent)}});
ok('线上念招换面板可打开',ui.shown===true&&ui.tabs.length===2,ui);
// 线上 RPC 只读探活
const rpc=await p.evaluate(async()=>{try{const r=await cloud.database.rpc('xs_hall_list_v1',{p_code:'LIVEUITEST',p_limit:5});return{err:r&&r.error?String(r.error).slice(0,80):null,ok:Array.isArray(r&&r.data)}}catch(e){return{err:String(e).slice(0,80)}}});
console.log('RPC',JSON.stringify(rpc));
ok('线上大厅 RPC 通',!rpc.err&&rpc.ok===true,rpc);
ok('无页面错误',errs.length===0,errs.slice(0,3));
await b.close();
console.log(fail?'\n✗ '+fail+' 项失败':'\n✓ 线上终验全过');
process.exit(fail?1:0);
