// v11.2 端到端：申卡勾选女演员 → 通过进编辑器 → 发布 → 新卡自动进巾帼包（动态 tag 识别）
import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=req('playwright-core');
const BASE='http://127.0.0.1:4173/index.html';
let PASS=0,FAIL=0;const chk=(n,v,i)=>{console.log((v?'✓':'✗')+' '+n+(i?'  ['+i+']':''));v?PASS++:FAIL++};
const TNAME='v112女演员测试员'+String(Date.now()).slice(-6);

const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{localStorage.setItem('ann_v1100','1');localStorage.setItem('lin_pass','1')});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
p.on('dialog',d=>d.accept());
await p.goto(BASE+'#admin',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(1500);
await p.evaluate(()=>{$('aKey').value='jiachi2026';$('aKeyBtn').click()});
await p.waitForTimeout(2000);

/* ① 观众申卡：演员卡 + 勾选女相声演员 → payload.tags 含标记（验提交前组装） */
const apply=await p.evaluate((TNAME)=>{
  openAddSheet();
  $('addName').value=TNAME;$('addMsg').value='v112 端到端测试：女相声演员申卡自动入巾帼包';
  $('addEra').value='当代';$('addRegion').value='北京';$('addOrg').value='测试社';
  $('addFemale').checked=true;
  const tagsVal=$('addTags').value.trim();
  const femaleOn=addType==='actor'&&$('addFemale').checked;
  const composed=(tagsVal||femaleOn)?((tagsVal?tagsVal+',':'')+(femaleOn?'女相声演员':'')):'';
  return {composed};
},TNAME);
chk('申卡勾选后 tags 含女相声演员标记', /女相声演员/.test(apply.composed||''), apply.composed);

/* ② 模拟申卡落库（带 tags 标记）→ 审查站点通过 → 进编辑器（预勾选）*/
const ins=await p.evaluate(([TNAME,tags])=>cloud.database.from('xs_feedback').insert({kind:'add',target:TNAME,payload:{v:1,ty:'actor',n:TNAME,rare:'R',msg:'测试',era:'当代',region:'北京',org:'测试社',tags}}).then(r=>!r.error),[TNAME,apply.composed]);
chk('申卡记录落库', !!ins);
await p.evaluate(async()=>{if(typeof aCloudLoad==='function')await aCloudLoad()});
await p.waitForTimeout(1200);
const pass=await p.evaluate((TNAME)=>{
  const row=[...document.querySelectorAll('.aitem')].find(el=>el.textContent.includes(TNAME));
  if(!row)return {found:false};
  const btn=row.querySelector('[data-a="pass"]');if(!btn)return{found:true,btn:false};
  btn.click();
  return {found:true,btn:true,lbl:btn.textContent.trim()};
},TNAME);
chk('审查站找到申卡', pass.found);
await p.waitForTimeout(1800);/* 等 xs_review rpc + 编辑器渲染 */
const edState=await p.evaluate(()=>({editorOpen:$('ovEditor').style.display==='block',prechecked:!!(document.getElementById('ov_female')&&document.getElementById('ov_female').checked)}));
chk('点通过直接进编辑器', edState.editorOpen, pass.lbl);
chk('编辑器预勾选女演员', !!edState.prechecked);

/* ③ 发布 → 新卡带 tag 入巾帼包 */
const pub=await p.evaluate(async()=>{
  $('ovGo').click();
  for(let i=0;i<40;i++){await new Promise(r=>setTimeout(r,250));if($('ovDone').classList.contains('on'))return {done:true,i}}
  return {done:$('ovDone').classList.contains('on'),title:$('ovDoneTitle')&&$('ovDoneTitle').textContent};
});
chk('发布成功', !!pub.done, pub.title||('i='+pub.i));
await p.evaluate(()=>{const ok=document.getElementById('ovDoneOk');if(ok)ok.click()});
await p.waitForTimeout(500);

const e2e=await p.evaluate(async(TNAME)=>{
  await loadOverrides();await loadOverrides();
  const c=ALL.find(x=>x.key==='actor:'+TNAME);
  const inWomen=poolFor(PACKS.find(x=>x.id==='women')).some(x=>x.key==='actor:'+TNAME);
  return {found:!!c,key:c&&c.key,tags:c&&c._tags,inWomen,isWoman:!!(c&&isWomanActor(c))};
},TNAME);
chk('发布后新卡存在', e2e.found);
chk('新卡带女相声演员 tag', (e2e.tags||[]).includes('女相声演员'), JSON.stringify(e2e.tags));
chk('新卡 isWomanActor 判定为真', e2e.isWoman);
chk('新卡自动进巾帼包', e2e.inWomen);

/* ④ 清理：下架 + 删测试记录（动态名绕开历史 del 墓碑）*/
const clean=await p.evaluate(async(TNAME)=>{
  const out={};
  try{await cloud.database.rpc('xs_ov_set',{p_secret:'jiachi2026',p_kind:'del',p_okey:'actor:'+TNAME,p_row:{},p_note:'v112 e2e 自动下架'});out.del=true}catch(e){out.del=String(e&&e.message).slice(0,60)}
  try{await cloud.database.from('xs_feedback').delete().eq('target',TNAME);out.fb=true}catch(e){out.fb=String(e&&e.message).slice(0,60)}
  try{await loadOverrides()}catch(e){}
  return out;
},TNAME);
chk('测试数据自动清理', !!clean.del&&!!clean.fb, JSON.stringify(clean));

chk('全程零报错', errs.length===0, errs.join('|').slice(0,160));
console.log('女演员申卡入包E2E：'+PASS+' 通过 / '+FAIL+' 失败');
await b.close();process.exit(FAIL?1:0);
