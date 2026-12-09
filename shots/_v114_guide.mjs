import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const res=[];const ok=(n,c,e='')=>res.push([c?'PASS':'FAIL',n,e]);
const b=await chromium.launch({channel:'msedge',headless:true});

async function checkPage(url,label){
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
  await p.goto(url,{waitUntil:'load',timeout:30000});
  await p.waitForTimeout(1600);
  await p.evaluate(()=>{document.querySelectorAll('.mask').forEach(m=>m.classList.remove('on','hidden'));try{document.getElementById('mask').style.display='none'}catch(e){}});
  await p.evaluate(()=>{if(typeof rewardOpen==='function')rewardOpen();else document.getElementById('rewardSheet').classList.add('on')});
  await p.waitForTimeout(300);

  // 面板引导文案
  const hint=await p.evaluate(()=>document.getElementById('rwAmtHint').textContent);
  ok(label+' 面板提示改为三步走',/按 3 步走/.test(hint)&&!/在浏览器打开/.test(hint),hint.trim());
  const wxTip=await p.evaluate(()=>document.querySelector('#rwWx .rwTip').textContent);
  ok(label+' 微信码小卡不再说长按直达',!/长按直达/.test(wxTip)&&/3 步/.test(wxTip),wxTip.trim());

  // 打开微信码放大层
  await p.evaluate(()=>document.getElementById('rwWx').click());
  await p.waitForTimeout(400);
  const z=await p.evaluate(()=>{
    const zz=document.getElementById('rwZoom');
    const st=document.getElementById('rwzSteps');
    const box=document.getElementById('rwzImgBox'),im=box.querySelector('img');
    const raw=document.getElementById('rwzRaw');
    const tip=document.getElementById('rwzTip');
    const title=document.getElementById('rwzTitle');
    return {on:zz.classList.contains('on'),
      stepsVisible:getComputedStyle(st).display!=='none',
      stepsText:st.textContent.replace(/\s+/g,' ').trim(),
      stepCount:st.querySelectorAll('.st').length,
      title:title.textContent,
      tip:tip.textContent.replace(/\s+/g,' ').trim(),
      imgOk:im?im.naturalWidth>0:false,
      rawHref:raw?raw.getAttribute('href'):null};
  });
  ok(label+' 微信码放大层可打开',z.on);
  ok(label+' 微信码显示三步引导',z.stepsVisible&&z.stepCount===3,z.stepCount+' 步');
  ok(label+' 标题改为3步走',/3 步走/.test(z.title),z.title);
  ok(label+' 引导含「保存图片」',/保存图片/.test(z.stepsText));
  ok(label+' 引导含「扫一扫」',/扫一扫/.test(z.stepsText));
  ok(label+' 引导含「相册」',/相册/.test(z.stepsText));
  ok(label+' 无错误「长按识别」表述',!/长按识别|长按上方二维码识别|长按直达/.test(z.stepsText+z.tip),z.tip.slice(0,40));
  ok(label+' 有微信限制说明',/微信不支持直接识别/.test(z.stepsText));
  ok(label+' 微信码大图已加载',z.imgOk);
  ok(label+' 原图链接带sharecode',!!(z.rawHref&&z.rawHref.includes('sharecode')),z.rawHref||'');

  // 关闭后打开支付宝码
  await p.evaluate(()=>document.getElementById('rwzClose').click());
  await p.evaluate(()=>document.getElementById('rwAli').click());
  await p.waitForTimeout(300);
  const a=await p.evaluate(()=>{
    const st=document.getElementById('rwzSteps');
    const act=document.getElementById('rwzAct');
    return {stepsHidden:getComputedStyle(st).display==='none',
      actOn:act.classList.contains('on'),
      actText:act.textContent};
  });
  ok(label+' 支付宝码隐藏三步引导',a.stepsHidden);
  ok(label+' 支付宝保留一键直达',a.actOn&&/支付宝/.test(a.actText),a.actText.trim());
  ok(label+' 无JS报错',errs.length===0,errs[0]||'');
  await ctx.close();
}

await checkPage('http://127.0.0.1:4190/index.html?sharecode=DGZL52ZCWR','多文件');
await checkPage('http://127.0.0.1:4190/xiangsheng-single.html?sharecode=DGZL52ZCWR','单文件');
await b.close();
for(const [s,n,e] of res)console.log(s.padEnd(5),n,e?('· '+e):'');
console.log('\n合计',res.filter(r=>r[0]==='PASS').length+'/'+res.length);
