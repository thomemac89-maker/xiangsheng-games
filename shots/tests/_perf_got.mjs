import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{try{localStorage.setItem('ann_v12490','1')}catch(e){}});
const p=await ctx.newPage();
await p.goto(process.argv[2]||'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:120000});
await p.waitForTimeout(9000);
const r=await p.evaluate(()=>{
  try{dismissDisclaimer()}catch(e){}
  try{$('annMask').style.display='none'}catch(e){}
  const out={};
  // 模拟老玩家：前 900 张已拥有（只在内存里，不写存档）
  ALL.slice(0,900).forEach(c=>save.got[c.key]=(save.got[c.key]||1));
  out.got=Object.keys(save.got).length;
  const t=(fn)=>{const a=performance.now();fn();return +(performance.now()-a).toFixed(1)};
  out.rare=t(()=>{curSortMode='rare';buildGrid()});
  out.py=t(()=>{curSortMode='py';buildGrid()});
  out.gen=t(()=>{curSortMode='gen';_GEN_CACHE=null;buildGrid()});
  out.cells=document.querySelectorAll('#grid .cell').length;
  out.linParents=t(()=>{ALL.forEach(c=>{if(c.type==='actor'){linParentsOf(linBaseKey(c));linHaiqingOf(linBaseKey(c))}})});
  return out;
});
console.log(JSON.stringify(r,null,1));
await b.close();
