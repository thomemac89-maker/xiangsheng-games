import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{try{localStorage.setItem('ann_v12490','1')}catch(e){}});
const p=await ctx.newPage();
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:120000});
await p.waitForTimeout(9000);
const r=await p.evaluate(()=>{
  const edges=LIN_EDGES.filter(e=>e&&e.note&&/作者定谱|审查站/.test(e.note));
  const hit=edges[0];
  const card=ALL.find(c=>c.key===hit.child_key)||{key:hit.child_key,name:'',type:'actor'};
  const el=buildLinSlot(card);
  const sub=el.querySelector('.linSub');
  return {n:edges.length, note:hit.note, rel:hit.rel, child:hit.child_key,
    clean:linNoteClean(hit.note), sub:sub?sub.textContent:null};
});
console.log(JSON.stringify(r,null,1));
await b.close();
