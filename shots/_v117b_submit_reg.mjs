import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};
for(const [label,base] of [['多文件','http://127.0.0.1:4190/index.html?sharecode=DGZL52ZCWR'],['单文件','http://127.0.0.1:4190/xiangsheng-single.html?sharecode=DGZL52ZCWR']]){
  console.log('\n=== '+label+' ===');
  const b=await chromium.launch({channel:'msedge',headless:true});
  const p=await b.newPage();
  const errs=[];
  p.on('pageerror',e=>errs.push((e&&e.message||String(e))));
  p.on('dialog',async d=>{try{await d.accept()}catch(_){}});
  await p.goto(base,{waitUntil:'load',timeout:30000});
  await p.waitForTimeout(2000);
  // 用 MutationObserver 捕获 toast
  await p.evaluate(()=>{window.__toasts=[];const t=document.getElementById('toast');new MutationObserver(()=>{if(t.classList.contains('on')&&t.textContent)window.__toasts.push(t.textContent)}).observe(t,{childList:true,subtree:true,characterData:true})});
  // ---- v12.13 反馈层级：toast 必须高于申卡/勘误弹层 ----
  const z=await p.evaluate(()=>{
    const g=s=>{const el=document.querySelector(s);return el?parseInt(getComputedStyle(el).zIndex,10)||0:0};
    return {toast:g('#toast'),sheet:g('.sheet'),addErr:!!document.getElementById('addErr'),fixErr:!!document.getElementById('fixErr')};
  });
  ok('toast 层级高于弹层('+z.toast+'>'+z.sheet+')',z.toast>z.sheet,JSON.stringify(z));
  ok('申卡/勘误内联错误条存在',z.addErr&&z.fixErr);
  // ---- 申卡提交：普通新卡 ----
  const nm='__探针申卡_'+Date.now().toString().slice(-6);
  const add1=await p.evaluate(async(name)=>{
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    window.__toasts=[];
    openAddSheet();
    document.getElementById('addName').value=name;
    document.getElementById('addMsg').value='自动化测试探针内容，稍后删除';
    document.getElementById('addSubmit').click();
    await sleep(3500);
    return {toasts:window.__toasts.slice(),sheetOn:document.getElementById('addSheet').classList.contains('on'),
      done:!!document.getElementById('doneMask'),doneTitle:(document.querySelector('#doneMask div[style*="letter-spacing"]')||{}).textContent||''};
  },nm);
  ok('申卡提交无崩溃',!errs.some(e=>/split/.test(e)),errs.filter(e=>/split/.test(e)).join(';'));
  ok('申卡提交成功弹确认框',add1.done,JSON.stringify({toasts:add1.toasts,done:add1.done}));
  ok('申卡提交后关闭弹层',!add1.sheetOn,JSON.stringify(add1.sheetOn));
  // ---- 申卡提交：重名卡（李昂，脏搭档卡）→ 两段式确认，第二击成功 ----
  const add2=await p.evaluate(async()=>{
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    window.__toasts=[];
    openAddSheet();
    document.getElementById('addName').value='李昂';
    document.getElementById('addMsg').value='测试重名两段式提交';
    document.getElementById('addSubmit').click();
    await sleep(600);
    const first={btnTxt:document.getElementById('addSubmit').textContent,errOn:document.getElementById('addErr').classList.contains('on'),errTxt:document.getElementById('addErr').textContent.slice(0,50)};
    document.getElementById('addSubmit').click();
    await sleep(3500);
    return {first,done:!!document.getElementById('doneMask'),toasts:window.__toasts.slice()};
  });
  ok('重名第一次点击给出原因反馈',add2.first.errOn&&/已有卡面/.test(add2.first.errTxt),JSON.stringify(add2.first));
  ok('重名第二次点击提交成功',add2.done,JSON.stringify({done:add2.done,toasts:add2.toasts}));
  // ---- 校验拦截反馈可见：空姓名点提交 ----
  const add3=await p.evaluate(async()=>{
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    openAddSheet();
    window.__toasts=[];
    document.getElementById('addName').value='';
    document.getElementById('addSubmit').click();
    await sleep(400);
    const r={errOn:document.getElementById('addErr').classList.contains('on'),errTxt:document.getElementById('addErr').textContent,toastOn:document.getElementById('toast').classList.contains('on')};
    document.getElementById('addErr').classList.remove('on');
    return r;
  });
  ok('空姓名被拦且有可见反馈',add3.errOn&&/请填写姓名/.test(add3.errTxt),JSON.stringify(add3));
  // ---- 勘误提交 ----
  const fix=await p.evaluate(async()=>{
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    window.__toasts=[];
    // 找一张正常演员卡打开勘误
    const c=ALL.find(x=>x.type==='actor'&&typeof x.name==='string');
    openFix(c,'data');
    document.getElementById('fixMsg').value='自动化测试勘误探针，稍后删除';
    document.getElementById('fixSubmit').click();
    await sleep(3500);
    return {toasts:window.__toasts.slice(),sheetOn:document.getElementById('fixSheet').classList.contains('on'),done:!!document.getElementById('doneMask')};
  });
  ok('勘误提交成功弹确认框',fix.done,JSON.stringify({toasts:fix.toasts,done:fix.done}));
  ok('勘误提交后关闭弹层',!fix.sheetOn,JSON.stringify(fix.sheetOn));
  ok('本轮零页面错误',errs.length===0,errs.join(' | ').slice(0,300));
  console.log('  探针卡名:',nm);
  await b.close();
}
console.log('\n===== 结果: '+pass+' PASS / '+fail+' FAIL =====');
process.exit(fail?1:0);
