import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};

const b=await chromium.launch({channel:'msedge',headless:true});
for(const [label,port] of [['测试站混淆',4185],['正式站混淆',4186]]){
  console.log('\n=== '+label+' ===');
  const ctx=await b.newContext({viewport:{width:390,height:844}});
  // 网络层 stub：查重返回 0，insert 返回成功，绕过真实云端
  await ctx.route('**/rpc/xs_add_check*',route=>route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'0'}));
  await ctx.route('**/rest/v1/xs_feedback*',route=>route.fulfill({status:201,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'[]'}));
  const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
  p.on('dialog',async d=>{try{await d.accept()}catch(_){}});
  await p.goto(`http://127.0.0.1:${port}/index.html?sharecode=DGZL52ZCWR`,{waitUntil:'load',timeout:30000});
  await p.waitForTimeout(2200);
  await p.evaluate(()=>{
    const m=document.getElementById('annMask');if(m&&m.style.display!=='none')document.getElementById('annOk').click();
    const d=document.getElementById('mask');if(d&&!d.classList.contains('hidden'))document.getElementById('okBtn').click();
  });
  ok('主页有📮申卡按钮',await p.evaluate(()=>!!document.getElementById('addTopBtn')));
  ok('申卡/打赏按钮同在顶栏',await p.evaluate(()=>{const a=document.getElementById('addTopBtn'),t=document.getElementById('rwTopBtn');return !!(a&&t&&a.parentElement===t.parentElement)}));
  const active=await p.evaluate(()=>{let found=false;for(const s of document.styleSheets){let rs;try{rs=s.cssRules}catch(e){continue}for(const rr of rs){if((rr.selectorText||'').includes('btnGold:active'))found=true}}return found});
  ok('混淆后按钮按下反馈样式在',active);
  // 点击入口打开层
  ok('点入口打开申卡层',await p.evaluate(()=>{document.getElementById('addTopBtn').click();return document.getElementById('addSheet').classList.contains('on')}));
  // 填表提交，观察按钮禁用/恢复 + v12.8 确认框→打赏链路
  const res=await p.evaluate(async()=>{
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    const btn=document.getElementById('addSubmit');
    document.getElementById('addName').value='__混淆产物探针__';
    document.getElementById('addMsg').value='验证混淆后提交流程';
    document.getElementById('rewardSheet').classList.remove('on');
    btn.click();
    const during={disabled:btn.disabled,text:btn.textContent};
    await sleep(1400);
    const after={disabled:btn.disabled,text:btn.textContent,sheetOn:document.getElementById('addSheet').classList.contains('on'),doneOn:!!document.getElementById('doneMask'),rewardOn:document.getElementById('rewardSheet').classList.contains('on')};
    /* v12.8：成功先弹确认框，点「知道了」后才弹打赏 */
    const okBtn=document.getElementById('doneOk');if(okBtn)okBtn.click();
    await sleep(500);
    const rewardAfterDone=document.getElementById('rewardSheet').classList.contains('on');
    return {during,after,rewardAfterDone};
  });
  ok('提交瞬间按钮禁用+文案',res.during.disabled===true&&res.during.text==='提交中…',JSON.stringify(res.during));
  ok('提交后按钮恢复',res.after.disabled===false&&res.after.text==='云端提交申请',JSON.stringify(res.after));
  ok('提交后关闭申卡层',res.after.sheetOn===false);
  ok('提交成功弹出确认框',res.after.doneOn===true);
  ok('确认后弹出打赏面板',res.rewardAfterDone===true);
  ok('确认前未直弹打赏',res.after.rewardOn===false);
  ok('零页面报错',errs.length===0,errs.join(' | ').slice(0,200));
  await ctx.close();
}
console.log('\n===== 结果 '+pass+' PASS / '+fail+' FAIL =====');
await b.close();process.exit(fail?1:0);
