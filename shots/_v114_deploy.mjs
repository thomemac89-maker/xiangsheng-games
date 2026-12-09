import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const res=[];const ok=(n,c,e='')=>res.push([c?'PASS':'FAIL',n,e]);
const b=await chromium.launch({channel:'msedge',headless:true});

async function check(url,label){
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,140)));
  await p.goto(url,{waitUntil:'load',timeout:30000});
  await p.waitForTimeout(1600);
  await p.evaluate(()=>{document.querySelectorAll('.mask').forEach(m=>m.classList.remove('on','hidden'));try{document.getElementById('mask').style.display='none'}catch(e){}});
  await p.evaluate(()=>{const r=document.getElementById('rewardSheet');if(r)r.classList.add('on')});
  await p.waitForTimeout(250);
  // 微信码放大层
  await p.evaluate(()=>document.getElementById('rwWx').click());
  await p.waitForTimeout(350);
  const z=await p.evaluate(()=>{
    const st=document.getElementById('rwzSteps');
    const im=document.querySelector('#rwzImgBox img');
    const raw=document.getElementById('rwzRaw');
    return {on:document.getElementById('rwZoom').classList.contains('on'),
      steps:getComputedStyle(st).display!=='none',
      n:st.querySelectorAll('.st').length,
      text:st.textContent.replace(/\s+/g,' ').trim(),
      imgOk:im?im.naturalWidth>0:false,
      rawOk:!!(raw&&raw.getAttribute('href')&&raw.getAttribute('href').includes('sharecode'))};
  });
  ok(label+' 放大层打开',z.on);
  ok(label+' 三步引导显示',z.steps&&z.n===3,z.n+'步');
  ok(label+' 文案含保存图片/扫一扫/相册',/保存图片/.test(z.text)&&/扫一扫/.test(z.text)&&/相册/.test(z.text));
  ok(label+' 含微信限制说明',/微信不支持直接识别/.test(z.text));
  ok(label+' 无错误长按识别表述',!/长按识别|长按直达/.test(z.text));
  ok(label+' 二维码图加载',z.imgOk);
  ok(label+' 原图链接带sharecode',z.rawOk);
  // 支付宝
  await p.evaluate(()=>document.getElementById('rwzClose').click());
  await p.evaluate(()=>document.getElementById('rwAli').click());
  await p.waitForTimeout(250);
  const a=await p.evaluate(()=>({
    hidden:getComputedStyle(document.getElementById('rwzSteps')).display==='none',
    act:document.getElementById('rwzAct').classList.contains('on')}));
  ok(label+' 支付宝隐藏引导且保留直达',a.hidden&&a.act);
  ok(label+' 无JS报错',errs.length===0,errs[0]||'');
  await ctx.close();
}

await check('http://127.0.0.1:4196/index.html?sharecode=X','正式多文件');
await check('http://127.0.0.1:4196/xiangsheng-single.html?sharecode=X','正式单文件');
await check('http://127.0.0.1:4195/index.html?sharecode=X','测试多文件');
await check('http://127.0.0.1:4195/xiangsheng-single.html?sharecode=X','测试单文件');
await b.close();
for(const [s,n,e] of res)console.log(s.padEnd(5),n,e?('· '+e):'');
console.log('\n合计',res.filter(r=>r[0]==='PASS').length+'/'+res.length);
