import { chromium } from 'playwright';
const browser=await chromium.launch();
const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
await ctx.route('**/*',r=>{const u=r.request().url();return (u.startsWith('http://127.0.0.1:8814')||u.startsWith('data:')||u==='about:blank')?r.continue():r.abort();});
const page=await ctx.newPage();
await page.addInitScript(()=>{localStorage.clear();localStorage.setItem('ann_v1215','1');localStorage.setItem('xs_cards_v4',JSON.stringify({seen:true,man:0,chu:5,packs:{classic:5},got:{'pair:lxH':1,'sx:sx1':1},lv:1,exp:0,draws:0,ach:{},author10:false}));});
await page.goto('http://127.0.0.1:8814/index.html',{waitUntil:'load',timeout:60000});
await page.waitForTimeout(1400);
await page.evaluate(()=>document.getElementById('codexBtn').click());
await page.waitForTimeout(600);
await page.fill('#codexSearch','裘英俊');
await page.waitForTimeout(700);
await page.screenshot({path:'shots_v1294/codex_search.png'});
const info=await page.evaluate(()=>{
  const cells=[...document.querySelectorAll('.cell')].map(c=>c.innerText.replace(/\n/g,' '));
  const txt=document.getElementById('codexSheet').innerText;
  return {cells:cells.slice(0,12),hasLx:/裂穴[\s\S]*裘英俊·高峰/.test(txt),txt:txt.slice(0,400)};
});
console.log(JSON.stringify(info,null,1));
const hit=page.locator('.cell').filter({hasText:'裘英俊·高峰'}).first();
if(await hit.count()){await hit.click();await page.waitForTimeout(600);await page.screenshot({path:'shots_v1294/codex_detail.png'});}
await browser.close();
