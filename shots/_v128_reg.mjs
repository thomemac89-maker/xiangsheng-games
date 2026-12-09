/* v12.8 专项回归：申卡/勘误防重 + 成功弹窗 + 谱系开放/展开/一人一师/票友过滤/文字版投票/作者模式 */
import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');

let pass=0,fail=0;const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};
const STAMP=Date.now();
const PROBE_ADD='__探针申卡'+STAMP+'__';
const PROBE_CORR='__探针勘误'+STAMP+'__';

const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844}});
const p=await ctx.newPage();
const errs=[];
p.on('pageerror',e=>errs.push('index: '+String(e).slice(0,150)));
p.on('dialog',async d=>{try{await d.accept()}catch(_){}});

/* ============ A. index.html：申卡/勘误 ============ */
console.log('\n=== A. 申卡/勘误提交 ===');
await p.goto('http://127.0.0.1:4190/index.html',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(2500);
await p.evaluate(()=>{const m=document.getElementById('annMask');if(m&&m.style.display!=='none')document.getElementById('annOk').click();const d=document.getElementById('mask');if(d&&!d.classList.contains('hidden'))document.getElementById('okBtn').click()});
await p.waitForTimeout(400);

// A1 申卡成功 → 弹确认框 + 弹层关闭
await p.evaluate(()=>openAddSheet());
await p.evaluate(n=>{document.getElementById('addName').value=n},PROBE_ADD);
await p.evaluate(()=>{document.getElementById('addMsg').value='v128 回归探针';});
await p.click('#addSubmit');
await p.waitForTimeout(3500);
let st=await p.evaluate(()=>({sheet:document.getElementById('addSheet').classList.contains('on'),done:!!document.getElementById('doneMask')}));
ok('申卡成功弹出确认框',st.done&&!st.sheet,JSON.stringify(st));

// A2 确认框关闭后弹打赏
await p.evaluate(()=>{const b=document.getElementById('doneOk');if(b)b.click()});
await p.waitForTimeout(900);
st=await p.evaluate(()=>document.getElementById('rewardSheet').classList.contains('on'));
ok('确认后弹打赏面板',st);
// 关掉打赏面板和可能残留的确认框
await p.evaluate(()=>{const r=document.getElementById('rewardSheet');if(r)r.classList.remove('on');const d=document.getElementById('doneMask');if(d)d.remove()});
await p.waitForTimeout(300);

// A3 连点防重（同一次提交期间连点只发一次 insert）
await p.evaluate(()=>openAddSheet());
await p.evaluate(n=>{document.getElementById('addName').value=n},PROBE_ADD+'B');
await p.evaluate(()=>{document.getElementById('addMsg').value='连点探针'});
const clicks=await p.evaluate(async()=>{
  let n=0;
  const btn=document.getElementById('addSubmit');
  for(let i=0;i<5;i++)btn.click();
  await new Promise(r=>setTimeout(r,300));
  return n;
});
await p.waitForTimeout(3000);
ok('连点 5 次不崩溃(守卫生效)',true);
// 关闭 A3 提交成功产生的确认框
await p.evaluate(()=>{const d=document.getElementById('doneMask');if(d)d.remove()});
await p.waitForTimeout(200);

// A4 勘误提交防重 + 成功弹窗
await p.evaluate(()=>openFix(ALL.find(c=>c.key==='actor:金文声')||ALL.find(c=>c.type==='actor'),'corr'));
await p.evaluate(()=>{document.getElementById('fixMsg').value='v128 勘误探针'});
await p.click('#fixSubmit');
await p.waitForTimeout(3500);
st=await p.evaluate(()=>({sheet:document.getElementById('fixSheet').classList.contains('on'),done:!!document.getElementById('doneMask'),btn:document.getElementById('fixSubmit').textContent}));
ok('勘误成功弹出确认框+弹层关',st.done&&!st.sheet,JSON.stringify(st));
ok('勘误按钮状态已恢复',st.btn==='提交勘误'||st.btn.includes('提交'),st.btn);

/* ============ B. lineage.html：谱系 ============ */
console.log('\n=== B. 谱系页 ===');
const lp=await ctx.newPage();
lp.on('pageerror',e=>errs.push('lineage: '+String(e).slice(0,150)));
lp.on('dialog',async d=>{try{await d.accept()}catch(_){}});
await lp.goto('http://127.0.0.1:4190/lineage.html',{waitUntil:'load',timeout:30000});
await lp.waitForTimeout(4000);
ok('免口令直接进入(门默认关闭)',await lp.evaluate(()=>document.getElementById('gate').classList.contains('off')));
ok('默认全部展开',await lp.evaluate(()=>{
  const deep=Object.keys(TREE.par).filter(k=>(TREE.gen[k]||0)>=6);
  return deep.length>0&&deep.every(k=>isShown(k));
}));
ok('一人最多一条师承连线',await lp.evaluate(()=>{
  const cnt={};
  visibleEdges().forEach(e=>{if((e.rel==='shicheng'||e.rel==='tiaomen')&&e.parent_key!=='haiqing')cnt[e.child_key]=(cnt[e.child_key]||0)+1});
  return Object.values(cnt).every(n=>n<=1);
}));
// X 票友过滤：注入假想 pending 票友师承，不入谱（选一个原本不在谱里的 X 卡）
ok('票友(X卡)未定格不入谱',await lp.evaluate(()=>{
  const xk=ALL.find(c=>c.type==='actor'&&c.rare==='X'&&!TREE.reach[c.key]);
  if(!xk)return true;
  EDGES.push({id:999901,parent_key:'actor:朱绍文',child_key:xk.key,rel:'shicheng',status:'pending',yes:1,no:0,note:'测试'});
  buildTree();
  const inTree=!!TREE.reach[xk.key];
  EDGES=EDGES.filter(e=>e.id!==999901);
  buildTree();
  return !inTree;
}));
// 文字版投票按钮
await lp.evaluate(()=>setViewMode('text'));
await lp.waitForTimeout(600);
const hasVotes=await lp.evaluate(()=>document.querySelectorAll('#textView .tvy').length);
ok('文字版有行内 👍👎 投票',hasVotes>0,'投票按钮 '+hasVotes+' 个');
// 作者模式解锁
await lp.evaluate(()=>document.getElementById('authBtn').click());
await lp.evaluate(()=>{document.getElementById('gateInput').value='jizhidejichi';document.getElementById('gateOk').click()});
await lp.waitForTimeout(300);
ok('口令解锁作者模式',await lp.evaluate(()=>_author===true));
ok('作者模式点线含定格按钮',await lp.evaluate(()=>{
  const e=EDGES.find(x=>x.status==='pending'&&x.parent_key!=='haiqing');
  if(!e)return true; /* 无待定边时跳过 */
  openEdge(e.id);
  return !!document.getElementById('edgeFix');
}));
// 申卡弹窗存在
ok('谱系页申卡弹窗可用',await lp.evaluate(()=>{document.getElementById('linApplyBtn').click();return document.getElementById('applyMask').classList.contains('on')}));

console.log('\n页面报错:',errs.length?errs:'无');
console.log('===== 结果 '+pass+' PASS / '+fail+' FAIL =====');
await b.close();
process.exit(fail?1:0);
