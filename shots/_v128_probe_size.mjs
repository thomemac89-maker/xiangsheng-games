/* 找网关请求体上限：递增 img 载荷直接 insert，探针行事后清理 */
import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage();
p.on('dialog',async d=>{try{await d.accept()}catch(_){}});
await p.goto('http://127.0.0.1:4190/index.html',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(2500);
await p.evaluate(()=>{const m=document.getElementById('annMask');if(m&&m.style.display!=='none')document.getElementById('annOk').click();const d=document.getElementById('mask');if(d&&!d.classList.contains('hidden'))document.getElementById('okBtn').click()});
const res=await p.evaluate(async ()=>{
  const out=[];
  /* 真实照片风格：600×840 jpeg，不同 q 和缩放级别 */
  const mk=(q,W,H)=>{
    const cv=document.createElement('canvas');cv.width=W;cv.height=H;
    const c=cv.getContext('2d');
    for(let i=0;i<150;i++){c.fillStyle='rgb('+((Math.random()*255)|0)+','+((Math.random()*255)|0)+','+((Math.random()*255)|0)+')';c.fillRect(Math.random()*W,Math.random()*H,50,50)}
    return cv.toDataURL('image/jpeg',q);
  };
  const cases=[[0.8,600,840,'现行 openCrop 参数'],[0.7,600,840,'q0.7'],[0.6,500,700,'q0.6 500x700'],[0.85,600,840,'q0.85']];
  for(const [q,W,H,label] of cases){
    const img=mk(q,W,H);
    const total=JSON.stringify({v:1,t:'__probe',ty:'photo',img,direct:true,probe:1}).length;
    const t0=Date.now();
    let ok=false,err='';
    try{
      const {error}=await cloud.database.from('xs_feedback').insert({kind:'corr',target:'__size_probe',status:'rej',payload:{v:1,t:'__probe',ty:'photo',img,direct:true,probe:1}});
      ok=!error;err=error?String(error.message||error).slice(0,150):'';
    }catch(e){ok=false;err=String(e).slice(0,150)}
    out.push({label,imgKB:(img.length/1024).toFixed(0),totalKB:(total/1024).toFixed(0),ok,err,ms:Date.now()-t0});
  }
  /* 超大探测：300KB / 600KB / 1MB / 2MB 填充 */
  for(const kb of [300,600,1000,2000]){
    let img=mk(0.9,600,840);
    while(img.length<kb*1024)img+='A';
    let ok=false,err='';
    try{
      const {error}=await cloud.database.from('xs_feedback').insert({kind:'corr',target:'__size_probe',status:'rej',payload:{v:1,t:'__probe',ty:'photo',img,direct:true,probe:kb}});
      ok=!error;err=error?String(error.message||error).slice(0,150):'';
    }catch(e){ok=false;err=String(e).slice(0,150)}
    out.push({label:'填充 '+kb+'KB',imgKB:(img.length/1024).toFixed(0),totalKB:(img.length/1024).toFixed(0),ok,err,ms:0});
  }
  return out;
});
res.forEach(x=>console.log((x.ok?'✅':'❌')+' '+x.label+' · 图'+x.imgKB+'KB · 总载荷'+x.totalKB+'KB · '+(x.err||'成功 '+x.ms+'ms')));
await b.close();
