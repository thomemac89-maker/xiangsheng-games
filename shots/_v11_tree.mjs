// v11 竖谱视图回归：手机视口默认竖谱、竖线横折、整树可见、展开可用
import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium }=req('playwright-core');
let PASS=0,FAIL=0;const chk=(n,v,i)=>{console.log((v?'✓':'✗')+' '+n+(i?'  ['+i+']':''));v?PASS++:FAIL++};
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{try{localStorage.clear();localStorage.setItem('lin_pass','1')}catch(e){}});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
await p.goto('http://127.0.0.1:4173/lineage.html',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(2200);
// 解锁口令
const gate=await p.evaluate(()=>{const g=document.getElementById('gatePass');if(g){g.value='jiachi2026';const b=document.getElementById('gateBtn');if(b)b.click();return true}return false});
await p.waitForTimeout(1800);
const st=await p.evaluate(()=>({view:VIEW_MODE,nodes:document.querySelectorAll('.node').length,edges:document.querySelectorAll('.edge-line').length,scale,paths:[...document.querySelectorAll('.edge-line')].slice(0,3).map(x=>x.getAttribute('d'))}));
chk('手机默认竖谱视图',st.view==='tree','view='+st.view);
chk('竖谱有节点渲染',st.nodes>0,'nodes='+st.nodes);
chk('竖谱有连线渲染',st.edges>0,'edges='+st.edges);
chk('连线是横折(含L指令)',st.paths.length>0&&st.paths.every(d=>/L/.test(d||'')&&!/C/.test(d||'')),st.paths[0]);
// 整树可见性：所有节点的屏幕坐标落在视口内（fit 后）
const vis=await p.evaluate(()=>{
  const els=[...document.querySelectorAll('.node')];
  const inside=els.filter(el=>{const r=el.getBoundingClientRect();return r.left>=-5&&r.top>=-5&&r.right<=innerWidth+5&&r.bottom<=innerHeight+5});
  return {total:els.length,inside:inside.length,scale};
});
chk('fit 后整树在屏内',vis.total===vis.inside,'inside='+vis.inside+'/'+vis.total);
// 展开一支
const exp=await p.evaluate(()=>{
  const tag=document.querySelector('.node .expTag:not(.open)');
  if(!tag)return {ok:false};
  const el=tag.closest('.node'),k=el.dataset.key,before=document.querySelectorAll('.node').length;
  toggleExpand(k);
  return {ok:true,before,after:document.querySelectorAll('.node').length};
});
chk('竖谱下展开可用',exp.ok&&exp.after>exp.before,'nodes '+exp.before+'→'+exp.after);
chk('全程零报错',errs.length===0,errs.join('|').slice(0,180));
console.log(`\n竖谱回归：${PASS} 通过 / ${FAIL} 失败`);
await b.close();process.exit(FAIL?1:0);
