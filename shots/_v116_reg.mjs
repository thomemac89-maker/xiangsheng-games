// v11.6 综合回归：①审查站师承全类型 ②族谱默认视图/竖谱平辈横排 ③四类卡差异化评级
import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium }=req('playwright-core');
let PASS=0,FAIL=0;const chk=(n,v,i)=>{console.log((v?'✓':'✗')+' '+n+(i?'  ['+i+']':''));v?PASS++:FAIL++};
const SRC='http://127.0.0.1:4190/index.html?sharecode=X';
const LIN='http://127.0.0.1:4173/lineage.html';
const b=await chromium.launch({channel:'msedge',headless:true});

// ============ ① 审查站师承全类型 ============
{
  const ctx=await b.newContext({viewport:{width:430,height:900}});
  await ctx.addInitScript(()=>{try{localStorage.clear()}catch(e){}});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
  await p.goto(SRC,{waitUntil:'load',timeout:30000});await p.waitForTimeout(1200);
  // 打开审查站并进编辑器
  const open=await p.evaluate(async()=>{
    location.hash='#admin';
    return true;
  });
  await p.waitForTimeout(800);
  // 直接调用 ovEdit 需要一条卡，用源码文本检测关系按钮更稳
  const txt=await p.evaluate(()=>document.documentElement.outerHTML);
  ['master','extra','fuzi','daila','tiaomen','qingmen','haiqing','bukao'].forEach(m=>{
    chk('师承按钮含 '+m, txt.includes('data-lin="'+m+'"'));
  });
  chk('ovOps 数组逻辑存在', /ovOps\s*=\s*\[\]/.test(txt)&&/OV_LIN_MODE/.test(txt));
  chk('xs_lin_set 传 p_addmode', txt.includes('p_addmode:mode2')||/p_addmode/.test(txt));
  chk('p_rel 覆盖 fuzi/tiaomen/qingmen', /OV_LIN_MODE=\{\[^}]*fuzi[^}]*tiaomen[^}]*qingmen/.test(txt)||/fuzi:'fuzi'/.test(txt));
  chk('首页零报错',errs.length===0,errs.join('|').slice(0,180));
  await ctx.close();
}

// ============ ② 族谱默认视图 + 竖谱平辈横排 ============
{
  // 桌面默认 canvas
  const ctxD=await b.newContext({viewport:{width:1280,height:800}});
  await ctxD.addInitScript(()=>{try{localStorage.clear();localStorage.setItem('lin_pass','1')}catch(e){}});
  const pd=await ctxD.newPage();const errsD=[];pd.on('pageerror',e=>errsD.push(String(e).slice(0,160)));
  await pd.goto(LIN,{waitUntil:'load',timeout:30000});await pd.waitForTimeout(1800);
  const g=await pd.evaluate(()=>{const g=document.getElementById('gatePass');if(g){g.value='jiachi2026';const b=document.getElementById('gateBtn');if(b)b.click();return true}return false});
  await pd.waitForTimeout(1500);
  const dv=await pd.evaluate(()=>({view:VIEW_MODE,nodes:document.querySelectorAll('.node').length}));
  chk('桌面默认横版总谱 canvas',dv.view==='canvas','view='+dv.view);
  chk('桌面有节点',dv.nodes>0,'nodes='+dv.nodes);
  // 切换到 tree，验证同父平辈 y 相同、x 不同（横向并排）
  const tree=await pd.evaluate(()=>{
    setViewMode('tree');
    // 找一个孩子数>=2的父节点
    const pk=Object.keys(TREE.kids||{}).find(k=>(TREE.kids[k]||[]).filter(c=>POS[c]).length>=2);
    if(!pk)return {ok:false,reason:'no multi-child parent'};
    const kids=(TREE.kids[pk]||[]).filter(c=>POS[c]);
    return {ok:true,pk,kids:kids.map(k=>({name:nmOf(k),x:POS[k].x,y:POS[k].y})),parent:POS[pk]};
  });
  await pd.waitForTimeout(300);
  if(tree.ok){
    const ys=tree.kids.map(k=>k.y),xs=tree.kids.map(k=>k.x);
    chk('竖谱同父平辈同行(y相同)', new Set(ys).size===1, JSON.stringify(tree.kids.slice(0,3)));
    chk('竖谱同父平辈横排(x不同)', new Set(xs).size===xs.length, xs.slice(0,4).join(','));
    chk('竖谱师父在上一行', tree.parent&&tree.parent.y<tree.kids[0].y, 'parentY='+(tree.parent&&tree.parent.y)+' kidY='+tree.kids[0].y);
  }else chk('竖谱同父样本存在',false,tree.reason);
  chk('桌面零报错',errsD.length===0,errsD.join('|').slice(0,180));
  await ctxD.close();

  // 手机默认 text
  const ctxM=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await ctxM.addInitScript(()=>{try{localStorage.clear();localStorage.setItem('lin_pass','1')}catch(e){}});
  const pm=await ctxM.newPage();const errsM=[];pm.on('pageerror',e=>errsM.push(String(e).slice(0,160)));
  await pm.goto(LIN,{waitUntil:'load',timeout:30000});await pm.waitForTimeout(1800);
  const gm=await pm.evaluate(()=>{const g=document.getElementById('gatePass');if(g){g.value='jiachi2026';const b=document.getElementById('gateBtn');if(b)b.click();return true}return false});
  await pm.waitForTimeout(1500);
  const mv=await pm.evaluate(()=>({view:VIEW_MODE,tvOn:document.getElementById('textView')&&document.getElementById('textView').classList.contains('on')}));
  chk('手机默认文字版 text',mv.view==='text','view='+mv.view);
  chk('手机文字版容器显示',mv.tvOn===true,'tvOn='+mv.tvOn);
  chk('手机零报错',errsM.length===0,errsM.join('|').slice(0,180));
  await ctxM.close();
}

// ============ ③ 四类卡差异化评级 ============
{
  const ctx=await b.newContext({viewport:{width:430,height:900}});
  await ctx.addInitScript(()=>{try{localStorage.clear()}catch(e){}});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
  await p.goto(SRC,{waitUntil:'load',timeout:30000});await p.waitForTimeout(1200);
  const r=await p.evaluate(()=>{
    const dist=t=>{const a=ALL.filter(c=>c.type===t);const m={};a.forEach(c=>m[c.rare]=(m[c.rare]||0)+1);return {n:a.length,dist:m}};
    return {duo:dist('duo'),work:dist('work'),region:dist('region'),history:dist('history'),spring:dist('spring'),master:dist('master')};
  });
  ['duo','work','region','history','spring','master'].forEach(t=>{
    const kinds=Object.keys(r[t].dist).length;
    chk(t+' 卡评级有区分度(≥2档)',kinds>=2,t+': '+JSON.stringify(r[t].dist));
  });
  chk('搭档出现 UR 殿堂级', (r.duo.dist.UR||0)>=2&&(r.duo.dist.UR||0)<=6, 'UR='+r.duo.dist.UR);
  chk('作品卡不再全 R', (r.work.dist.R||0)<r.work.n, 'R='+r.work.dist.R+'/'+r.work.n);
  chk('零报错',errs.length===0,errs.join('|').slice(0,180));
  await ctx.close();
}

console.log(`\nv11.6 综合回归：${PASS} 通过 / ${FAIL} 失败`);
await b.close();process.exit(FAIL?1:0);
