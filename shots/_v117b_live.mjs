import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};
for(const [label,url] of [
  ['正式多文件','https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR'],
  ['正式单文件','https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR'],
  ['测试多文件','https://xiangsheng-battle-test.app.workbuddy.host/?sharecode=F7WX7CXHM5'],
  ['测试单文件','https://xiangsheng-battle-test.app.workbuddy.host/?sharecode=F7WX7CXHM5'],
]){
  console.log('\n=== '+label+' ===');
  const b=await chromium.launch({channel:'msedge',headless:true});
  const p=await b.newPage();
  const errs=[];
  p.on('pageerror',e=>errs.push((e&&e.message||String(e))));
  p.on('dialog',async d=>{try{await d.accept()}catch(_){}});
  await p.goto(url,{waitUntil:'load',timeout:30000});
  await p.waitForTimeout(2000);
  await p.evaluate(()=>{window.__toasts=[];const t=document.getElementById('toast');new MutationObserver(()=>{if(t.classList.contains('on')&&t.textContent)window.__toasts.push(t.textContent)}).observe(t,{childList:true,subtree:true,characterData:true})});
  const bad=await p.evaluate(()=>ALL.filter(c=>typeof c.name!=='string'||!c.name).length);
  ok('混淆后无脏卡name',bad===0,'bad='+bad);
  // 填坏搭档卡名提交，验证不崩
  const res=await p.evaluate(async()=>{
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    window.__toasts=[];
    openAddSheet();
    document.getElementById('addName').value='李昂';
    document.getElementById('addMsg').value='冒烟探针';
    document.getElementById('addSubmit').click();
    await sleep(3000);
    return {toasts:window.__toasts.slice()};
  });
  ok('坏搭档卡提交不抛split',!errs.some(e=>/split/.test(e)),errs.join(';').slice(0,200));
  ok('提交链路有响应',res.toasts.length>0,JSON.stringify(res.toasts));
  ok('零页面错误',errs.length===0,errs.join(';').slice(0,200));
  await b.close();
}
console.log('\n===== 结果: '+pass+' PASS / '+fail+' FAIL =====');
process.exit(fail?1:0);
