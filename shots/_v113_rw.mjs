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
  // 打开打赏面板
  await p.evaluate(()=>{if(typeof rewardOpen==='function')rewardOpen();else document.getElementById('rewardSheet').classList.add('on')});
  await p.waitForTimeout(300);
  const sheet=await p.evaluate(()=>{
    const s=document.getElementById('rewardSheet'),cs=getComputedStyle(s);
    return {on:s.classList.contains('on'),backdrop:cs.backdropFilter||cs.webkitBackdropFilter||'none'};
  });
  ok(label+' 打赏面板可打开',sheet.on);
  ok(label+' 打赏面板无模糊合成层',sheet.backdrop==='none'||sheet.backdrop==='',sheet.backdrop);
  // 小图
  const small=await p.evaluate(()=>{
    const im=document.querySelector('#rwWx img');
    return im?{ok:im.naturalWidth>0,w:im.naturalWidth,h:im.naturalHeight,callout:getComputedStyle(im).webkitTouchCallout}:null;
  });
  ok(label+' 微信码小图已加载',!!(small&&small.ok),small?(small.w+'x'+small.h):'no img');
  const srcText=await p.evaluate(()=>fetch(location.href).then(r=>r.text()));
  ok(label+' 大小图均声明touch-callout(default)',/\.rwBox img\{[^}]*touch-callout:\s*default/i.test(srcText)&&/\.rwzImgBox img\{[^}]*touch-callout:\s*default/i.test(srcText));
  // 点开放大层
  await p.evaluate(()=>document.getElementById('rwWx').click());
  await p.waitForTimeout(400);
  const z=await p.evaluate(()=>{
    const zz=document.getElementById('rwZoom'),cs=getComputedStyle(zz);
    const box=document.getElementById('rwzImgBox'),im=box.querySelector('img');
    const raw=document.getElementById('rwzRaw');
    const ics=im?getComputedStyle(im):null;
    return {on:zz.classList.contains('on'),backdrop:cs.backdropFilter||cs.webkitBackdropFilter||'none',
      img:im?{ok:im.naturalWidth>0,w:im.naturalWidth,h:im.naturalHeight,
        objectFit:ics.objectFit,callout:ics.webkitTouchCallout,userSelect:ics.userSelect,
        overflow:getComputedStyle(box).overflow,radius:getComputedStyle(box).borderRadius}:null,
      rawHref:raw?raw.getAttribute('href'):null,rawVisible:raw?getComputedStyle(raw).display!=='none':false};
  });
  ok(label+' 放大层可打开',z.on);
  ok(label+' 放大层无模糊合成层',z.backdrop==='none'||z.backdrop==='',z.backdrop);
  ok(label+' 放大层大图已加载',!!(z.img&&z.img.ok),z.img?(z.img.w+'x'+z.img.h):'no img');
  ok(label+' 大图无object-fit裁剪',!!(z.img&&z.img.objectFit==='fill'),z.img?z.img.objectFit:'');
  ok(label+' 容器无overflow裁剪',!!(z.img&&z.img.overflow==='visible'),z.img?z.img.overflow:'');
  ok(label+' 大图user-select=auto',!!(z.img&&z.img.userSelect==='auto'),z.img?z.img.userSelect:'');
  ok(label+' 打开原图链接存在且带sharecode',!!(z.rawVisible&&z.rawHref&&z.rawHref.includes('sharecode')),z.rawHref||'');
  ok(label+' 无JS报错',errs.length===0,errs[0]||'');
  await ctx.close();
}

await checkPage('http://127.0.0.1:4190/index.html?sharecode=DGZL52ZCWR','多文件');
await checkPage('http://127.0.0.1:4190/xiangsheng-single.html?sharecode=DGZL52ZCWR','单文件');
await b.close();
for(const [s,n,e] of res)console.log(s.padEnd(5),n,e?('· '+e):'');
console.log('\n合计',res.filter(r=>r[0]==='PASS').length+'/'+res.length);
