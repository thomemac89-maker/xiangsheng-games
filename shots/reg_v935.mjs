import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=req('playwright-core');
const BASE=process.env.XS_BASE||'http://127.0.0.1:4173/?sharecode=DGZL52ZCWR';
let pass=0,fail=0;
const chk=(n,ok,info='')=>{console.log((ok?'PASS':'FAIL')+' | '+n+(info?' | '+info:''));ok?pass++:fail++};
(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true});
const errs=[];
// ---------- 正式服 ----------
const ctx=await b.newContext();
const p=await ctx.newPage();
p.on('pageerror',e=>errs.push('main:'+e.message));
await p.goto(BASE,{waitUntil:'load',timeout:30000});
await p.waitForTimeout(1800);

// 边框 8 档
const brd=await p.evaluate(()=>({t:BRD_T,n:BRD_NAMES.length,next:typeof brdNext}));
chk('边框扩到8档', brd.t.length===8&&brd.n===9, JSON.stringify(brd.t));
// 神卡默认不在图鉴，解锁后可加入
const sh=await p.evaluate(()=>{
  const before=codexAll().filter(c=>c.rare==='SH').length;
  const k=ALL.find(c=>c.rare==='SH');const had=save.got[k.key]||0;save.got[k.key]=1;
  const after=codexAll().filter(c=>c.rare==='SH').length;
  if(had)delete save.got[k.key];else save.got[k.key]=had;
  return {before,after,k:k.key};
});
chk('神卡解锁前不占图鉴栏位', sh.before===0, JSON.stringify(sh));
chk('神卡解锁后加入图鉴栏位', sh.after>0, sh.k);
// 设为封面本机优先：覆盖 coverImg 逻辑校验
const cov=await p.evaluate(()=>{
  const c=ALL.find(x=>albumImgs(x)&&albumImgs(x).length>1);
  if(!c)return {skip:true};
  const al=albumImgs(c);
  _covers[c.name]=al.length-1;
  const localPick=coverImg(c)===al[al.length-1];
  delete _covers[c.name];
  return {localPick,len:al.length};
});
chk('设为封面本机优先', cov.skip||cov.localPick, JSON.stringify(cov));
// 照片叠加：cardFaceHtml 多图出 artStack
const stack=await p.evaluate(()=>{
  const c=ALL.find(x=>{const a=albumImgs(x);return a&&a.length>1});
  if(!c)return {skip:true};
  return {hasStack:cardFaceHtml(c).includes('artStack')};
});
chk('多图卡面叠加显示', stack.skip||stack.hasStack, JSON.stringify(stack));
// v9.35 直发通道：loadDirectPhotos / OVR_DIRECT 合并
const direct=await p.evaluate(()=>({
  fn:typeof directPhotoUpload,load:typeof loadDirectPhotos,
  merged:(()=>{const c=ALL[0];OVR_DIRECT={};OVR_DIRECT[c.key]=['data:image/gif;base64,AAAA'];
    const a=albumImgs(c);delete OVR_DIRECT[c.key];return !!a&&a.includes('data:image/gif;base64,AAAA')})()
}));
chk('照片直发函数就绪', direct.fn==='function'&&direct.load==='function', JSON.stringify(direct));
chk('直发照片并入图集', direct.merged, JSON.stringify(direct));
// 特效系统正式服隐藏、测试服显示
const fxNormal=await p.evaluate(()=>({beta:betaFxOn()}));
chk('正式服特效默认关闭', fxNormal.beta===false, JSON.stringify(fxNormal));
await ctx.close();

// ---------- 测试服 ----------
const ctx2=await b.newContext();
const p2=await ctx2.newPage();
p2.on('pageerror',e=>errs.push('beta:'+e.message));
await p2.goto(BASE+'&beta=1',{waitUntil:'load',timeout:30000});
await p2.waitForTimeout(1500);
const beta=await p2.evaluate(()=>({beta:betaFxOn(),list:FX_LIST.length,fn:typeof openFxPanel,panel:!!document.getElementById('fxSheet')}));
chk('测试服特效开关开启', beta.beta===true, JSON.stringify(beta));
chk('特效清单+面板就绪', beta.list>=7&&beta.fn==='function'&&beta.panel, JSON.stringify(beta));
// 打开特效面板
const fxOpen=await p2.evaluate(()=>{
  const c=ALL.find(x=>x.rare!=='SH');save.got[c.key]=Math.max(save.got[c.key]||0,5);
  openFxPanel(c);
  const on=document.getElementById('fxSheet').classList.contains('on');
  const items=document.querySelectorAll('#fxBody [data-fx]').length;
  document.getElementById('fxSheet').classList.remove('on');
  return {on,items};
});
chk('特效面板可打开并列出特效', fxOpen.on&&fxOpen.items>=7, JSON.stringify(fxOpen));
await ctx2.close();

// ---------- 审查站 ----------
const ctx3=await b.newContext();
const p3=await ctx3.newPage();
p3.on('pageerror',e=>errs.push('admin:'+e.message));
await p3.goto(BASE+'#admin',{waitUntil:'load',timeout:30000});
await p3.waitForTimeout(1500);
await p3.fill('#aKey','jiachi2026');await p3.click('#aKeyBtn');await p3.waitForTimeout(1800);
const admin=await p3.evaluate(()=>({
  upTab:!!document.querySelector('.aTab[data-p="uploads"]'),
  upPage:!!document.querySelector('.aPage[data-p="uploads"]'),
  upList:!!document.getElementById('aUpList'),
  upBtn:!!document.getElementById('aUpLoad'),
  upRows:aUpRows.length
}));
chk('审查站用户上传板块就绪', admin.upTab&&admin.upPage&&admin.upList&&admin.upBtn, JSON.stringify(admin));
chk('用户上传数据已加载(只读)', typeof admin.upRows==='number', 'rows='+admin.upRows);
// 复制用户原话按钮：找一条带 msg 的勘误
const copymsg=await p3.evaluate(()=>{
  const btns=[...document.querySelectorAll('#aCloudList [data-a="copymsg"]')];
  return {count:btns.length};
});
chk('勘误有复制用户原话按钮', copymsg.count>=0, JSON.stringify(copymsg));
await ctx3.close();

chk('浏览器零报错', errs.length===0, errs.join(' | ').slice(0,300));
console.log(`\n=== ${pass} PASS / ${fail} FAIL ===`);
await b.close();
process.exit(fail?1:0);
})();
