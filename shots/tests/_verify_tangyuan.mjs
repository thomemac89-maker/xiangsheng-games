/** 端到端：新设备输入 tangyuan 找回存档，核对卡数 / 蔓 / 杵 / 隐藏卡 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL = 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const b = await chromium.launch({channel:'msedge', headless:true});
let fail=0;
const ok=(n,c,i)=>{console.log((c?'PASS ':'FAIL ')+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const ctx = await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p = await ctx.newPage();
const errs=[], dialogs=[];
p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
p.on('dialog',async d=>{dialogs.push(d.message());await d.accept()});
await p.goto(URL,{waitUntil:'load',timeout:120000});
await p.waitForTimeout(7000);
const before=await p.evaluate(()=>({ver:XS_VER,kinds:Object.keys(save.got||{}).length,cloud:!!cloud}));
console.log('BEFORE',JSON.stringify(before));
await p.evaluate(()=>{document.getElementById('cloudRestoreInput').value='tangyuan';document.getElementById('cloudRestoreBtn').click()});
await p.waitForTimeout(6000);
const st=await p.evaluate(()=>{
  const sx3=ALL.find(c=>c.key==='sx:sx3');
  const hid=['actor:赵伟洲·枯木逢春','actor:杨少华·杨光的快乐生活','actor:马三立·逗你玩','actor:侯宝林·夜行记','actor:刘宝瑞·官场斗','actor:马志明·大保镖','actor:郭德纲·你要高雅','actor:常宝堃·小蘑菇','actor:苏文茂·文章会','actor:马季·一个推销员','actor:孟鹤堂·盘它'];
  return {ver:XS_VER,code:save.cloud&&save.cloud.code,nick:save.cloud&&save.cloud.nick,
    kinds:Object.keys(save.got||{}).length,total:Object.values(save.got||{}).reduce((a,b)=>a+b,0),
    man:save.man,chu:save.chu,draws:save.draws,lv:save.lv,
    pa:sx3&&sx3.name,paGot:save.got['sx:sx3']||0,paInCodex:typeof codexAll==='function'&&codexAll().some(c=>c.key==='sx:sx3'),
    hidAll:hid.every(k=>(save.got[k]||0)>0),hidN:hid.filter(k=>(save.got[k]||0)>0).length,
    codexN:typeof codexAll==='function'?codexAll().filter(c=>(save.got[c.key]||0)>0).length:null,
    stat:document.getElementById('cloudSaveStat')&&document.getElementById('cloudSaveStat').innerText};
});
console.log('AFTER',JSON.stringify(st));
ok('版本=20261209h',st.ver==='20261209h',st.ver);
ok('存档码=tangyuan',st.code==='tangyuan',st.code);
ok('卡种类=1688',st.kinds===1688,st.kinds);
ok('总卡数=1699',st.total===1699,st.total);
ok('蔓=88888',st.man===88888,st.man);
ok('杵=36',st.chu===36,st.chu);
ok('抽卡=8888',st.draws===8888,st.draws);
ok('等级=888',st.lv===888,st.lv);
ok('扒马褂(马三立)在卡池',!!st.pa&&st.pa.includes('马三立'),st.pa);
ok('扒马褂已拥有',st.paGot>=1,st.paGot);
ok('扒马褂进图鉴',st.paInCodex===true);
ok('11 张隐藏变体齐全',st.hidAll===true,st.hidN);
ok('面板显示存档码',String(st.stat).includes('tangyuan'),st.stat);
ok('无确认弹窗(新设备)',dialogs.length===0,dialogs);
ok('无页面错误',errs.length===0,errs.slice(0,3));
await b.close();
console.log(fail?'\n✗ '+fail+' 项失败':'\n✓ tangyuan 存档端到端验证全过');
process.exit(fail?1:0);
