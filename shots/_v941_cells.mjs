import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const SAVE={lv:50,exp:0,got:{'actor:马三立':6,'actor:侯宝林':3,'actor:朱绍文':2,'actor:岳云鹏':4},man:9000,packs:{classic:5},draws:30};
const FX={'actor:马三立':{owned:['sepia'],fx:'sepia',tex:''},'actor:岳云鹏':{owned:['aurora'],fx:'aurora',tex:''},'actor:侯宝林':{owned:[],fx:'',tex:''}};
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
await ctx.addInitScript(([s,fx])=>{localStorage.setItem('xs_cards_v4',s);localStorage.setItem('xs_card_fx',fx);localStorage.setItem('ann_v940','1')},[JSON.stringify(SAVE),JSON.stringify(FX)]);
const p=await ctx.newPage();
p.on('dialog',d=>d.accept());
await p.goto('http://127.0.0.1:4173/index.html',{waitUntil:'load'});
await p.waitForTimeout(1200);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/我已阅读/.test(x.textContent));if(b)b.click();document.querySelectorAll('.mask.on').forEach(m=>m.classList.remove('on'))});
await p.evaluate(()=>codexBtn.onclick());
await p.waitForTimeout(1000);
for(const nm of ['马三立','岳云鹏','侯宝林']){
  const el=p.locator('.cell',{has:p.locator('.nm',{hasText:nm})}).first();
  const cnt=await el.count();
  if(cnt){await el.scrollIntoViewIfNeeded();await p.waitForTimeout(300);await el.screenshot({path:`_cell_${nm}.png`})}
  console.log(nm, cnt);
}
await b.close();
