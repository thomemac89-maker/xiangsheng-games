import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;const ok=(n,c,i)=>{console.log((c?'PASS ':'FAIL ')+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto('https://xiangsheng-cards.app.workbuddy.host/lineage.html?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:120000});
await p.waitForTimeout(9000);
const r=await p.evaluate(()=>{
  const zslEdge=EDGES.filter(e=>(e.parent_key==='actor:张三禄'||e.child_key==='actor:张三禄')&&e.parent_key!=='haiqing'&&e.parent_key!=='__bukao__');
  return {
    apex:APEX.map(a=>a.key),
    zslEdge:zslEdge.map(e=>({p:e.parent_key,c:e.child_key,rel:e.rel,st:e.status})),
    zswPar:TREE.par['actor:朱绍文']?TREE.par['actor:朱绍文'].parent_key:null,
    txtZsw:relTextOf('actor:朱绍文'),
    txtSzh:relTextOf('actor:沈春和'),
    edges:EDGES.length
  };
});
ok('塔尖仍是朱绍文/沈春和/阿彦涛', r.apex.length===3&&r.apex[0]==='actor:朱绍文', r.apex);
ok('谱系里没有张三禄的真实师承边（无师无徒，只剩海清标记）', r.zslEdge.length===0, r.zslEdge);
ok('朱绍文没有师父（TREE.par 为空）', r.zswPar===null, r.zswPar);
ok('朱绍文标题：塔尖·第一代 + 别派艺祖注脚', /塔尖/.test(r.txtZsw)&&/第一代/.test(r.txtZsw)&&/别派（非师承）/.test(r.txtZsw), r.txtZsw);
ok('沈春和同为塔尖第一代', /塔尖/.test(r.txtSzh)&&/第一代/.test(r.txtSzh), r.txtSzh);
ok('谱系页无脚本错误', errs.length===0, errs.slice(0,2));
await b.close();
console.log('\n失败 '+fail);process.exit(fail?1:0);
