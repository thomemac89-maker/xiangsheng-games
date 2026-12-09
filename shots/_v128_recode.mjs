/* 改存档码：HF1402K9M4 → ruoqiqiqi */
import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
const OLD='HF1402K9M4',NEW='ruoqiqiqi';
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage();
p.on('dialog',async d=>{try{await d.accept()}catch(_){}});
await p.goto('http://127.0.0.1:4190/index.html',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(2500);
await p.evaluate(()=>{const m=document.getElementById('annMask');if(m&&m.style.display!=='none')document.getElementById('annOk').click();const d=document.getElementById('mask');if(d&&!d.classList.contains('hidden'))document.getElementById('okBtn').click()});
const out=await p.evaluate(async o=>{
  const {data,error}=await cloud.database.rpc('xs_save_get',{p_code:o.OLD});
  if(error)return {err:'读取旧码失败:'+String(error.message||error)};
  if(!data)return {err:'旧码存档为空'};
  data.cloud={on:true,code:o.NEW};
  const {error:e2}=await cloud.database.rpc('xs_save_put',{p_code:o.NEW,p_data:data});
  if(e2)return {err:'写入新码失败:'+String(e2.message||e2)};
  const {data:v,error:e3}=await cloud.database.rpc('xs_save_get',{p_code:o.NEW});
  if(e3||!v)return {err:'新码验证失败'};
  let n=0;Object.keys(v.got||{}).forEach(()=>n++);
  return {n,man:v.man,draws:v.draws,chu:v.chu,cloud:v.cloud};
},{OLD,NEW});
console.log(JSON.stringify(out,null,1));
if(out.err){console.log('❌ '+out.err);await b.close();process.exit(1)}
await b.close();
console.log('✅ 新码就绪');
