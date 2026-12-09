import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,x='')=>{if(c){pass++;console.log('  ✓',n)}else{fail++;console.log('  ✗',n,x)}};
(async()=>{
  const b=await chromium.launch({channel:'msedge',headless:true});
  const p=await b.newPage({viewport:{width:390,height:844}});
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,180)));
  await p.goto('http://127.0.0.1:4190/index.html',{waitUntil:'load',timeout:30000});
  await p.waitForFunction(()=>typeof ALL!=='undefined'&&ALL.length>=1400,{timeout:20000}).catch(()=>{});
  await p.waitForTimeout(1000);
  // 进审核台 → 卡包tab → 选 women 包
  await p.evaluate(()=>{document.body.classList.add('adminMode');aPackInit();
    const sel=document.getElementById('aPackSel');sel.value='women';sel.dispatchEvent(new Event('change'))});
  await p.waitForTimeout(400);
  const s1=await p.evaluate(()=>({
    rows:document.querySelectorAll('#aPackBody .pkRow').length,
    hasOut:!!document.querySelector('#aPackBody .pkOut'),
    hasMove:!!document.querySelector('#aPackBody .pkMove'),
    hasAdd:!!document.getElementById('pkAdd')
  }));
  console.log('== 卡包展开 ==',JSON.stringify(s1));
  ok('展开列出卡',s1.rows>=10,'rows='+s1.rows);
  ok('每卡有移出按钮',s1.hasOut);
  ok('每卡有移到按钮',s1.hasMove);

  // 点"移出"第一张，看数量-1
  const before=await p.evaluate(()=>document.querySelectorAll('#aPackBody .pkRow').length);
  await p.evaluate(()=>document.querySelector('#aPackBody .pkOut').click());
  await p.waitForTimeout(200);
  const after=await p.evaluate(()=>document.querySelectorAll('#aPackBody .pkRow').length);
  ok('移出后卡数-1',after===before-1,before+'->'+after);

  // 点"移到"弹层
  await p.evaluate(()=>document.querySelector('#aPackBody .pkMove').click());
  await p.waitForTimeout(200);
  const mv=await p.evaluate(()=>({mask:!!document.getElementById('pkMoveSel'),opts:document.getElementById('pkMoveSel')?document.getElementById('pkMoveSel').options.length:0}));
  ok('移到弹目标包列表',mv.mask&&mv.opts>0,JSON.stringify(mv));
  await p.evaluate(()=>{document.getElementById('pkMoveOk').click()});
  await p.waitForTimeout(200);
  ok('移到后弹层关闭',await p.evaluate(()=>!document.getElementById('pkMoveSel')));

  // 照片直发端到端（不写 DB，只验证 photoOnly 判定与文案）
  const ph=await p.evaluate(()=>{
    openFix(ALL.find(c=>c.type==='actor'));
    const typeChip=[...document.querySelectorAll('#fixTypes .fchip')].find(x=>x.textContent.includes('提交照片'));
    if(typeChip)typeChip.click();
    return {type:fixState.type};
  });
  console.log('== 照片类型 ==',JSON.stringify(ph));
  ok('可选提交照片类型',ph.type==='photo','type='+ph.type);

  ok('零报错',errs.length===0,errs.join('|'));
  await b.close();
  console.log(`\n合计 ${pass+fail}：${pass} 通过 / ${fail} 失败`);
  process.exit(fail?1:0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
