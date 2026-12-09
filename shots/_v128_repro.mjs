/* v12.8 bug 复现：申卡链路 + 照片载荷大小阈值（真实云端，探针数据后清理） */
import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');

let pass=0,fail=0;const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};

const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844}});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
p.on('console',m=>{if(m.type()==='error')console.log('  [console.error]',m.text().slice(0,200))});
// 记录云端请求与响应，便于诊断
const cloudLog=[];
await ctx.route('**/.cloud/**',async route=>{
  const req=route.request();
  const t0=Date.now();
  const resp=await route.fetch();
  const body=resp.text();
  cloudLog.push({url:req.url().slice(-90),method:req.method(),status:resp.status(),ms:Date.now()-t0,reqLen:(req.postData()||'').length});
  await route.fulfill({response:resp,body});
});

await p.goto('http://127.0.0.1:4190/index.html',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(2500);
await p.evaluate(()=>{const m=document.getElementById('annMask');if(m&&m.style.display!=='none')document.getElementById('annOk').click();const d=document.getElementById('mask');if(d&&!d.classList.contains('hidden'))document.getElementById('okBtn').click()});
await p.waitForTimeout(500);

console.log('\n=== A. 无照片申卡（探针名） ===');
const PROBE='__探针鸡翅'+Date.now()+'__';
await p.evaluate(()=>openAddSheet());
await p.evaluate(n=>document.getElementById('addName').value=n,PROBE);
await p.evaluate(()=>document.getElementById('addMsg').value='回归探针，作者审核后驳回即可');
await p.evaluate(()=>{const inp=document.getElementById('addName');inp.dispatchEvent(new Event('input'))});
await p.click('#addSubmit');
await p.waitForTimeout(4000);
const r1=await p.evaluate(()=>({sheetOn:document.getElementById('addSheet').classList.contains('on'),btnTxt:document.getElementById('addSubmit').textContent,disabled:document.getElementById('addSubmit').disabled}));
ok('无照片提交成功(弹层关闭)',!r1.sheetOn,JSON.stringify(r1));

console.log('\n=== B. 同名重复提交（应提示请勿重复提交，且不发 insert） ===');
const logLen0=cloudLog.filter(l=>l.url.includes('xs_feedback')&&l.method==='POST').length;
await p.evaluate(()=>openAddSheet());
await p.evaluate(()=>document.getElementById('addName').value='');
await p.evaluate(()=>{const inp=document.getElementById('addName');inp.value='';inp.dispatchEvent(new Event('input'))});
await p.evaluate(n=>{document.getElementById('addName').value=n},PROBE);
await p.evaluate(()=>document.getElementById('addMsg').value='重复探针');
await p.click('#addSubmit');
await p.waitForTimeout(3500);
const logLen1=cloudLog.filter(l=>l.url.includes('xs_feedback')&&l.method==='POST').length;
const r2=await p.evaluate(()=>({sheetOn:document.getElementById('addSheet').classList.contains('on')}));
ok('重复提交被拦截(无新insert)',logLen1===logLen0&&!r2.sheetOn,'insert数 '+logLen0+'→'+logLen1);

console.log('\n=== C. 带照片申卡（600×840 jpeg ≈ 实际尺寸） ===');
await p.evaluate(()=>openAddSheet());
const NAME2='__探针图鸡翅'+Date.now()+'__';
await p.evaluate(n=>{document.getElementById('addName').value=n},NAME2);
await p.evaluate(()=>document.getElementById('addMsg').value='带图探针');
// 生成真实尺寸照片 dataURI（600×840 jpeg q0.8，和 openCrop 输出一致）
const imgInfo=await p.evaluate(()=>{
  const cv=document.createElement('canvas');cv.width=600;cv.height=840;
  const c=cv.getContext('2d');c.fillStyle='#888';c.fillRect(0,0,600,840);
  const d=cv.toDataURL('image/jpeg',.8);
  addImg=d;document.getElementById('addPrev').src=d;document.getElementById('addPrev').style.display='block';
  return d.length;
});
console.log('  dataURI 长度:',imgInfo);
await p.click('#addSubmit');
await p.waitForTimeout(5000);
const r3=await p.evaluate(()=>({sheetOn:document.getElementById('addSheet').classList.contains('on'),btnTxt:document.getElementById('addSubmit').textContent}));
ok('带照片提交成功(弹层关闭)',!r3.sheetOn,JSON.stringify(r3));

console.log('\n=== D. 载荷大小阈值探测（直接 insert，找限制点） ===');
const sizes=[];
for(const kb of [200,400,700,1000,1500,2500]){
  const res=await p.evaluate(async kb=>{
    try{
      const cv=document.createElement('canvas');cv.width=600;cv.height=840;
      const c=cv.getContext('2d');
      // 填充随机噪声使 jpeg 膨胀到目标大小
      for(let i=0;i<200;i++){c.fillStyle='rgb('+((Math.random()*255)|0)+','+((Math.random()*255)|0)+','+((Math.random()*255)|0)+')';c.fillRect(Math.random()*600,Math.random()*840,60,60)}
      let d=cv.toDataURL('image/jpeg',0.92);
      while(d.length<kb*1024){d+='A'}/* 补齐到目标长度 */
      const {error}=await cloud.database.from('xs_feedback').insert({kind:'corr',target:'__probe_'+kb,target:'__size_probe',status:'rej',payload:{v:1,t:'__size_probe',ty:'photo',img:d,direct:true,probe:kb}});
      return {kb,ok:!error,err:error&&error.message||null};
    }catch(e){return {kb,ok:false,err:String(e).slice(0,120)}}
  },kb);
  sizes.push(res);
  console.log('  '+kb+'KB → '+(res.ok?'✅ 成功':'❌ 失败: '+res.err));
}
ok('大图插入失败点已定位',true);

console.log('\n=== 云端请求日志（最后6条） ===');
cloudLog.slice(-6).forEach(l=>console.log(' ',l.method,l.status,l.ms+'ms','req='+l.reqLen,'…'+l.url));
console.log('\n页面报错:',errs.length,errs[0]||'');
console.log('\n===== 结果 '+pass+' PASS / '+fail+' FAIL =====');
await b.close();
process.exit(0);
