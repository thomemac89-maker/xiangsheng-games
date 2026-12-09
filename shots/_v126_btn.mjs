import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};

const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844}});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,180)));
p.on('dialog',async d=>{try{await d.accept()}catch(_){}});
await p.goto('http://127.0.0.1:4190/index.html?sharecode=DGZL52ZCWR&v=126',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(2200);
await p.evaluate(()=>{
  const m=document.getElementById('annMask');if(m&&m.style.display!=='none')document.getElementById('annOk').click();
  const d=document.getElementById('mask');if(d&&!d.classList.contains('hidden'))document.getElementById('okBtn').click();
});

console.log('\n=== 主页申卡入口（打赏旁） ===');
ok('顶部存在 📮 申卡按钮',await p.evaluate(()=>!!document.getElementById('addTopBtn')));
ok('申卡按钮紧邻打赏按钮',await p.evaluate(()=>{
  const a=document.getElementById('addTopBtn'),t=document.getElementById('rwTopBtn');
  return a&&t&&a.parentElement===t.parentElement&&a.nextElementSibling===t;
}));
ok('点顶部按钮打开申卡层',await p.evaluate(()=>{
  document.getElementById('addTopBtn').click();
  return document.getElementById('addSheet').classList.contains('on');
}));
ok('入口文案/图标为 📮',await p.evaluate(()=>document.getElementById('addTopBtn').textContent.trim()==='📮'));

console.log('\n=== 按下反馈 CSS ===');
const css=await p.evaluate(()=>{
  const out={};
  for(const sheet of document.styleSheets){
    let rules;try{rules=sheet.cssRules}catch(e){continue}
    for(const rr of rules){
      const s=rr.selectorText||'';
      if(s.includes('.btnGold:active'))out.goldActive=true;
      if(s.includes('.btnGold:disabled'))out.goldDisabled=true;
      if(s.includes('.iconBtn:active'))out.iconActive=true;
      if(rr.style&&rr.style.touchAction==='manipulation')out.touchManip=true;
    }
  }
  return out;
});
ok('btnGold 有 :active 按下反馈',!!css.goldActive,JSON.stringify(css));
ok('btnGold 有 :disabled 视觉态',!!css.goldDisabled);
ok('iconBtn 有 :active 按下反馈',!!css.iconActive);
ok('按钮 touch-action:manipulation',!!css.touchManip);
const trans=await p.evaluate(()=>getComputedStyle(document.getElementById('addSubmit')).transitionDuration);
ok('提交按钮 transition 极短(不粘滞)',parseFloat(trans)>0&&parseFloat(trans)<=0.2,'trans='+trans);

console.log('\n=== 根因：重复申请 return 不再卡死按钮 ===');
// stub 云端：xs_add_check 返回 count>0（命中"已有申请在审核中"分支，旧代码在此 return 卡死）
const r1=await p.evaluate(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const btn=document.getElementById('addSubmit');
  const oldRpc=cloud.database.rpc;
  window.__toasts=[];const t=document.getElementById('toast');
  if(!window.__toastObs)new MutationObserver(()=>{if(t.classList.contains('on')&&t.textContent)window.__toasts.push(t.textContent)}).observe(t,{childList:true,subtree:true,characterData:true});window.__toastObs=1;
  cloud.database.rpc=async(name,args)=>{if(name==='xs_add_check')return{data:3,error:null};return oldRpc(name,args)};
  openAddSheet();
  document.getElementById('addName').value='__重复申请探针__';
  document.getElementById('addMsg').value='验证重复申请分支不卡死';
  btn.click();
  await sleep(900);
  const res={disabled:btn.disabled,text:btn.textContent,toasts:window.__toasts.slice(),sheetOn:document.getElementById('addSheet').classList.contains('on')};
  cloud.database.rpc=oldRpc;
  return res;
});
ok('重复申请后按钮已恢复可点',r1.disabled===false,JSON.stringify(r1));
ok('按钮文案已复原',r1.text==='云端提交申请',r1.text);
ok('重复申请有提示且不关层',r1.toasts.some(x=>/审核中|重复提交/.test(x))&&r1.sheetOn,JSON.stringify(r1));

console.log('\n=== 连点重入防护 + 提交成功流程 ===');
const r2=await p.evaluate(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const btn=document.getElementById('addSubmit');
  const oldRpc=cloud.database.rpc,oldFrom=cloud.database.from;
  let insertCalls=0;
  cloud.database.rpc=async(name,args)=>{if(name==='xs_add_check')return{data:0,error:null};return oldRpc(name,args)};
  cloud.database.from=(tbl)=>({insert:async(payload)=>{insertCalls++;return{error:null}}});
  window.__toasts=[];
  openAddSheet();
  document.getElementById('addName').value='__提交成功探针__';
  document.getElementById('addMsg').value='验证提交成功流程';
  const dAfterClick=[];
  btn.click();dAfterClick.push(btn.disabled);
  btn.click();btn.click(); // 连点：应被 disabled 拦截
  await sleep(1200);
  const res={dAfterClick:dAfterClick[0],insertCalls,disabled:btn.disabled,sheetOn:document.getElementById('addSheet').classList.contains('on'),toasts:window.__toasts.slice()};
  cloud.database.rpc=oldRpc;cloud.database.from=oldFrom;
  return res;
});
ok('点击瞬间按钮进入禁用态',r2.dAfterClick===true,JSON.stringify(r2));
ok('连点只产生1次insert(防重)',r2.insertCalls===1,'insertCalls='+r2.insertCalls);
ok('提交成功后按钮恢复',r2.disabled===false);
ok('提交成功后关闭申卡层',r2.sheetOn===false);
/* v12.8 行为变更：成功提示改为必弹确认框（doneMask），打赏改为确认后才弹 */
ok('提交成功有确认弹窗',await p.evaluate(()=>!!document.getElementById('doneMask')));

console.log('\n=== 申完卡弹打赏渠道 ===');
const r3=await p.evaluate(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const oldRpc=cloud.database.rpc,oldFrom=cloud.database.from;
  cloud.database.rpc=async(name,args)=>{if(name==='xs_add_check')return{data:0,error:null};return oldRpc(name,args)};
  cloud.database.from=()=>({insert:async()=>({error:null})});
  document.getElementById('rewardSheet').classList.remove('on');
  openAddSheet();
  document.getElementById('addName').value='__弹打赏探针__';
  document.getElementById('addMsg').value='验证提交后弹打赏';
  document.getElementById('addSubmit').click();
  await sleep(800);
  /* v12.8：先弹成功确认框，点「知道了」后才弹打赏 */
  const doneOn=!!document.getElementById('doneMask');
  const okBtn=document.getElementById('doneOk');if(okBtn)okBtn.click();
  await sleep(500);
  const res={doneOn,rewardOn:document.getElementById('rewardSheet').classList.contains('on')};
  cloud.database.rpc=oldRpc;cloud.database.from=oldFrom;
  return res;
});
ok('提交成功弹出确认框',r3.doneOn,JSON.stringify(r3));
ok('确认后弹出打赏面板',r3.rewardOn,JSON.stringify(r3));

console.log('\n=== 失败/异常路径也不卡死 ===');
const r4=await p.evaluate(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const btn=document.getElementById('addSubmit');
  const oldRpc=cloud.database.rpc,oldFrom=cloud.database.from;
  cloud.database.rpc=async(name,args)=>{if(name==='xs_add_check')throw new Error('模拟网络异常');return oldRpc(name,args)};
  openAddSheet();
  document.getElementById('addName').value='__异常探针__';
  document.getElementById('addMsg').value='验证异常路径不卡死';
  btn.click();await sleep(700);
  const res={disabled:btn.disabled,text:btn.textContent};
  cloud.database.rpc=oldRpc;cloud.database.from=oldFrom;
  return res;
});
ok('网络异常后按钮恢复',r4.disabled===false&&r4.text==='云端提交申请',JSON.stringify(r4));
// 打开层兜底复位
const r5=await p.evaluate(()=>{
  const btn=document.getElementById('addSubmit');btn.disabled=true;btn.textContent='提交中…';
  document.getElementById('moreBtn').click();
  document.getElementById('mAdd').click();
  return {disabled:btn.disabled,text:btn.textContent};
});
ok('重开申卡层兜底复位按钮',r5.disabled===false&&r5.text==='云端提交申请',JSON.stringify(r5));

ok('零页面报错',errs.length===0,errs.join(' | ').slice(0,300));
console.log('\n===== 结果 '+pass+' PASS / '+fail+' FAIL =====');
await b.close();process.exit(fail?1:0);
