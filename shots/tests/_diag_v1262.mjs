import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL='http://127.0.0.1:4220/index.html?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();
p.on('console',m=>{if(m.type()==='error'||m.text().includes('rare'))console.log('CONSOLE',m.type(),m.text().slice(0,200))});
p.on('pageerror',e=>console.log('PAGEERR',String(e).slice(0,200)));
p.on('requestfailed',r=>console.log('REQFAIL',r.url().slice(0,120),r.failure()?.errorText));
await p.goto(URL,{waitUntil:'load',timeout:120000});
await p.waitForTimeout(8000);
const st=await p.evaluate(async()=>{
  const code=tradeCode();
  let rareRpc=null;
  try{const pairs=ALL.filter(c=>c.key&&c.rare).map(c=>[c.key,c.rare]);const r=await cloud.database.rpc('xs_card_rare_set_v1',{p_ver:XS_VER,p_pairs:pairs});rareRpc={err:r&&r.error?String(JSON.stringify(r.error)).slice(0,200):null,data:r&&r.data};}catch(e){rareRpc={ex:String(e).slice(0,200)}}
  return {code, rareLocal:localStorage.getItem('xs_rare_ver'), keysLocal:localStorage.getItem('xs_keys_ver'), rareRpc, cloud:!!cloud};
});
console.log('STATE',JSON.stringify(st,null,1));
// 手动调用 openMjrPanel 看是否 return
const r2=await p.evaluate(()=>{try{openMjrPanel();return {ok:true,shown:!!document.getElementById('__swapUI')}}catch(e){return {ok:false,ex:String(e).slice(0,200)}}});
console.log('OPEN',JSON.stringify(r2));
await b.close();
