import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();
p.on('pageerror',e=>console.log('PAGEERR',String(e).slice(0,300)));
await p.goto('http://127.0.0.1:4221/index.html',{waitUntil:'load',timeout:120000});
await p.waitForTimeout(6000);
const r=await p.evaluate(()=>{
  save.cloud=save.cloud||{};save.cloud.on=true;save.cloud.code='UITESTCODE';
  save.got=save.got||{};
  ALL.filter(c=>['SR','SSR','UR'].includes(c.rare)).slice(0,5).forEach(c=>save.got[c.key]=2);
  try{openMjrPanel();return {ok:true,shown:!!document.getElementById('__swapUI'),inner:document.getElementById('__swapUI')?.innerText.slice(0,80)}}catch(e){return{ok:false,ex:String(e).slice(0,300),stack:String(e.stack).slice(0,400)}}
});
console.log('PLAIN',JSON.stringify(r,null,1));
await b.close();
