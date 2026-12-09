// v9.43 回归：申卡建议评级常显 / 通过=进编辑器不自动建卡 / 编辑器照片上传+师承设置 / overrides 可重复应用
import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const BASE='http://127.0.0.1:4173/index.html';
let PASS=0,FAIL=0;
const chk=(n,ok,info)=>{console.log((ok?'✓':'✗')+' '+n+(info?'  ['+info+']':''));ok?PASS++:FAIL++};
/* 动态唯一卡名：每次运行不撞历史 del 墓碑（云端下架过的卡不应复活，这是正确行为） */
const TNAME='v943申卡测试员'+String(Date.now()).slice(-6);

const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{localStorage.setItem('ann_v943','1');localStorage.setItem('lin_pass','1');});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
p.on('dialog',d=>d.accept());
await p.goto(BASE+'#admin',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(1500);
await p.evaluate(()=>{$('aKey').value='jiachi2026';$('aKeyBtn').click()});
await p.waitForTimeout(2000);

/* ① 申卡表单：类型/评级行常显，评级可选 */
const addUI=await p.evaluate(()=>{
  openAddSheet();
  const row=$('addRareRow'),tyRow=$('addTypeChips').closest('.fixRare');
  const vis=r=>{const s=getComputedStyle(r);return s.display!=='none'};
  const ssr=[...row.querySelectorAll('.fchip')].find(c=>c.textContent.trim()==='史诗·大家'||c.textContent.trim()==='SSR');
  if(ssr)ssr.click();
  return {rareVis:vis(row),tyVis:vis(tyRow),ssrFound:!!ssr,addRare};
});
chk('申卡「建议评级」行可见（根因：.fixRare 曾 display:none）', addUI.rareVis);
chk('申卡「申请类型」行可见', addUI.tyVis);
chk('点 SSR 后 addRare=SSR（payload 带推荐等级）', addUI.addRare==='SSR', 'addRare='+addUI.addRare);
await p.evaluate(()=>$('addSheet').classList.remove('on'));

/* ② 申卡通过 → 直接进编辑器，不再自动建卡：
   先插一条假申卡，进审查台点「通过」，断言 ① 编辑器打开 ② 云端 overrides 无新增 */
const ins=await p.evaluate(async(T)=>{
  const {error}=await cloud.database.from('xs_feedback').insert({kind:'add',target:T,payload:{v:1,ty:'actor',n:T,rare:'SR',era:'民国',region:'北京',org:'测试门',msg:'v943 回归测试：通过应直接进编辑器'}});
  return !error;
},TNAME);
chk('测试申卡已插入云端', ins);
await p.reload({waitUntil:'load'});await p.waitForTimeout(1500);
await p.evaluate(()=>{$('aKey').value='jiachi2026';$('aKeyBtn').click()});
await p.waitForTimeout(2500);
const passStep=await p.evaluate(async(T)=>{
  const before=await cloud.database.rpc('xs_ov_list',{p_secret:'jiachi2026'});
  const maxId=Math.max(...((before.data||[]).map(x=>x.id).concat([0])));
  const row=[...document.querySelectorAll('.aitem')].find(el=>el.textContent.includes(T));
  if(!row)return {found:false};
  const btn=row.querySelector('[data-a="pass"]');
  const lbl=btn?btn.textContent.trim():'';
  if(!btn)return {found:true,lbl,maxId};
  btn.click();
  await new Promise(r=>setTimeout(r,1200));
  return {found:true,lbl,editorOpen:$('ovEditor').style.display==='block',maxId,
    prefilled:($('ov_n')&&$('ov_n').value)||'',rarePrefill:typeof ovSelRare!=='undefined'?ovSelRare:'',
    suggestNote:/观众建议评级/.test($('ovBody').innerText)};
},TNAME);
chk('审查台能找到测试申卡', passStep.found);
chk('通过按钮文案=「通过 · 复核编辑」', /通过 · 复核编辑/.test(passStep.lbl||''), passStep.lbl);
chk('点通过后编辑器直接打开（不再自动建卡）', !!passStep.editorOpen);
chk('编辑器预填姓名', passStep.prefilled===TNAME, passStep.prefilled);
chk('编辑器稀有度按观众建议预选 SR', passStep.rarePrefill==='SR', passStep.rarePrefill);
chk('显示「观众建议评级」提示', !!passStep.suggestNote);

/* ③ 编辑器：照片上传入口 + 师承设置（选师父） */
const edUI=await p.evaluate(async()=>{
  const hasImgFile=!!$('ovImgFile'),hasRecrop=!!$('ovImgRecrop');
  const hasLin=!!document.querySelector('#ovBody [data-lin="master"]');
  /* 选海清 */
  document.querySelector('#ovBody [data-lin="haiqing"]').click();
  const hqTxt=$('ovLinCur').innerText;
  /* 换成设师父 */
  document.querySelector('#ovBody [data-lin="master"]').click();
  const q=$('ovLinQ');q.value='马三立';q.oninput();
  await new Promise(r=>setTimeout(r,100));
  const hit=document.querySelector('#ovLinHits .lnpick');
  if(hit)hit.click();
  await new Promise(r=>setTimeout(r,100));
  return {hasImgFile,hasRecrop,hasLin,hq:/海清/.test(hqTxt),picked:/发布后定格：师承/.test($('ovLinCur').innerText),hitName:hit?hit.textContent:''};
});
chk('编辑器有照片上传入口（可拖动构图）', !!edUI.hasImgFile);
chk('actor 卡有师承设置区', !!edUI.hasLin);
chk('选海清状态同步显示', !!edUI.hq);
chk('搜索选师父成功', !!edUI.picked, edUI.hitName);

/* ④ 发布：点 🚀 后云端应只有一条 add 记录（改等级 UR 生效）+ 师承 confirmed */
const pub=await p.evaluate(async()=>{
  /* 把等级改成 UR 以验证「审查时直接改」生效 */
  const ur=[...document.querySelectorAll('#ovRareChips .fchip')].find(c=>c.textContent.trim()==='UR');
  if(ur)ur.click();
  $('ovGo').click();
  await new Promise(r=>setTimeout(r,9000));
  const done=$('ovDone').classList.contains('on');
  const doneTxt=$('ovDoneBody').innerText;
  return {done,doneTxt};
});
chk('发布成功弹回执', !!pub.done);
chk('回执含师承定格信息', /师承已定格/.test(pub.doneTxt||''), (pub.doneTxt||'').slice(0,120));
const afterOv=await p.evaluate(async(T)=>{const r=await cloud.database.rpc('xs_ov_list',{p_secret:'jiachi2026'});return (r.data||[]).filter(x=>JSON.stringify(x.row||{}).includes(T))},TNAME);
const addRows=afterOv.filter(x=>x.kind==='add');
chk('云端只产生 1 条 add 记录（不重复）', addRows.length===1, 'add='+addRows.length+' total='+afterOv.length);
chk('add 记录 rare=UR（审查时改等级生效）', addRows.length===1&&addRows[0].row&&addRows[0].row.rare==='UR', addRows[0]&&JSON.stringify(addRows[0].row||{}).slice(0,120));
await p.evaluate(()=>{const ok=document.querySelector('#ovDoneOk');if(ok)ok.click();document.documentElement.style.overflowY='auto'});

/* ⑤ overrides 可重复应用：连拉两次数据不产生重复卡 */
const reapply=await p.evaluate(async(T)=>{
  const k1=ALL.map(x=>x.key);
  await loadOverrides();await loadOverrides();
  const k2=ALL.map(x=>x.key);
  const added=k2.filter(k=>!k1.includes(k));
  const c=ALL.find(x=>x.key==='actor:'+T);
  return {n1:k1.length,n2:k2.length,added,cRare:c?c.rare:''};
},TNAME);
chk('重复 loadOverrides 不产生重复卡', reapply.n1===reapply.n2, reapply.n1+'→'+reapply.n2+(reapply.added.length?' 新增:'+reapply.added.join(','):''));
chk('发布后本机立即看到新卡且评级正确', reapply.cRare==='UR', 'rare='+reapply.cRare+' keys='+reapply.n2);

/* ⑤b 测试卡自动下架：发布验证一完成立刻撤，把测试卡暴露给玩家的窗口缩到几秒 */
const cleanup=await p.evaluate(async(T)=>{
  const out={};
  try{await cloud.database.rpc('xs_ov_set',{p_secret:'jiachi2026',p_kind:'del',p_okey:'actor:'+T,p_row:{},p_note:'v943回归测试 · 自动下架'});out.del=true}catch(e){out.del=String(e&&e.message).slice(0,80)}
  try{await cloud.database.rpc('xs_lin_set',{p_secret:'jiachi2026',p_parent:'',p_child:'actor:'+T,p_rel:'__del__',p_note:'v943回归测试 · 清理师承'});out.lin=true}catch(e){out.lin=String(e&&e.message).slice(0,80)}
  try{await loadOverrides()}catch(e){}
  return out;
},TNAME);
chk('测试卡自动下架（del 记录写入）', cleanup.del===true, String(cleanup.del));
chk('测试师承自动清理（__del__ 生效）', cleanup.lin===true, String(cleanup.lin));
const gone=await p.evaluate((T)=>!ALL.some(x=>x.key==='actor:'+T),TNAME);
chk('下架后本机卡池立即移除测试卡', gone);

/* ⑥ 已有卡编辑：师承栏显示当前师承 */
const curLin=await p.evaluate(()=>{
  ovEdit({kind:'free',payload:{t:'actor:马三立'}});
  const txt=$('ovLinCur').innerText;
  const ok=$('ovCancel');if(ok)ok.click();
  return txt;
});
chk('已有卡编辑器显示当前师承', /当前：/.test(curLin), String(curLin).slice(0,60));

chk('全程零页面报错', errs.length===0, errs.join(' | ').slice(0,200));
console.log(`\n===== v9.43 回归：${PASS} 通过 / ${FAIL} 失败 =====`);
await b.close();
process.exit(FAIL?1:0);
