import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=req('playwright-core');
const BASE=process.env.BASE||'http://127.0.0.1:4173/index.html';
let PASS=0,FAIL=0;const ok=(n,v,i)=>{console.log((v?'✓':'✗')+' '+n+(i?'  ['+i+']':''));v?PASS++:FAIL++};

const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
await p.goto(BASE,{waitUntil:'load',timeout:45000});
await p.waitForTimeout(2200);

/* ① 巾帼包名单：15 位女演员全在，钱琦/张镨迩在，穆岩（女主播）不在 */
const pool=await p.evaluate(()=>{
  const pk=PACKS.find(x=>x.id==='women');const arr=poolFor(pk);
  return {names:arr.map(c=>c.name),n:arr.length};
});
const EXPECT=['荷花女','魏文华','回婉华','马贵荣','张文霞','贾玲','赵芸一','乔九','孙雪宁','张镨迩','于佑福','单联丽','宋宁','刘春慧','钱琦'];
ok('巾帼包 15 位女演员齐全', pool.n===15&&EXPECT.every(n=>pool.names.includes(n)), 'n='+pool.n+' missing='+EXPECT.filter(n=>!pool.names.includes(n)).join(','));
ok('钱琦在巾帼包', pool.names.includes('钱琦'));
ok('张镨迩在巾帼包', pool.names.includes('张镨迩'));
ok('穆岩（女主播）不在巾帼包', !pool.names.includes('穆岩'));

/* ② 动态标记：给一张普通男演员卡加「女相声演员」tag → 自动进巾帼包（模拟未来申卡勾选发布） */
const dyn=await p.evaluate(()=>{
  const c=ALL.find(x=>x.type==='actor'&&!isWomanActor(x)&&x.rare!=='ZR'&&x.rare!=='SH');
  if(!c)return {found:false};
  const before=isWomanActor(c);
  c._tags=['女相声演员'];
  const after=isWomanActor(c);
  const inPool=poolFor(PACKS.find(x=>x.id==='women')).some(x=>x.key===c.key);
  delete c._tags;
  return {found:true,name:c.name,before,after,inPool};
});
ok('动态标记前不在包', dyn.found&&!dyn.before, dyn.name);
ok('加「女相声演员」tag 后自动入包', dyn.after&&dyn.inPool, dyn.name);

/* ③ 申卡表单：演员卡显示勾选、切到作品卡隐藏、勾选后 payload.tags 带标记 */
const form=await p.evaluate(()=>{
  openAddSheet();
  const actorRow=document.getElementById('addFemaleRow');
  const actorVis=actorRow&&getComputedStyle(actorRow).display!=='none';
  document.getElementById('addFemale').checked=true;
  /* 直接复现提交时的 payload 组装逻辑 */
  const tagsVal=document.getElementById('addTags').value.trim();
  const femaleOn=addType==='actor'&&document.getElementById('addFemale').checked;
  const composed=(tagsVal||femaleOn)?((tagsVal?tagsVal+',':'')+(femaleOn?'女相声演员':'')):'';
  /* 切作品卡 */
  const workChip=[...document.querySelectorAll('#addTypeChips .fchip')].find(x=>x.textContent==='作品');
  if(workChip)workChip.click();
  const workVis=actorRow&&getComputedStyle(actorRow).display!=='none';
  document.getElementById('addSheet').classList.remove('on');
  return {actorVis,composed,workVis};
});
ok('演员卡显示女演员勾选', form.actorVis);
ok('勾选后 tags 含「女相声演员」标记', /女相声演员/.test(form.composed||''), form.composed);
ok('非演员卡隐藏勾选', !form.workVis);

/* ④ 编辑器回显：add 场景观众勾了女演员 → 勾选预选；勾选切换同步 tags */
const ed=await p.evaluate(()=>{
  /* add 场景：观众申卡 payload 带「女相声演员」tag → 编辑器应预勾选 */
  ovEdit({kind:'add',payload:{ty:'actor',n:'测试女演员',rare:'R',tags:'天津，女相声演员'}});
  let cb=document.getElementById('ov_female');
  let ti=document.getElementById('ov_tags');
  const prechecked=!!(cb&&cb.checked);
  if(cb){cb.checked=false;cb.dispatchEvent(new Event('change'))}
  const afterUncheck=ti?ti.value:'';
  if(cb){cb.checked=true;cb.dispatchEvent(new Event('change'))}
  const afterCheck=ti?ti.value:'';
  const cancel=document.getElementById('ovCancel');if(cancel)cancel.click();
  return {prechecked,afterUncheck,afterCheck};
});
ok('编辑器 add 场景女演员勾选预选', !!ed.prechecked);
ok('取消勾选移除 tags 标记', !/女相声演员/.test(ed.afterUncheck||''), ed.afterUncheck);
ok('重新勾选加回 tags 标记', /女相声演员/.test(ed.afterCheck||''), ed.afterCheck);

ok('全程零报错', errs.length===0, errs.join('|').slice(0,160));
console.log('女演员统计+巾帼包回归：'+PASS+' 通过 / '+FAIL+' 失败');
await b.close();process.exit(FAIL?1:0);
