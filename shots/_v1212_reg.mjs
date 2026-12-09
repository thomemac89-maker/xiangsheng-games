import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};

const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844}});
const fs=await import('fs');
await ctx.route('**/data.js*',route=>route.fulfill({status:200,contentType:'application/javascript',body:fs.readFileSync('data.js','utf8')}));
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto('http://127.0.0.1:4190/lineage.html',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(2800);
await p.evaluate(()=>{
  const d=document.getElementById('mask');if(d&&!d.classList.contains('hidden'))document.getElementById('okBtn').click();
});

console.log('== A. 双前缀幽灵清零 ==');
const dup=await p.evaluate(()=>{
  const bad=EDGES.filter(e=>/^actor:actor:/.test(e.parent_key||'')||/^actor:actor:/.test(e.child_key||''));
  return {n:bad.length,sample:bad.slice(0,3).map(e=>e.id)};
});
ok('边数据无 actor:actor: 双前缀',dup.n===0,JSON.stringify(dup));

console.log('== B. 程君享并入程柯深 ==');
const cheng=await p.evaluate(()=>({
  hasJunX:EDGES.some(e=>e.parent_key==='actor:程君享'||e.child_key==='actor:程君享'),
  keShen:!!CARD('actor:程柯深'),
  yangWeiPar:(TREE.par['actor:程柯深']||{}).parent_key||'',
  keGen:(TREE.gen['actor:程柯深']||0)
}));
ok('程君享边已清除',cheng.hasJunX===false);
ok('程柯深卡在池且师承杨威',cheng.keShen&&cheng.yangWeiPar==='actor:杨威',JSON.stringify(cheng));
ok('程柯深在树上有代数',cheng.keGen>0,'gen='+cheng.keGen);

console.log('== C. 枢纽补卡 11 张入池入树 ==');
const hubs=await p.evaluate(()=>{
  const ks=['actor:杨少奎','actor:武魁海','actor:焦少海','actor:赵心敏','actor:高鹤彩','actor:吕少明','actor:贾冀光','actor:杨紫阳','actor:孙小林','actor:连春建','actor:赵少舫'];
  return ks.map(k=>({k,card:!!CARD(k),inTree:!!TREE.reach[k],par:(TREE.par[k]||{}).parent_key||''}));
});
hubs.forEach(h=>{
  const nm=h.k.slice(6);
  ok(nm+' 入池(overrides 同步)',h.card);
});
const pars=await p.evaluate(()=>({
  ww: (TREE.par['actor:魏文亮']||{}).parent_key||'',
  zpr: (TREE.par['actor:赵佩茹']||{}).parent_key||'',
  lwh: (TREE.par['actor:刘文亨']||{}).parent_key||'',
  lsm: (TREE.par['actor:吕少明']||{}).parent_key||'',
  zyx: (TREE.par['actor:张永熙']||{}).parent_key||''
}));
ok('魏文亮师承武魁海',pars.ww==='actor:武魁海',pars.ww);
ok('赵佩茹师承焦少海',pars.zpr==='actor:焦少海',pars.zpr);
ok('刘文亨师承杨少奎',pars.lwh==='actor:杨少奎',pars.lwh);
ok('吕少明师承张永熙',pars.lsm==='actor:张永熙',pars.lsm);
ok('张永熙师承赵少舫',pars.zyx==='actor:赵少舫',pars.zyx);

console.log('== D. 名角不掉线 ==');
const reach=await p.evaluate(()=>{
  /* 南张链（赵少舫→张永熙→吕少明、孙小林）师承史料无载，整支在待考区可见即可，不要求 reach */
  const ks=['actor:赵佩茹','actor:魏文亮','actor:魏文华','actor:刘文步','actor:刘文亨','actor:李润杰','actor:李洁尘','actor:赵伟洲','actor:贾仑','actor:科佳岐','actor:霍星辰','actor:张文霞','actor:高鹤彩','actor:连春建','actor:焦少海','actor:武魁海','actor:杨少奎'];
  return ks.map(k=>({k,ok:!!TREE.reach[k]}));
});
reach.forEach(x=>ok(x.k.slice(6)+' 在谱（reach）',x.ok));

console.log('== D2. 南张链待考可见（设计接受） ==');
const nz=await p.evaluate(()=>['actor:赵少舫','actor:张永熙','actor:吕少明','actor:孙小林'].map(k=>({
  k,card:!!CARD(k),inEdges:EDGES.some(e=>e.parent_key===k||e.child_key===k)
})));
nz.forEach(x=>ok(x.k.slice(6)+' 卡在池且谱上有其边（待考区呈现）',x.card&&x.inEdges,JSON.stringify(x)));

console.log('== E. 全图幽灵扫描（引用 key 必须有卡） ==');
const scan=await p.evaluate(()=>{
  const sp=new Set(['haiqing','__bukao__','actor:张三禄']); /* 张三禄：艺祖注脚，设计不入卡池 */
  const miss=new Set();
  EDGES.forEach(e=>{
    if(e.rel==='haiqing')return;
    [e.parent_key,e.child_key].forEach(k=>{
      if(!k||sp.has(k))return;
      if(!CARD(k))miss.add(k);
    });
  });
  return [...miss];
});
ok('谱系引用全部有卡（幽灵=0）',scan.length===0,scan.join('、').slice(0,200));

ok('谱系页零报错',errs.length===0,errs.join(' | ').slice(0,200));

console.log('\n===== '+pass+' PASS / '+fail+' FAIL =====');
await b.close();process.exit(fail?1:0);
