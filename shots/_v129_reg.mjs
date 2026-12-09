/* v12.9 专项回归：作者模式仅审查站 / 文字版横排 / 郭瑞林→侯一尘→马敬伯 / X 票友不进谱系不进家谱 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844}});
const dismiss=p=>p.evaluate(()=>{const m=document.getElementById('annMask');if(m&&m.style.display!=='none')document.getElementById('annOk').click();const d=document.getElementById('mask');if(d&&!d.classList.contains('hidden'))document.getElementById('okBtn').click()});

/* ===== A. 谱系页（lineage.html，真实云端数据） ===== */
console.log('\n== A. 谱系页 ==');
const lp=await ctx.newPage();
const lerrs=[];lp.on('pageerror',e=>lerrs.push(String(e).slice(0,150)));
lp.on('dialog',async d=>{try{await d.accept()}catch(_){}});
await lp.goto('http://127.0.0.1:4190/lineage.html',{waitUntil:'load',timeout:30000});
await lp.waitForTimeout(5000); // 等云端边加载 + 树构建

ok('免口令进入(本地视为可浏览)',await lp.evaluate(()=>document.getElementById('gate').classList.contains('off')));
ok('作者模式判定:本地=审查站可解锁',await lp.evaluate(()=>_AUTH_SITE===true));
ok('作者模式判定:正式站域名为 false(逻辑)',await lp.evaluate(()=>{const h='xiangsheng-cards.app.workbuddy.host';return !(/xiangsheng-battle-test/.test(h)||/^(localhost|127\.0\.0\.1)$/.test(h))}));

// 郭瑞林→侯一尘→马敬伯 链
const chain=await lp.evaluate(()=>({
  hou:ALL.find(c=>c.key==='actor:侯一尘')?true:false,
  mjPar:TREE.par['actor:马敬伯']?TREE.par['actor:马敬伯'].parent_key:null,
  hyPar:TREE.par['actor:侯一尘']?TREE.par['actor:侯一尘'].parent_key:null,
  glPar:TREE.par['actor:郭瑞林']?TREE.par['actor:郭瑞林'].parent_key:null,
  mjGen:TREE.gen['actor:马敬伯'],hyGen:TREE.gen['actor:侯一尘'],glGen:TREE.gen['actor:郭瑞林'],
}));
ok('侯一尘卡已收录',chain.hou,JSON.stringify(chain));
ok('马敬伯师承=侯一尘',chain.mjPar==='actor:侯一尘',JSON.stringify(chain));
ok('侯一尘师承=郭瑞林',chain.hyPar==='actor:郭瑞林',JSON.stringify(chain));
ok('郭瑞林师承=范有缘(已定格)',chain.glPar==='actor:范有缘',JSON.stringify(chain));
ok('代数连续 gl→hy→mj',chain.glGen>0&&chain.hyGen===chain.glGen+1&&chain.mjGen===chain.hyGen+1,JSON.stringify(chain));

// X 票友不进谱系图
const xf=await lp.evaluate(()=>({
  pk:!TREE.reach['actor:皮克斯']&&!TREE.hq.includes('actor:皮克斯'),
  jbgz:!TREE.reach['actor:煎饼果子']&&!TREE.hq.includes('actor:煎饼果子'),
  cq:!TREE.reach['actor:传奇也如风']&&!TREE.hq.includes('actor:传奇也如风'),
  lqx:!!TREE.reach['actor:柳秋行'],
  xChildEdge:visibleEdges().some(e=>{const o=CARD(e.child_key);return o&&o.rare==='X'&&o.name!=='柳秋行'&&TREE.reach[e.child_key]}),
}));
ok('皮克斯不进谱系图',xf.pk,JSON.stringify(xf));
ok('煎饼果子不进谱系图',xf.jbgz,JSON.stringify(xf));
ok('传奇也如风不进谱系图',xf.cq,JSON.stringify(xf));
ok('柳秋行例外仍在谱(真师承)',xf.lqx,JSON.stringify(xf));

// 文字版横排
await lp.evaluate(()=>{if(typeof setViewMode==='function')setViewMode('text')});
await lp.waitForTimeout(600);
const tv=await lp.evaluate(()=>{
  const rows=[...document.querySelectorAll('#textView .treeRow')];
  const withVotes=rows.find(r=>r.querySelector('.trV'));
  return {
    n:rows.length,
    wrap:rows.length?getComputedStyle(rows[0]).flexWrap:null,
    trvBasis:withVotes?getComputedStyle(withVotes.querySelector('.trV')).flexBasis:null,
    trvOwnLine:withVotes?withVotes.querySelector('.trV').offsetTop>withVotes.querySelector('.trN').offsetTop+10:true,
    trvOver:withVotes?(withVotes.querySelector('.trV').offsetWidth>=withVotes.querySelector('.trV').scrollWidth-2):true,
  };
});
ok('文字版有内容',tv.n>50,'rows='+tv.n);
ok('treeRow 允许换行(flex-wrap)',tv.wrap==='wrap',JSON.stringify(tv));
ok('投票区独占一行(师承文字横排)',tv.trvBasis==='100%'&&tv.trvOwnLine,JSON.stringify(tv));
ok('投票 pill 不再溢出竖排',tv.trvOver,JSON.stringify(tv));
ok('谱系页零报错',lerrs.length===0,lerrs[0]||'');
await lp.close();

/* ===== B. 家谱侧（index.html 详情师承栏 + 图鉴小标） ===== */
console.log('\n== B. 家谱侧(index.html) ==');
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,150)));
p.on('dialog',async d=>{try{await d.accept()}catch(_){}});
await p.goto('http://127.0.0.1:4190/index.html',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(3500);
await dismiss(p);
const hx=await p.evaluate(async()=>{
  await linLoad(true);
  const pk=ALL.find(c=>c.key==='actor:皮克斯'),jbgz=ALL.find(c=>c.key==='actor:煎饼果子'),lqx=ALL.find(c=>c.key==='actor:柳秋行'),xt=ALL.find(c=>c.key==='actor:杨晓彤');
  // 详情师承栏：皮克斯隐藏、柳秋行显示、杨晓彤无"父亲:煎饼果子"
  const s1=buildLinSlot(pk),s2=buildLinSlot(lqx),s3=buildLinSlot(xt);
  return {
    pkHidden:s1.style.display==='none',
    lqxShown:s2.style.display!=='none'&&s2.innerHTML.includes('赵立同'),
    xtNoJbgzFather:!s3.innerHTML.includes('煎饼果子'),
    gridNoClin:linTicket(pk)&&linTicket(jbgz)&&!linTicket(lqx),
    fLineEmpty:!linFathersOf('actor:杨晓彤').length,
  };
});
ok('皮克斯详情无师承栏',hx.pkHidden,JSON.stringify(hx));
ok('柳秋行详情保留师承栏(赵立同)',hx.lqxShown,JSON.stringify(hx));
ok('杨晓彤详情不再显示票友父亲(煎饼果子)',hx.xtNoJbgzFather&&hx.fLineEmpty,JSON.stringify(hx));
ok('图鉴小标:票友无师承小标',hx.gridNoClin,JSON.stringify(hx));
ok('家谱侧零报错',errs.length===0,errs[0]||'');
await p.close();

console.log(`\n===== ${pass} PASS / ${fail} FAIL =====`);
await b.close();process.exit(fail?1:0);
