import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};

const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844}});
const fs=await import('fs');
await ctx.route('**/data.js*',route=>route.fulfill({status:200,contentType:'application/javascript',body:fs.readFileSync('data.js','utf8')}));
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto('http://127.0.0.1:4190/lineage.html',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(2800);
await p.evaluate(()=>{
  const d=document.getElementById('mask');if(d&&!d.classList.contains('hidden'))document.getElementById('okBtn').click();
});

console.log('== A. 反馈层级 ==');
const z=await p.evaluate(()=>{
  const g=s=>{const el=document.querySelector(s);return el?parseInt(getComputedStyle(el).zIndex,10)||0:0};
  return {toast:g('#toast'),mask:g('#applyMask')};
});
ok('谱系 toast 高于申卡弹层('+z.toast+'>'+z.mask+')',z.toast>z.mask,JSON.stringify(z));

console.log('== B. 申卡表单与主页同字段 ==');
await p.evaluate(()=>document.getElementById('linApplyBtn').click());
await p.waitForTimeout(300);
const form=await p.evaluate(()=>{
  const g=id=>!!document.getElementById(id);
  return {
    types:document.querySelectorAll('#apTypeChips .chipSm').length,
    rare:document.querySelectorAll('#apRareChips .chipSm').length,
    era:g('apEra'),region:g('apRegion'),org:g('apOrg'),female:g('apFemale'),tags:g('apTags'),
    file:g('apFile'),prev:g('apPrev'),ct:g('apCt'),msg:g('apMsg'),err:g('apErr'),
    maskOn:document.getElementById('applyMask').classList.contains('on')
  };
});
ok('弹层打开',form.maskOn);
ok('类型 7 项 chips',form.types===7,'实际 '+form.types);
ok('评级 5 档 chips',form.rare===5,'实际 '+form.rare);
ok('年代/地区/师承·团体字段在',form.era&&form.region&&form.org);
ok('女相声演员勾选在',form.female);
ok('标签字段在',form.tags);
ok('照片上传+预览在',form.file&&form.prev);
ok('介绍/联系方式在',form.msg&&form.ct);
ok('内联错误条在',form.err);

console.log('== C. 校验拦截反馈 ==');
const v1=await p.evaluate(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  window.__apToasts=[];
  const t=document.getElementById('toast');
  new MutationObserver(()=>{if(t.classList.contains('on')&&t.textContent)window.__apToasts.push(t.textContent)}).observe(t,{childList:true,subtree:true,characterData:true});
  document.getElementById('apName').value='';
  document.getElementById('apSubmit').click();
  await sleep(400);
  const r={errOn:document.getElementById('apErr').classList.contains('on'),errTxt:document.getElementById('apErr').textContent,toast:window.__apToasts.slice()};
  return r;
});
ok('空姓名被拦且弹层内可见',v1.errOn&&/请填写姓名/.test(v1.errTxt),JSON.stringify(v1));

console.log('== D. 新卡提交成功 ==');
const nm='__谱系探针_'+Date.now().toString().slice(-6);
const s1=await p.evaluate(async(name)=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  document.getElementById('apName').value=name;
  document.getElementById('apEra').value='当代';
  document.getElementById('apOrg').value='测试师承';
  document.getElementById('apMsg').value='谱系申卡一致性探针，稍后删除';
  document.getElementById('apSubmit').click();
  await sleep(3500);
  return {done:!!document.getElementById('apDoneMask'),maskOn:document.getElementById('applyMask').classList.contains('on')};
},nm);
ok('提交成功弹确认框',s1.done,JSON.stringify(s1));
ok('弹层已关闭',!s1.maskOn);

console.log('== E. 重名两段式 ==');
const s2=await p.evaluate(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  document.getElementById('apDoneMask')&&document.getElementById('apDoneMask').remove();
  const c=ALL.find(x=>x.type==='actor'&&typeof x.name==='string'&&x.name.length<=4&&!x.name.startsWith('_'));
  openApply();
  document.getElementById('apName').value=c.name;
  document.getElementById('apMsg').value='重名两段式探针';
  document.getElementById('apSubmit').click();
  await sleep(500);
  const first={btn:document.getElementById('apSubmit').textContent.slice(0,24),errOn:document.getElementById('apErr').classList.contains('on'),errTxt:document.getElementById('apErr').textContent.slice(0,40),rare:c.rare};
  document.getElementById('apSubmit').click();
  await sleep(3500);
  return {first,name:c.name,done:!!document.getElementById('apDoneMask')};
});
ok('重名第一次点击给原因（含稀有度）',s2.first.errOn&&/已有卡面/.test(s2.first.errTxt),JSON.stringify(s2.first));
ok('重名第二次点击提交成功',s2.done,'name='+s2.name);

ok('谱系页零报错',errs.length===0,errs.join(' | ').slice(0,200));
console.log('\n  探针:',nm);
console.log('===== '+pass+' PASS / '+fail+' FAIL =====');
await b.close();process.exit(fail?1:0);
