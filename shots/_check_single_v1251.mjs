import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const URL = 'file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/xiangsheng-single.html';
const b = await chromium.launch({ channel:'msedge', headless:true });
const ctx = await b.newContext({ viewport:{width:390,height:844} });
const p = await ctx.newPage();
const errs=[]; p.on('pageerror',e=>errs.push('PE:'+String(e).slice(0,180)));
p.on('console',m=>{ if(m.type()==='error') errs.push('CE:'+m.text().slice(0,180)); });
await p.goto(URL,{waitUntil:'load',timeout:90000});
await p.waitForTimeout(6000);
const s = await p.evaluate(()=>({
  hasBakedOvr: typeof BAKED_OVR!=='undefined' && !!BAKED_OVR ? BAKED_OVR.length : 'UNDEF',
  hasBakedCards: typeof BAKED_CARDS!=='undefined' && !!BAKED_CARDS ? BAKED_CARDS.length : 'UNDEF',
  ALL: typeof window.ALL!=='undefined' ? window.ALL.length : '?',
  CODEX: typeof CODEX_ALL!=='undefined' ? CODEX_ALL.length : '?',
  ztqRare: (window.ALL ? ((window.ALL.find(x=>x.name==='张天奇')||{}).rare) : '?'),
  capyBridge: !!window.__XS_CAPY__,
  capyCss: !!document.getElementById('capy-css'),
  capyJs: !!document.getElementById('capy-js'),
  maskZ: (()=>{const m=document.getElementById('mask');return m?getComputedStyle(m).zIndex:'?'})()
}));
console.log('SINGLE_OFFLINE',JSON.stringify(s));
console.log('ERRS',JSON.stringify(errs.slice(0,6)),'count',errs.length);
await b.close();
