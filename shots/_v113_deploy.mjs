import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const res=[];const ok=(n,c,e='')=>res.push([c?'PASS':'FAIL',n,e]);
const b=await chromium.launch({channel:'msedge',headless:true});
async function check(url,label){
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
  await p.goto(url,{waitUntil:'load',timeout:30000});await p.waitForTimeout(2000);
  ok(label+' 启动(ALL>100)',await p.evaluate(()=>typeof ALL==='object'&&ALL.length>100));
  await p.evaluate(()=>{document.querySelectorAll('.mask').forEach(m=>m.classList.remove('on','hidden'));try{document.getElementById('mask').style.display='none'}catch(e){}});
  await p.evaluate(()=>{if(typeof rewardOpen==='function')rewardOpen();else document.getElementById('rewardSheet').classList.add('on')});
  await p.waitForTimeout(300);
  await p.evaluate(()=>document.getElementById('rwWx').click());await p.waitForTimeout(400);
  const z=await p.evaluate(()=>{
    const zz=document.getElementById('rwZoom'),im=document.querySelector('#rwzImgBox img'),raw=document.getElementById('rwzRaw');
    return {zoomOn:zz.classList.contains('on'),imgOk:!!(im&&im.naturalWidth>0),rawOk:!!(raw&&raw.getAttribute('href')&&raw.getAttribute('href').includes('sharecode')),
      backdrop:getComputedStyle(zz).backdropFilter||getComputedStyle(zz).webkitBackdropFilter||'none'};
  });
  ok(label+' 放大层可打开',z.zoomOn);
  ok(label+' 大图已加载',z.imgOk);
  ok(label+' 打开原图链接带sharecode',z.rawOk);
  ok(label+' 无模糊合成层',z.backdrop==='none'||z.backdrop==='',z.backdrop);
  ok(label+' 零JS报错',errs.length===0,errs[0]||'');
  await ctx.close();
}
await check('http://127.0.0.1:4196/index.html?sharecode=DGZL52ZCWR','正式服');
await check('http://127.0.0.1:4196/xiangsheng-single.html?sharecode=DGZL52ZCWR','正式单文件');
await check('http://127.0.0.1:4195/index.html?sharecode=F7WX7CXHM5','测试服');
await b.close();
for(const [s,n,e] of res)console.log(s.padEnd(5),n,e?('· '+e):'');
console.log('\n合计',res.filter(r=>r[0]==='PASS').length+'/'+res.length);
