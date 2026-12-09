import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
await ctx.addInitScript(()=>{localStorage.setItem('lin_pass','1');localStorage.setItem('lin_view_v2','canvas')});
const p=await ctx.newPage();
await p.goto('http://127.0.0.1:4185/lineage.html',{waitUntil:'load'});
await p.waitForTimeout(4000);
await p.evaluate(()=>{const st=document.getElementById('sideToggle');st&&st.click()});
await p.waitForTimeout(500);
await p.screenshot({path:'_v942_final.png'});
// 展开到第三代看效果
await p.evaluate(()=>{EXPAND=new Set(APEX_KEY);Object.keys(TREE.gen).forEach(k=>{if(TREE.reach[k]&&TREE.gen[k]<=3)EXPAND.add(k)});saveExpand();layoutTree();render();fit()});
await p.waitForTimeout(800);
await p.screenshot({path:'_v942_gen3.png'});
await b.close();
console.log('done');
