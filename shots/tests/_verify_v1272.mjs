/** v12.72 验证：允许同名共存（重名不再拦截、弹确认、后台 key 加后缀）+ 发布端同名新增 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL=process.argv[2]||'http://127.0.0.1:4221/index.html?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;
const ok=(n,c,i)=>{console.log((c?'PASS ':'FAIL ')+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{try{localStorage.setItem('ann_v12490','1')}catch(e){}});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,300)));
await p.goto(URL,{waitUntil:'load',timeout:120000});
await p.waitForTimeout(9000);
await p.evaluate(()=>{
  try{dismissDisclaimer()}catch(e){}
  try{$('annMask').style.display='none'}catch(e){}
  document.querySelectorAll('.sheet.on,.mask.on').forEach(x=>x.classList.remove('on'));
});

/* ---- 1. applyOverrides：dupnew 的 add 行必须生成本地唯一 key，且不动现有同名卡 ---- */
const r1=await p.evaluate(()=>{
  const before=ALL.filter(c=>c.name==='郭德纲').map(c=>({key:c.key,desc:(c.data||[])[5]||''}));
  OVR_ON=false;
  OVR=[{id:990001,kind:'add',okey:'',row:{ty:'actor',n:'郭德纲',rare:'SSR',era:'当代',region:'北京',org:'测试',desc:'测试用同名卡·甲',dupnew:1}}];
  applyOverrides();
  const after=ALL.filter(c=>c.name==='郭德纲').map(c=>({key:c.key,desc:(c.data||[])[5]||''}));
  return {before,after};
});
ok('同名新增后卡池里有两张「郭德纲」', r1.after.length===2, r1.after.map(x=>x.key));
ok('新卡 key 带记录号后缀', r1.after.some(x=>x.key==='actor:郭德纲#990001'), r1.after.map(x=>x.key));
ok('新卡有独立简介', r1.after.some(x=>x.desc==='测试用同名卡·甲'), r1.after.map(x=>x.desc.slice(0,10)));
ok('原有「郭德纲」卡未被改动', r1.before.some(x=>r1.after.some(y=>y.key===x.key&&y.desc===x.desc)), r1.before.map(x=>x.key));

/* ---- 2. 申卡端：同名 → 弹确认（列出简介），确认后提交带 dupnew ---- */
const r2=await p.evaluate(async ()=>{
  const out={};
  const realRpc=cloud.database.rpc, realFrom=cloud.database.from;
  const inserted=[];
  cloud.database.rpc=async(n,p)=>({data:0});
  cloud.database.from=()=>({insert:async(row)=>{inserted.push(row);return {error:null}}});
  try{
    openAddSheet();
    $('addName').value='郭德纲';
    $('addMsg').value='同名但另一位，测试用介绍';
    $('addSubmit').click();
    await new Promise(r=>setTimeout(r,300));
    const mask=document.getElementById('dupMask');
    out.hasDialog=!!mask;
    out.dialogText=mask?mask.innerText.replace(/\s+/g,' ').slice(0,220):'';
    out.listCount=mask?mask.querySelectorAll('div[style*="border-bottom"]').length:0;
    const before=inserted.length;
    if(mask)mask.querySelector('#dupOk').click();
    await new Promise(r=>setTimeout(r,1200));
    out.inserted=inserted.map(x=>x.payload||{});
    out.dialogGone=!document.getElementById('dupMask');
    out.sheetClosed=!$('addSheet').classList.contains('on');
    out.before=before;
  }finally{
    cloud.database.rpc=realRpc;cloud.database.from=realFrom;
    try{$('addSheet').classList.remove('on')}catch(e){}
    try{document.querySelectorAll('#doneMask').forEach(x=>x.remove())}catch(e){}
  }
  return out;
});
ok('点提交先弹出同名确认（不是直接拦截）', r2.hasDialog===true, r2.hasDialog);
ok('弹窗列出了现有同名卡的简介', /年|北京|郭德纲/.test(r2.dialogText)&&r2.listCount>=1, r2.listCount);
ok('弹窗里有「重名可共存」的说明', /同名卡可以共存/.test(r2.dialogText), r2.dialogText.slice(0,60));
ok('确认后提交了申请', r2.inserted.length===1, r2.inserted.length);
ok('提交带 dupnew=1 且不再带 update', !!(r2.inserted[0]&&r2.inserted[0].dupnew===1)&&!(r2.inserted[0]&&r2.inserted[0].update), r2.inserted[0]&&Object.keys(r2.inserted[0]));
ok('提交后弹窗关闭、申卡弹层收起', r2.dialogGone&&r2.sheetClosed, {gone:r2.dialogGone,closed:r2.sheetClosed});

/* ---- 3. 发布端：带 dupnew 的申卡走「新增」，不带 dupnew 才走「更新现有卡」 ---- */
const r3=await p.evaluate(async ()=>{
  const realRpc=cloud.database.rpc;
  const calls=[];let ovId=990002;
  cloud.database.rpc=async(n,p)=>{calls.push({n,p});if(n==='xs_ov_set')return {data:ovId++};return {data:0}};
  const out={};
  try{
    ovEdit({id:'t1',kind:'add',payload:{v:1,ty:'actor',n:'郭德纲',rare:'SSR',msg:'测试',dupnew:1}});
    await new Promise(r=>setTimeout(r,600));
    out.hasGo=!!document.getElementById('ovGo');
    if(out.hasGo)document.getElementById('ovGo').click();
    await new Promise(r=>setTimeout(r,3500));
    const set1=calls.filter(c=>c.n==='xs_ov_set');
    out.newCall=set1.length?{kind:set1[0].p.p_kind,okey:set1[0].p.p_okey,dupnew:set1[0].p.p_row&&set1[0].p.p_row.dupnew}:null;
    out.newCalls=set1.length;
    /* 对照组：同一次会话里没有 dupnew 的申卡 → 应走更新 */
    calls.length=0;
    try{document.getElementById('ovEditor').style.display='none'}catch(e){}
    ovEdit({id:'t2',kind:'add',payload:{v:1,ty:'actor',n:'郭德纲',rare:'SSR',msg:'测试2'}});
    await new Promise(r=>setTimeout(r,600));
    if(document.getElementById('ovGo'))document.getElementById('ovGo').click();
    await new Promise(r=>setTimeout(r,3500));
    const set2=calls.filter(c=>c.n==='xs_ov_set');
    out.updCall=set2.length?{kind:set2[0].p.p_kind,okey:set2[0].p.p_okey}:null;
  }finally{
    cloud.database.rpc=realRpc;
    try{document.getElementById('ovEditor').style.display='none'}catch(e){}
    try{document.querySelectorAll('#doneMask').forEach(x=>x.remove())}catch(e){}
  }
  return out;
});
ok('审核端编辑器可打开', r3.hasGo===true, r3.hasGo);
ok('带 dupnew 的申卡发布为「新增」', !!(r3.newCall&&r3.newCall.kind==='add'&&r3.newCall.dupnew===1), r3.newCall);
ok('新增时 okey 为空（不覆盖现有卡）', !!(r3.newCall&&!r3.newCall.okey), r3.newCall);
ok('对照：不带 dupnew 的同名申卡仍按「更新」走', !!(r3.updCall&&r3.updCall.kind==='actor'&&r3.updCall.okey==='actor:郭德纲'), r3.updCall);
ok('无页面脚本错误', errs.length===0, errs.slice(0,3));
await b.close();
console.log('\n失败 '+fail);
process.exit(fail?1:0);
