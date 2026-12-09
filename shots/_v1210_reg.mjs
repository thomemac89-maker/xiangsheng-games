/* v12.10 专项回归：bukao 显名修复 / 作者叉掉按钮 / 分级重排 / 待考证回填 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};
const fs=await import('fs');
const DATA=fs.readFileSync(new URL('./data.js',import.meta.url),'utf8');
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844}});
/* data.js 磁盘直读，绕开 Chromium 启发式缓存（python http.server 的 Last-Modified 会被 304 缓存坑） */
await ctx.route('**/data.js*',route=>route.fulfill({status:200,contentType:'application/javascript',body:DATA}));

/* ===== A. 主页（index.html） ===== */
console.log('\n== A. 家谱侧 ==');
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,150)));
p.on('dialog',async d=>{try{await d.accept()}catch(_){}});
await p.goto('http://127.0.0.1:4190/index.html',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(3500);
await p.evaluate(()=>{const m=document.getElementById('annMask');if(m&&m.style.display!=='none')document.getElementById('annOk').click();const d=document.getElementById('mask');if(d&&!d.classList.contains('hidden'))document.getElementById('okBtn').click()});
const A=await p.evaluate(async()=>{
  await linLoad(true);
  // 1) bukao 小标修复：任何有 bukao 边的卡，linParentsOf 都不含 __bukao__
  const bkKids=[...new Set(LIN_EDGES.filter(e=>e.rel==='bukao'||e.parent_key==='__bukao__').map(e=>e.child_key))];
  const bad=bkKids.some(k=>linParentsOf(k).some(e=>String(e.parent_key).includes('__bukao__')));
  // 2) 待考证回填
  const pendFill=LIN_EDGES.filter(e=>e.note==='卡面介绍 · 待考证'&&e.status==='pending').length;
  // 3) 分级：孟鹤堂 SSR / 侯耀文 UR / 冯巩 UR
  const rr=n=>{const c=ALL.find(x=>x.name===n);return c?c.rare:'无'};
  // 4) 春晚包 q 标签
  const sp=PACKS.find(x=>x.id==='spring');
  return {bkKids:bkKids.length,bad,pendFill,
    mhTang:rr('孟鹤堂'),houYW:rr('侯耀文'),fengG:rr('冯巩'),houYZ:rr('侯耀中'),
    spQ:sp?sp.q:null};
});
ok('bukao 伪父不再漏进师父显示(扫'+A.bkKids+'张卡)',!A.bad,JSON.stringify(A));
/* v12.12 谱系幽灵清理后，回填边里引用无卡人名的 ~70 条已按用户要求删除（谱系不得出现卡面没有的信息），
   仅保留两端都有卡的 20 条。旧断言 ≥90 已过时，改为 ≥20 且幽灵扫描兜底（_v1212_reg E 段）。 */
ok('卡面介绍师承已回填待考证（两端有卡）≥19 条',A.pendFill>=19,'实际 '+A.pendFill);
ok('孟鹤堂=SSR',A.mhTang==='SSR');
ok('侯耀文=UR',A.houYW==='UR');
ok('冯巩=UR',A.fengG==='UR');
ok('侯耀中=R',A.houYZ==='R');
ok('春晚包 q 无 N/UR',A.spQ&&!A.spQ.includes('N')&&!A.spQ.includes('UR'),JSON.stringify(A.spQ));
ok('主页零报错',errs.length===0,errs[0]||'');
await p.close();

/* ===== B. 谱系页：作者叉掉按钮 ===== */
console.log('\n== B. 谱系页作者模式 ==');
const lp=await ctx.newPage();
const lerrs=[];lp.on('pageerror',e=>lerrs.push(String(e).slice(0,150)));
lp.on('dialog',async d=>{try{await d.accept()}catch(_){}});
await lp.addInitScript(()=>{try{sessionStorage.setItem('lin_auth_on','1')}catch(e){}});
await lp.goto('http://127.0.0.1:4190/lineage.html',{waitUntil:'load',timeout:30000});
/* 云端谱系边已 1600+，固定 sleep 不够：等 TREE 真正就绪再开详情 */
await lp.waitForFunction(()=>typeof TREE==='object'&&Object.keys(TREE.par||{}).length>100,null,{timeout:25000}).catch(()=>{});
await lp.waitForTimeout(1500);
const B=await lp.evaluate(()=>{
  const ab=document.getElementById('authBtn');
  // 找一个多关系人物：杨进明（李立山/侯耀文待考证 + 云进明→金紫勋）
  const key='actor:杨进明';
  openDetail(key);
  const body=document.getElementById('detailBody');
  return {
    authorBtnVisible:!!ab&&getComputedStyle(ab).display!=='none',
    authorOn:_author===true,
    delBtns:body.querySelectorAll('[data-au="del"]').length,
    confirmBtns:body.querySelectorAll('[data-au="confirm"]').length,
    lines:body.querySelectorAll('[data-au]').length,
  };
});
ok('作者模式已开启(审查站)',B.authorOn&&B.authorBtnVisible,JSON.stringify(B));
ok('多关系人物详情有叉掉按钮',B.delBtns>=1,JSON.stringify(B));
ok('待定关系带定格/退回按钮',B.confirmBtns>=1||B.lines>=2,JSON.stringify(B));
ok('谱系页零报错',lerrs.length===0,lerrs[0]||'');
await lp.close();

console.log(`\n===== ${pass} PASS / ${fail} FAIL =====`);
await b.close();process.exit(fail?1:0);
