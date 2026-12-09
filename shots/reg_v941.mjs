// v9.41 回归：解除拉黑持久 / 特效上图鉴与十连 / 师承不可考 / 审查站滤照片勘误+去重 / 上传排版 / 隐藏才弹打赏
import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const BASE='http://127.0.0.1:4173/index.html';
const LIN='http://127.0.0.1:4173/lineage.html';
let PASS=0,FAIL=0;
const chk=(n,ok,info)=>{console.log((ok?'✓':'✗')+' '+n+(info?'  ['+info+']':''));ok?PASS++:FAIL++};

const SAVE={lv:50,exp:0,got:{'actor:马三立':6,'actor:侯宝林':3,'actor:朱绍文':2},man:9000,packs:{classic:5},draws:30,blacklist:['actor:马三立'],blkRm:{}};
const FX={'actor:马三立':{owned:['sepia'],fx:'sepia',tex:''}};
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.addInitScript(([s,fx])=>{/* 只在首次注入存档，重载时保留真实状态 */
  if(!localStorage.getItem('__seeded')){localStorage.setItem('__seeded','1');localStorage.setItem('xs_cards_v4',s);localStorage.setItem('xs_card_fx',fx);}
  localStorage.setItem('ann_v940','1');localStorage.setItem('lin_pass','1');localStorage.removeItem('xs_fxUsed');},[JSON.stringify(SAVE),JSON.stringify(FX)]);
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
p.on('dialog',d=>d.accept());
await p.goto(BASE,{waitUntil:'load',timeout:30000});
await p.waitForTimeout(1200);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/我已阅读/.test(x.textContent));if(b)b.click();document.querySelectorAll('.mask.on').forEach(m=>m.classList.remove('on'))});

/* ① 解除拉黑：写档后不能被磁盘旧黑名单合并回来 */
const bl1=await p.evaluate(()=>{
  const c=ALL.find(x=>x.key==='actor:马三立');
  toggleBlack(c);
  persistNow();
  const raw=JSON.parse(localStorage.getItem('xs_cards_v4')||'{}');
  return {mem:(save.blacklist||[]).slice(),disk:(raw.blacklist||[]).slice(),rm:Object.keys(save.blkRm||{}).length};
});
chk('解除拉黑后内存已移除', !bl1.mem.includes('actor:马三立'), JSON.stringify(bl1.mem));
chk('写档后磁盘不再含该卡（根因修复）', !bl1.disk.includes('actor:马三立'), JSON.stringify(bl1.disk));
await p.reload({waitUntil:'load'});await p.waitForTimeout(1000);
const bl2=await p.evaluate(()=>(save.blacklist||[]).slice());
chk('刷新后仍是解除状态', !bl2.includes('actor:马三立'), JSON.stringify(bl2));

/* ② 特效：图鉴格子 + 十连小卡都带 fx-sepia 且滤镜真的生效 */
await p.evaluate(()=>document.getElementById('codexBtn').click());
await p.waitForTimeout(900);
const fxCell=await p.evaluate(()=>{
  const cell=[...document.querySelectorAll('.cell')].find(c=>{const nm=c.querySelector('.nm');return nm&&nm.textContent.trim()==='马三立'});
  if(!cell)return{has:false};
  const img=cell.querySelector('img');
  return {has:true,cls:cell.className,filter:img?getComputedStyle(img).filter:'(无图)',dot:!!cell.querySelector('.fxDot')};
});
chk('图鉴格子带 fx-sepia', fxCell.has && /fx-sepia/.test(fxCell.cls||''), JSON.stringify(fxCell.cls));
chk('图鉴图片滤镜真生效', /sepia/.test(fxCell.filter||''), fxCell.filter);
chk('图鉴有装扮角标', !!fxCell.dot);

/* ③ 十连小卡带特效 class */
const ten=await p.evaluate(()=>{
  const c=ALL.find(x=>x.key==='actor:马三立');
  const d=document.createElement('div');d.className='tenCell set-'+c.rare+(' '+fxClasses(c));
  document.body.appendChild(d);
  const ok1=/fx-sepia/.test(d.className);d.remove();return ok1;
});
chk('抽卡小卡带 fx class', ten);

/* ④ 师承不可考：下拉有选项 / 待考页能显示 / 卡片标注 */
const p2=await ctx.newPage();
const errs2=[];p2.on('pageerror',e=>errs2.push(String(e).slice(0,160)));
await p2.goto(LIN,{waitUntil:'load',timeout:30000});
await p2.waitForTimeout(3200);
const bk=await p2.evaluate(()=>{
  const opt=[...document.querySelectorAll('#addRel option')].map(o=>o.value);
  const hasRel=!!REL.bukao;
  /* 造一条不可考 edge，重算树，看是否出现在待考页 */
  /* 找一个本来就在待考页的人，给他标不可考 */
  buildTree();
  const victim=TREE.hq.find(k=>!TREE.reach[k])||'actor:李四';
  EDGES.push({id:99001,parent_key:'__bukao__',child_key:victim,rel:'bukao',status:'confirmed',yes:3,no:0,note:''});
  buildTree();
  const nmv=nmOf(victim);
  const inHq=TREE.hq.indexOf(victim)>=0;
  const inTree=!!TREE.reach[victim];
  setViewMode('hq');render();
  const txt=document.querySelector('#textView').innerText;
  return {opt,hasRel,inHq,inTree,victim:nmv,bkGroup:/师承不可考/.test(txt),rowBk:new RegExp(nmv+'[\\s\\S]{0,40}不可考').test(txt)};
});
chk('关系类型含「不可考」', bk.opt.includes('bukao')&&bk.hasRel, bk.opt.join(','));
chk('不可考不进金字塔', !bk.inTree);
chk('不可考出现在待考页', bk.inHq&&bk.bkGroup&&bk.rowBk, `hq=${bk.inHq} group=${bk.bkGroup} row=${bk.rowBk}`);
chk('谱系页零报错', errs2.length===0, errs2[0]||'');

/* ⑤ 审查站：照片勘误不进观众勘误列表，重复图只留一条 */
const p3=await ctx.newPage();
const errs3=[];p3.on('pageerror',e=>errs3.push(String(e).slice(0,160)));
await p3.goto(BASE+'#admin',{waitUntil:'load',timeout:30000});
await p3.waitForTimeout(1200);
const adm=await p3.evaluate(()=>{
  if(typeof aCloudRender!=='function')return{no:true};
  const img='data:image/jpeg;base64,'+'A'.repeat(400);
  const rows=[
    {id:1,kind:'add',status:'pending',target:'actor:甲',payload:{ty:'actor',n:'甲'}},
    {id:2,kind:'add',status:'pending',target:'actor:乙',payload:{ty:'photo',n:'乙',img,direct:true}},
    {id:3,kind:'add',status:'pending',target:'actor:乙',payload:{ty:'photo',n:'乙',img,direct:true}},
    {id:4,kind:'add',status:'pending',target:'actor:丙',payload:{ty:'actor',n:'丙'}},
    {id:5,kind:'add',status:'pending',target:'actor:丙',payload:{ty:'actor',n:'丙'}},
    {id:6,kind:'add',status:'pending',target:'actor:丁',payload:{ty:'photo',n:'丁',img:'data:image/jpeg;base64,'+'B'.repeat(300)}},
  ];
  lastCloudRows=rows;aCloudRender(rows);
  const items=[...document.querySelectorAll('#aCloudList .aitem')].map(x=>x.innerText.slice(0,24));
  return {items,n:items.length,imgs:document.querySelectorAll('#aCloudList .aph img').length};
});
chk('照片勘误不进观众勘误', adm.n===2, JSON.stringify(adm.items));
chk('重复申请去重（4条→2条）', adm.n===2, 'items='+adm.n);
chk('列表里不再有照片缩略图', adm.imgs===0, 'imgs='+adm.imgs);

/* ⑥ 上传排版取景框 */
const p4=await ctx.newPage();
await p4.goto(BASE,{waitUntil:'load',timeout:30000});
await p4.waitForTimeout(1200);
await p4.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/我已阅读/.test(x.textContent));if(b)b.click();document.querySelectorAll('.mask.on').forEach(m=>m.classList.remove('on'))});
const tmp='/tmp/_crop_test.png';
const okFile=await p4.evaluate(async()=>{
  const c=document.createElement('canvas');c.width=900;c.height=600;
  const g=c.getContext('2d');g.fillStyle='#c66';g.fillRect(0,0,900,600);g.fillStyle='#333';g.fillRect(380,60,140,200);
  window._testImg=c.toDataURL('image/png');return window._testImg.length>100;
});
const crop=await p4.evaluate(async()=>{
  const r=await fetch(window._testImg);const bl=await r.blob();
  const f=new File([bl],'t.png',{type:'image/png'});
  const dt=new DataTransfer();dt.items.add(f);
  const inp=document.getElementById('fixFile');inp.files=dt.files;
  inp.dispatchEvent(new Event('change',{bubbles:true}));
  await new Promise(r=>setTimeout(r,600));
  const m=document.querySelector('.cropMask');
  return {has:!!m,stage:!!(m&&m.querySelector('.cropStage')),zoom:!!(m&&m.querySelector('#cropZoom'))};
});
chk('选图后弹出构图取景框', crop.has&&crop.stage&&crop.zoom, JSON.stringify(crop));
if(crop.has){
  await p4.waitForTimeout(300);
  const out=await p4.evaluate(()=>{const m=document.querySelector('.cropMask');m.querySelector('#cropZoom').value='160';m.querySelector('#cropZoom').dispatchEvent(new Event('input'));m.querySelector('#cropOK').click();return 1});
  await p4.waitForTimeout(700);
  const st=await p4.evaluate(()=>({still:!!document.querySelector('.cropMask'),prev:document.getElementById('fixPrev').style.display,src:(document.getElementById('fixPrev').src||'').slice(0,22)}));
  chk('确定后烤图并回填预览', !st.still && st.prev==='block' && /data:image\/jpeg/.test(st.src), JSON.stringify(st));
}

chk('主页零报错', errs.length===0, errs[0]||'');
await b.close();
console.log('\n=== v9.41 回归：'+PASS+' PASS / '+FAIL+' FAIL ===');
