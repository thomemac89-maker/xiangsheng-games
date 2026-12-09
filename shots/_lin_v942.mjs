import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const res=[];const ok=(n,c,e='')=>res.push([c?'PASS':'FAIL',n,e]);
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{localStorage.setItem('lin_pass','1');localStorage.setItem('lin_view_v2','canvas')});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
await p.goto('http://127.0.0.1:4173/lineage.html',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(4500);
const st=await p.evaluate(()=>({
  zikeChips:document.querySelectorAll('#zikeBar button').length,
  nodes:document.querySelectorAll('.node').length,
  zikeTags:[...document.querySelectorAll('.zikeTag')].map(x=>x.textContent).slice(0,10),
  rowCount:document.querySelectorAll('#svg path.edge-line').length
}));
ok('字科筛选条存在',st.zikeChips===10,'chips='+st.zikeChips);
await p.evaluate(()=>{EXPAND=new Set(APEX_KEY);Object.keys(TREE.gen).forEach(k=>{if(TREE.reach[k])EXPAND.add(k)});saveExpand();layoutTree();render();fit()});
await p.waitForTimeout(1200);
const st2=await p.evaluate(()=>({nodes:document.querySelectorAll('.node').length,
  tags:[...document.querySelectorAll('.zikeTag')].map(x=>x.textContent).slice(0,12),
  paths:document.querySelectorAll('#svg path.edge-line').length}));
ok('全展开有节点',st2.nodes>80,'nodes='+st2.nodes);
ok('字科角标出现',st2.tags.length>40,'tags='+st2.tags.length+' '+st2.tags.slice(0,10).join(''));
ok('字科角标出现',st.zikeTags.length>20,'tags='+st.zikeTags.length+' '+st.zikeTags.slice(0,8).join(''));
// 点「九」筛选
await p.evaluate(()=>document.querySelector('#zikeBar button[data-zk="九"]').click());await p.waitForTimeout(1200);
const f1=await p.evaluate(()=>{
  const nodes=[...document.querySelectorAll('.node')];
  const gdIdx=nodes.findIndex(n=>n.dataset.key==='actor:郭德纲');
  // 找郭德纲的直接孩子节点（第3代，师承郭德纲的）
  const kids=nodes.filter(n=>{const pe=TREE.par[n.dataset.key];return pe&&pe.parent_key==='actor:郭德纲'});
  const names=kids.map(n=>nmOf(n.dataset.key));
  return {total:nodes.length,gdKids:names.length,names,badges:[...document.querySelectorAll('.zikeTag')].map(x=>x.textContent)};
});
ok('筛选九字科只剩九科', f1.gdKids>5 && f1.names.every(n=>n.includes('九')), JSON.stringify(f1.names));
// 全部字科恢复
await p.evaluate(()=>document.querySelector('#zikeBar button[data-zk=""]').click());await p.waitForTimeout(1200);
const f2=await p.evaluate(()=>{const nodes=[...document.querySelectorAll('.node')];
  const kids=nodes.filter(n=>{const pe=TREE.par[n.dataset.key];return pe&&pe.parent_key==='actor:郭德纲'});
  return kids.length});
ok('恢复全部字科', f2>50,'gdKids='+f2);
// 树纵向间距
const geo=await p.evaluate(()=>{const ns=[...document.querySelectorAll('.node')];
  const ys=[...new Set(ns.map(n=>Math.round(parseFloat(n.style.top))))].sort((a,b)=>a-b);
  return {diffs:ys.slice(1,4).map((y,i)=>y-ys[i]),minY:ys[0],maxY:ys[ys.length-1]}});
ok('代际行距拉长到310', geo.diffs.length===0||geo.diffs.every(d=>d===310||d===620), JSON.stringify(geo));
ok('无 JS 报错', errs.length===0, errs[0]||'');
await p.screenshot({path:'_v942_canvas.png'});
await b.close();
for(const [s,n,e] of res)console.log(s.padEnd(5),n,e?('· '+e):'');
console.log('\n合计',res.filter(r=>r[0]==='PASS').length+'/'+res.length);
