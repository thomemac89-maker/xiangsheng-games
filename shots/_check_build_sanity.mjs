import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const b = await chromium.launch({ channel:'msedge', headless:true });
const p = await b.newPage({ viewport:{width:390,height:844} });
const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
await p.goto('http://127.0.0.1:4194/index.html?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:60000});
await p.waitForTimeout(4500);
const s = await p.evaluate(()=>{
  const bb=document.getElementById('battleBtn');
  const beta=document.getElementById('betaBtn');
  const ann=document.querySelector('#annMask');
  return {
    battleBtn: bb? {disp:getComputedStyle(bb).display, vis:getComputedStyle(bb).visibility}: null,
    betaBtn: beta? {disp:getComputedStyle(beta).display}: null,
    annVersion: (document.querySelector('#annBody')||{}).textContent?.match(/v12\.\d+/g)?.slice(-1) || null,
    ALL: window.ALL?window.ALL.length:'?'
  };
});
console.log('SANITY',JSON.stringify(s),'ERRS',JSON.stringify(errs));
await b.close();
