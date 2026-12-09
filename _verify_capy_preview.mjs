import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const URL = 'file:///C:/Users/12464/WorkBuddy/2026-12-03-12-42-42/pack-lab/preview-capybara.html';
const b = await chromium.launch({ channel:'msedge', headless:true });
const p = await b.newPage({ viewport:{width:430,height:900}, deviceScaleFactor:2 });
const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
await p.goto(URL,{waitUntil:'load',timeout:60000});
await p.waitForTimeout(1200);
const before = await p.evaluate(()=>({
  buy: (document.getElementById('buy')||{}).textContent,
  capyShow: document.getElementById('capy').classList.contains('show'),
  imgOK: (()=>{const i=document.querySelector('#capy img');return i?{complete:i.complete,w:i.naturalWidth,h:i.naturalHeight}:null})()
}));
// 点购买
await p.evaluate(()=>document.getElementById('buy').click());
await p.waitForTimeout(300);
const afterBuy = await p.evaluate(()=>({buy:document.getElementById('buy').textContent, owned:document.getElementById('buy').classList.contains('owned')}));
// 点卡面触发
await p.evaluate(()=>document.getElementById('card').click());
await p.waitForTimeout(1800);
const peak = await p.evaluate(()=>({
  show: document.getElementById('capy').classList.contains('show'),
  opacity: getComputedStyle(document.getElementById('capy')).opacity,
  tilt: document.getElementById('card').classList.contains('tilt'),
  imgOK: (()=>{const i=document.querySelector('#capy img');return i?{complete:i.complete,w:i.naturalWidth,h:i.naturalHeight}:null})()
}));
await p.screenshot({path:'shots/_preview_peak_check.png'});
await p.waitForTimeout(2600);
const after = await p.evaluate(()=>({show:document.getElementById('capy').classList.contains('show'), opacity:getComputedStyle(document.getElementById('capy')).opacity}));
console.log('BEFORE',JSON.stringify(before));
console.log('AFTER_BUY',JSON.stringify(afterBuy));
console.log('PEAK_1P8S',JSON.stringify(peak));
console.log('AFTER_4P4S',JSON.stringify(after));
console.log('ERRS',JSON.stringify(errs));
await b.close();
