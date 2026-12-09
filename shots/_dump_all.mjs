import { createRequire } from 'module';
import fs from 'fs';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel:'msedge', headless:true });
const p = await b.newPage({viewport:{width:390,height:844}});
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:90000});
await p.waitForFunction(()=>window.ALL&&window.ALL.length>1000,{timeout:60000});
await p.waitForTimeout(5000);
const out = await p.evaluate(()=>({
  n: window.ALL.length,
  cards: window.ALL.map(c=>({key:c.key,name:c.name,rare:c.rare,type:c.type}))
}));
fs.writeFileSync('_all_live.json',JSON.stringify(out),'utf8');
console.log('dumped',out.n);
await b.close();
