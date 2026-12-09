import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const page=await b.newPage({viewport:{width:1280,height:800}});
const errs=[];
page.on('pageerror',e=>errs.push(String(e)));
page.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
await page.goto('http://localhost:8791/lineage.html');
await page.waitForTimeout(3500);
const r=await page.evaluate(()=>({
  edges:EDGES.length,
  nodes:document.querySelectorAll('.node').length,
  paths:document.querySelectorAll('#links path').length,
  labels:document.querySelectorAll('.elabel').length,
  layers:document.querySelectorAll('.layer').length,
  rootNode:!!document.querySelector('.node.root'),
  scale, tx:Math.round(tx), ty:Math.round(ty),
  cloud:!!cloud,
  names:[...document.querySelectorAll('.node .cap')].map(e=>e.textContent).slice(0,12)
}));
console.log('LOCAL',JSON.stringify(r));
console.log('ERRS',errs.length,errs.slice(0,5));
await page.screenshot({path:'lineage_local.png',fullPage:false});
await b.close();
