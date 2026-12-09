import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const b=await chromium.launch({channel:'msedge'});
const p=await b.newPage({viewport:{width:390,height:844}});
await p.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html#admin');
await p.waitForTimeout(1200);
await p.fill('#aKey','jiachi2026');await p.click('#aKeyBtn');await p.waitForTimeout(1500);
const r=await p.evaluate(()=>{
  const h=document.documentElement;
  return {adminMode:document.body.classList.contains('adminMode'),
    htmlOv:h.style.overflowY, htmlOvC:getComputedStyle(h).overflowY,
    bodyOvC:getComputedStyle(document.body).overflowY,
    bodyH:getComputedStyle(document.body).height,
    docSH:h.scrollHeight, bodySH:document.body.scrollHeight,
    adminH:document.getElementById('adminRoot').scrollHeight,
    aMainH:document.getElementById('aMain').scrollHeight,
    aMainHidden:document.getElementById('aMain').classList.contains('ahidden')};
});
console.log(JSON.stringify(r,null,1));
await b.close();
