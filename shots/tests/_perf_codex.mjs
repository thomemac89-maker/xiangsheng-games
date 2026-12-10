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
  const out={cards:ALL.length,got:Object.keys(save.got||{}).length,edges:LIN_EDGES.length,allImg:0};
  const t=(fn)=>{const a=performance.now();fn();return +(performance.now()-a).toFixed(1)};
  out.rare=t(()=>{curSortMode='rare';buildGrid()});
  out.py=t(()=>{curSortMode='py';buildGrid()});
  out.gen1=t(()=>{curSortMode='gen';_GEN_CACHE=null;buildGrid()});
  out.gen2=t(()=>{curSortMode='gen';buildGrid()});
  out.rare2=t(()=>{curSortMode='rare';buildGrid()});
  out.cells=document.querySelectorAll('#grid .cell').length;
  out.nodes=document.querySelectorAll('#grid *').length;
  // 单点热点
  out.linParents=t(()=>{ALL.forEach(c=>{if(c.type==='actor'){linParentsOf(linBaseKey(c));linHaiqingOf(linBaseKey(c))}})});
  out.lc=t(()=>{const a=ALL.slice(0,600).map(c=>c.name);a.sort((x,y)=>x.localeCompare(y,'zh-Hans-CN-u-co-pinyin'))});
  const col=new Intl.Collator('zh-Hans-CN-u-co-pinyin');
  out.col=t(()=>{const a=ALL.slice(0,600).map(c=>c.name);a.sort(col.compare)});
  out.cover=t(()=>{ALL.forEach(c=>{if(save.got[c.key])coverImg(c)})});
  return out;
});
console.log(JSON.stringify(r,null,1));
await b.close();
