import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const BASE='http://127.0.0.1:4190/?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
let pass=0,fail=0;
const chk=(n,c)=>{if(c){pass++;console.log('✅ '+n)}else{fail++;console.log('❌ '+n)}};

// A. 正常态：不弹失败条，卡池正常
{
  const p=await b.newPage({viewport:{width:390,height:844}});
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,120)));
  await p.goto(BASE,{waitUntil:'load',timeout:30000});
  await p.waitForTimeout(4500);
  const d=await p.evaluate(()=>({
    banner:!!document.getElementById('__cloudFail'),
    ALL:typeof ALL!=='undefined'?ALL.length:0,
    hasDiag:typeof cloudDiag==='function',
    hasBanner:typeof cloudFailBanner==='function'
  }));
  chk('A1 正常态不弹失败条',!d.banner);
  chk('A2 卡池正常加载',d.ALL>=1480&&d.ALL<=1490);
  chk('A3 cloudDiag 函数存在',d.hasDiag);
  chk('A4 cloudFailBanner 函数存在',d.hasBanner);
  chk('A5 无 pageerror',errs.length===0);
  await p.close();
}

// B. ?diag=1：诊断面板出现且含关键字段
{
  const p=await b.newPage({viewport:{width:390,height:844}});
  await p.goto(BASE+'&diag=1',{waitUntil:'load',timeout:30000});
  await p.waitForTimeout(9000);
  const d=await p.evaluate(()=>{
    const box=document.getElementById('__diagBox');
    return {has:!!box,text:box?box.textContent:''};
  });
  chk('B1 诊断面板出现',d.has);
  chk('B2 含 xs_ov_core 结果',/xs_ov_core\(\)/.test(d.text));
  chk('B3 含 hostname',/hostname/.test(d.text));
  chk('B4 含 session',/session/.test(d.text));
  chk('B5 含 endpoint',/endpoint/.test(d.text));
  await p.close();
}

// C. 模拟云端全失败：注入拦截 RPC，验证自愈后仍弹失败条+可点诊断
{
  const ctx=await b.newContext({viewport:{width:390,height:844}});
  await ctx.addInitScript(()=>{ sessionStorage.removeItem('__ovHeal'); });
  const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,120)));
  // 拦截所有 /.cloud/database 请求，模拟云端不可用
  await p.route('**/.cloud/database/**',r=>r.abort('failed'));
  await p.goto(BASE,{waitUntil:'load',timeout:30000});
  await p.waitForTimeout(14500);
  const d=await p.evaluate(()=>({
    banner:!!document.getElementById('__cloudFail'),
    retryBtn:!!document.getElementById('__cloudRetry'),
    diagBtn:!!document.getElementById('__cloudDiagBtn'),
    bannerText:document.getElementById('__cloudFail')?document.getElementById('__cloudFail').textContent:''
  }));
  chk('C1 云端失败弹提示条',d.banner);
  chk('C2 有重试按钮',d.retryBtn);
  chk('C3 有诊断按钮',d.diagBtn);
  chk('C4 提示文案正确',/云端连接失败/.test(d.bannerText));
  chk('C5 无 pageerror',errs.length===0);
  await ctx.close();
}

console.log('\n结果:',pass+'/'+(pass+fail));
await b.close();
process.exit(fail?1:0);
