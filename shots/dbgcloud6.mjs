import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const BASE='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage();
await page.goto(BASE);await page.waitForTimeout(2500);
const r=await page.evaluate(()=>({
  handler:String(document.getElementById('aKeyBtn').onclick).slice(0,300),
  hasFn:typeof aCloudLoad,
  src:(()=>{const s=document.body.innerHTML;return s.includes('aCloudLoad')?'html-has':'html-no'})()
}));
console.log(JSON.stringify(r,null,1));
await browser.close();
