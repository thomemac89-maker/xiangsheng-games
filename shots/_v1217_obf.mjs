import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=req('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
let pass=0,fail=0;const chk=(n,c)=>{if(c){pass++;console.log('✅ '+n)}else{fail++;console.log('❌ '+n)}};

// 正常态（混淆正式产物）
{
  const p=await b.newPage({viewport:{width:390,height:844}});
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,120)));
  await p.goto('http://127.0.0.1:4197/?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:30000});
  await p.waitForTimeout(4500);
  const d=await p.evaluate(()=>({ALL:typeof ALL!=='undefined'?ALL.length:0,banner:!!document.getElementById('__cloudFail')}));
  chk('O1 混淆产物卡池1484',d.ALL===1484);
  chk('O2 正常态无失败条',!d.banner);
  chk('O3 零pageerror',errs.length===0);
  await p.close();
}
// 诊断面板（混淆产物）
{
  const p=await b.newPage({viewport:{width:390,height:844}});
  await p.goto('http://127.0.0.1:4197/?sharecode=DGZL52ZCWR&diag=1',{waitUntil:'load',timeout:30000});
  await p.waitForTimeout(9000);
  const d=await p.evaluate(()=>{const x=document.getElementById('__diagBox');return {has:!!x,text:x?x.textContent.slice(0,400):''}});
  chk('O4 诊断面板出现',d.has);
  chk('O5 诊断含hostname',/hostname/.test(d.text));
  chk('O6 诊断含session',/session/.test(d.text));
  console.log('   诊断片段:',d.text.replace(/\n/g,' | ').slice(0,200));
  await p.close();
}
console.log('\n结果:',pass+'/'+(pass+fail));
await b.close();process.exit(fail?1:0);
