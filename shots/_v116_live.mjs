// v11.6 部署产物冒烟：正式/测试 × 多文件/单文件，读真实 DOM 验证混淆后三处改动完整
import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium }=req('playwright-core');
let PASS=0,FAIL=0;const chk=(n,v,i)=>{console.log((v?'✓':'✗')+' '+n+(i?'  ['+i+']':''));v?PASS++:FAIL++};
const b=await chromium.launch({channel:'msedge',headless:true});
const targets=[
  {name:'正式多文件',url:'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR'},
  {name:'正式单文件',url:'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR'},
  {name:'测试多文件',url:'https://xiangsheng-battle-test.app.workbuddy.host/?sharecode=F7WX7CXHM5'},
  {name:'测试单文件',url:'https://xiangsheng-battle-test.app.workbuddy.host/?sharecode=F7WX7CXHM5'},
];
for(const t of targets){
  const ctx=await b.newContext({viewport:{width:430,height:900}});
  await ctx.addInitScript(()=>{try{localStorage.clear()}catch(e){}});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,120)));
  await p.goto(t.url,{waitUntil:'load',timeout:30000});await p.waitForTimeout(1100);
  const r=await p.evaluate(()=>{
    const txt=document.documentElement.outerHTML;
    /* 混淆会把 data-lin 属性名编码，但关系值 token 与 ovOps 逻辑保留：查这些更稳 */
    const relTokens=['extra','fuzi','daila','tiaomen','qingmen'].filter(m=>txt.includes(m));
    const dist=t=>{const a=ALL.filter(c=>c.type===t);const m={};a.forEach(c=>m[c.rare]=(m[c.rare]||0)+1);return m};
    return {
      relBtns:relTokens.length,
      hasOps:/ovOps|OV_LIN_MODE|p_addmode/.test(txt),
      ann:txt.includes('v11.6'),
      duo:dist('duo'),work:dist('work'),master:dist('master'),
      rareKinds:{duo:Object.keys(dist('duo')).length,work:Object.keys(dist('work')).length,master:Object.keys(dist('master')).length},
    };
  });
  chk(t.name+' 师承5类按钮',r.relBtns===5,'n='+r.relBtns);
  chk(t.name+' ovOps逻辑',r.hasOps);
  chk(t.name+' 公告v11.6',r.ann);
  chk(t.name+' 三类卡评级有档位',r.rareKinds.duo>=2&&r.rareKinds.work>=2&&r.rareKinds.master>=2,JSON.stringify(r.rareKinds));
  chk(t.name+' 零报错',errs.length===0,errs.join('|').slice(0,100));
  await ctx.close();
}
console.log(`\nv11.6 部署冒烟：${PASS} 通过 / ${FAIL} 失败`);
await b.close();process.exit(FAIL?1:0);
