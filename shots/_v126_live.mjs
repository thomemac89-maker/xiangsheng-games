import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};
const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

const b=await chromium.launch({channel:'msedge',headless:true});
for(const [label,url] of [
  ['正式站','https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR'],
  ['测试站','https://xiangsheng-battle-test.app.workbuddy.host/?sharecode=F7WX7CXHM5']
]){
  console.log('\n=== '+label+' 线上行为 ===');
  const ctx=await b.newContext({viewport:{width:390,height:844},userAgent:UA});
  // 网络层 stub 云端，避免测试站 RPC 403 干扰，纯验 UI 流程
  await ctx.route('**/rpc/xs_add_check*',route=>route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'0'}));
  await ctx.route('**/xs_feedback*',route=>route.fulfill({status:201,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'[]'}));
  const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
  p.on('dialog',async d=>{try{await d.accept()}catch(_){}});
  const resp=await p.goto(url,{waitUntil:'load',timeout:40000});
  ok('页面加载 200',resp&&resp.status()===200,'status='+(resp&&resp.status()));
  await p.waitForTimeout(2500);
  await p.evaluate(()=>{
    const m=document.getElementById('annMask');if(m&&m.style.display!=='none')document.getElementById('annOk').click();
    const d=document.getElementById('mask');if(d&&!d.classList.contains('hidden'))document.getElementById('okBtn').click();
  });
  ok('📮 申卡按钮在打赏旁',await p.evaluate(()=>{const a=document.getElementById('addTopBtn'),t=document.getElementById('rwTopBtn');return a&&t&&a.nextElementSibling===t}));
  const active=await p.evaluate(()=>{let f=false;for(const s of document.styleSheets){let rs;try{rs=s.cssRules}catch(e){continue}for(const rr of rs){if((rr.selectorText||'').includes('btnGold:active'))f=true}}return f});
  ok('按下反馈样式在线上',active);
  ok('点入口打开申卡层',await p.evaluate(()=>{document.getElementById('addTopBtn').click();return document.getElementById('addSheet').classList.contains('on')}));
  const res=await p.evaluate(async()=>{
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    const btn=document.getElementById('addSubmit');
    document.getElementById('addName').value='__线上验证探针__';
    document.getElementById('addMsg').value='线上验证';
    document.getElementById('rewardSheet').classList.remove('on');
    btn.click();
    const during={disabled:btn.disabled,text:btn.textContent};
    await sleep(1400);
    return {during,after:{disabled:btn.disabled,text:btn.textContent,sheetOn:document.getElementById('addSheet').classList.contains('on'),rewardOn:document.getElementById('rewardSheet').classList.contains('on')}};
  });
  ok('提交中按钮禁用+文案',res.during.disabled===true&&res.during.text==='提交中…',JSON.stringify(res.during));
  ok('提交后按钮恢复',res.after.disabled===false&&res.after.text==='云端提交申请',JSON.stringify(res.after));
  ok('提交后弹打赏面板',res.after.rewardOn===true&&res.after.sheetOn===false,JSON.stringify(res.after));
  ok('零页面报错',errs.length===0,errs.join(' | ').slice(0,200));
  await ctx.close();
}
console.log('\n===== 结果 '+pass+' PASS / '+fail+' FAIL =====');
await b.close();process.exit(fail?1:0);
