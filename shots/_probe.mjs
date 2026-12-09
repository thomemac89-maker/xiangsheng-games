import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://127.0.0.1:4173/index.html',{waitUntil:'load'});
await p.waitForTimeout(2000);
console.log(await p.evaluate(()=>({
  ids:[...document.querySelectorAll('[id]')].map(x=>x.id).filter(x=>/codex|nav|foot|detail|fx|bl|lin|rw/i.test(x)),
  ready:typeof ALL, cells:document.querySelectorAll('.cell').length,
  bodyStart:document.body.innerText.slice(0,120)
})));
await p.screenshot({path:'_probe.png'});
await b.close();
