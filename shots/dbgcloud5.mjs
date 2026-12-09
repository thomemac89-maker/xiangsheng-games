import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const BASE='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage();
page.on('pageerror',e=>console.log('[err]',e.message.slice(0,200)));
await page.goto(BASE);await page.waitForTimeout(2500);
await page.evaluate(()=>{
  window.__calls=[];
  const orig=aCloudLoad;
  window.aCloudLoad=function(...a){window.__calls.push('call@'+Date.now()%100000);return orig.apply(this,a)};
  const origRender=aCloudRender;
  window.aCloudRender=function(...a){window.__calls.push('render:'+(a[0]||[]).length);return origRender.apply(this,a)};
});
await page.fill('#aKey','jiachi2026');
await page.click('#aKeyBtn');
await page.waitForTimeout(3000);
const st=await page.evaluate(()=>({calls:window.__calls,stat:document.getElementById('aCloudStat').textContent,gate:!document.getElementById('aGate').classList.contains('ahidden')}));
console.log(JSON.stringify(st,null,1));
await browser.close();
