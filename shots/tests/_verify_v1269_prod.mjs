/** v12.69 线上验证：师承栏不再露出「作者定谱 · 审查站 #编号」 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;
const ok=(n,c,i)=>{console.log((c?'PASS ':'FAIL ')+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{try{localStorage.setItem('ann_v12490','1')}catch(e){}});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto(URL,{waitUntil:'load',timeout:120000});
await p.waitForTimeout(9000);
await p.evaluate(()=>{
  try{dismissDisclaimer()}catch(e){}
  try{$('annMask').style.display='none'}catch(e){}
  document.querySelectorAll('.sheet.on,.mask.on').forEach(x=>x.classList.remove('on'));
});

const r = await p.evaluate(async ()=>{
  const out={};
  out.hasFn = typeof linNoteClean==='function';
  if(out.hasFn){
    out.c1 = linNoteClean('作者定谱 · 审查站 #3905');
    out.c2 = linNoteClean('作者定谱');
    out.c3 = linNoteClean('作者定谱 · 据《相声师承录》');
    out.c4 = linNoteClean('据侯宝林口述');
    out.c5 = linNoteClean('EVJSON:{"t":"拜师照片","d":"x"}｜另见家谱');
  }
  // 真实数据：找一条带后台备注的边，走 buildLinSlot 渲染
  const edges = (typeof LIN_EDGES!=='undefined'?LIN_EDGES:[]);
  const hit = edges.find(e=>e&&e.note&&/作者定谱|审查站/.test(e.note));
  out.edgeNote = hit?hit.note:null;
  out.edgeCount = edges.length;
  if(hit){
    const card = ALL.find(c=>c.key===hit.child_key) || {key:hit.child_key,name:(hit.child_key||'').split(':')[1],type:'actor'};
    const el = buildLinSlot(card);
    const html = el.innerHTML||'';
    out.html = html.slice(0,400);
    out.leak = /审查站|作者定谱|#\d{2,}/.test(html);
    out.hasNoteLine = html.includes('📜');
    out.sub = (el.querySelector('.linSub')||{}).textContent||'';
  }
  return out;
});
ok('线上存在 linNoteClean', r.hasFn);
ok('作者定谱·审查站#编号 → 空', r.c1==='', r.c1);
ok('作者定谱 → 空', r.c2==='', r.c2);
ok('作者定谱·据《相声师承录》 → 只留出处', r.c3==='据《相声师承录》', r.c3);
ok('正常出处不被误删', r.c4==='据侯宝林口述', r.c4);
ok('EVJSON 佐证串剥壳留正文', r.c5==='另见家谱', r.c5);
ok('线上总谱非空', r.edgeCount>0, r.edgeCount);
if(r.edgeNote){
  ok('带后台备注的边已渲染：无「审查站/作者定谱/#编号」露出', r.leak===false, r.html);
  ok('真实备注正文（如家谱说明）保留且不含作者定谱', !!r.sub && !/作者定谱|审查站/.test(r.sub), r.sub);
}else{
  console.log('  info  当前总谱内无「作者定谱/审查站」备注边，跳过渲染核验');
}
ok('无页面脚本错误', errs.length===0, errs.slice(0,3));
await b.close();
console.log('\n失败 '+fail);
process.exit(fail?1:0);
