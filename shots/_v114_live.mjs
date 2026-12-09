import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const res=[];const ok=(n,c,e='')=>res.push([c?'PASS':'FAIL',n,e]);
const b=await chromium.launch({channel:'msedge',headless:true});

async function check(url,label){
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,140)));
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForTimeout(3000);
  await p.evaluate(()=>{document.querySelectorAll('.mask').forEach(m=>m.classList.remove('on','hidden'));try{document.getElementById('mask').style.display='none'}catch(e){}});
  const has=await p.evaluate(()=>!!document.getElementById('rwWx'));
  if(!has){ok(label+' 页面加载出打赏入口',false,'no rwWx');await ctx.close();return}
  await p.evaluate(()=>{const r=document.getElementById('rewardSheet');if(r)r.classList.add('on')});
  await p.evaluate(()=>document.getElementById('rwWx').click());
  await p.waitForTimeout(500);
  const z=await p.evaluate(()=>{
    const st=document.getElementById('rwzSteps');
    const im=document.querySelector('#rwzImgBox img');
    return {on:document.getElementById('rwZoom').classList.contains('on'),
      steps:getComputedStyle(st).display!=='none',n:st.querySelectorAll('.st').length,
      text:st.textContent.replace(/\s+/g,' ').trim(),imgOk:im?im.naturalWidth>0:false,
      imgSrc:im?im.src:''};
  });
  ok(label+' 线上放大层打开',z.on);
  ok(label+' 线上三步引导显示',z.steps&&z.n===3,z.n+'步');
  ok(label+' 线上引导文案完整',/保存图片/.test(z.text)&&/扫一扫/.test(z.text)&&/相册/.test(z.text));
  ok(label+' 线上无错误长按识别表述',!/长按识别|长按直达/.test(z.text));
  ok(label+' 线上收款码图加载',z.imgOk,z.imgSrc.slice(0,90));
  ok(label+' 线上原图链接带sharecode',/sharecode/.test(z.imgSrc));
  ok(label+' 无JS报错',errs.length===0,errs[0]||'');
  await ctx.close();
}

await check('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR','正式站');
await check('https://xiangsheng-battle-test.app.workbuddy.host/?sharecode=F7WX7CXHM5','测试站');
await b.close();
for(const [s,n,e] of res)console.log(s.padEnd(5),n,e?('· '+e):'');
console.log('\n合计',res.filter(r=>r[0]==='PASS').length+'/'+res.length);
