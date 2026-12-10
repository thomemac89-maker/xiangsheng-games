/** v12.67 验证：
 *  1) 换卡到账弹窗大卡水平/垂直居中（与光晕同心）
 *  2) 地区卡（相声大地图）勘误面板：无图片上传入口、有禁传说明、无「提交照片」类型、无上传须知
 *  3) 普通演员卡勘误面板：上传入口在、上传须知在、有「提交照片」类型
 *  4) 申卡弹层切「地区」：照片行隐藏 + 禁传说明 + 须知隐藏；切回「演员」全部恢复
 *  5) 地区卡选文件被拦截（addImg 不产生）
 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL='http://127.0.0.1:4220/index.html?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;
const ok=(n,c,i)=>{console.log((c?'PASS ':'FAIL ')+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{try{localStorage.setItem('ann_v12490','1')}catch(e){}});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto(URL,{waitUntil:'load',timeout:120000});
await p.waitForTimeout(5000);
await p.evaluate(()=>{
  try{dismissDisclaimer()}catch(e){}
  try{$('annMask').style.display='none';$('annOk')&&$('annOk').click()}catch(e){}
  try{closeAnn&&closeAnn()}catch(e){}
  document.querySelectorAll('.sheet.on,.mask').forEach(x=>x.classList.remove('on'));
  const m=document.getElementById('mask');if(m)m.classList.add('hidden');
});
await p.waitForTimeout(500);

/* ===== 1) 换卡到账弹窗居中 ===== */
const tg = await p.evaluate(async ()=>{
  const reg = ALL.find(c=>c.type==='region') || ALL[0];
  const act = ALL.find(c=>c.type!=='region' && c.rare==='UR') || ALL[2];
  queueTradeGain([{paidKey:act.key,gotKey:reg.key,otherNick:'验收入'}]);
  await new Promise(r=>setTimeout(r,700));
  const stage=document.getElementById('tgStage');
  const wrap=document.getElementById('tgWrap');
  const card=wrap.querySelector('.card3d');
  const sr=stage.getBoundingClientRect(), wr=wrap.getBoundingClientRect();
  const cr=card?card.getBoundingClientRect():null;
  const cs=getComputedStyle(stage);
  return {
    open:document.getElementById('tgMask').classList.contains('on'),
    stageDisp:cs.display, stageJustify:cs.justifyContent,
    stageCX:+(sr.left+sr.width/2).toFixed(1), wrapCX:+(wr.left+wr.width/2).toFixed(1),
    offX:+Math.abs((wr.left+wr.width/2)-(sr.left+sr.width/2)).toFixed(2),
    stageW:+sr.width.toFixed(1), wrapW:+wr.width.toFixed(1),
    cardCX:cr?+(cr.left+cr.width/2).toFixed(1):null,
    cardOff:cr?+Math.abs((cr.left+cr.width/2)-(sr.left+sr.width/2)).toFixed(2):null,
    ry:card?getComputedStyle(card).getPropertyValue('--ry').trim():null,
    rx:card?getComputedStyle(card).getPropertyValue('--rx').trim():null,
  };
});
ok('换卡弹窗打开', tg.open, tg.open);
ok('tgStage 为 flex 居中', tg.stageDisp==='flex' && tg.stageJustify==='center', {d:tg.stageDisp,j:tg.stageJustify});
ok('大卡相对光晕水平居中(偏差<2px)', tg.offX<2 && tg.cardOff<2, {offX:tg.offX,cardOff:tg.cardOff,stageCX:tg.stageCX,wrapCX:tg.wrapCX});
ok('大卡正面朝前(ry=0,rx=0)', parseFloat(tg.ry)===0 && parseFloat(tg.rx)===0, {ry:tg.ry,rx:tg.rx});
await p.screenshot({path:'../ad_video/frames/v1267_tg.png'});
await p.evaluate(()=>{try{closeTradeGain()}catch(e){}});
await p.waitForTimeout(300);

/* ===== 2) 地区卡勘误面板 ===== */
const rg = await p.evaluate(()=>{
  const c=ALL.find(x=>x.type==='region')||ALL[0];
  openFix(c);
  const chips=[...document.querySelectorAll('#fixTypes .fchip')].map(x=>x.textContent);
  const row=document.getElementById('fixPhotoRow'),ban=document.getElementById('fixPhotoBan'),warn=document.getElementById('fixUpWarn');
  return {name:c.name,isRegion:c.type==='region',chips,
    rowDisp:getComputedStyle(row).display, banDisp:getComputedStyle(ban).display,
    warnDisp:getComputedStyle(warn).display, banText:ban.textContent.slice(0,40)};
});
ok('地区卡判定正确', rg.isRegion, rg.name);
ok('地区卡：图片上传入口隐藏', rg.rowDisp==='none', rg.rowDisp);
ok('地区卡：禁传说明显示', rg.banDisp!=='none', rg.banDisp);
ok('地区卡：上传须知隐藏(入口已无)', rg.warnDisp==='none', rg.warnDisp);
ok('地区卡：类型里没有「提交照片」', !rg.chips.includes('提交照片'), rg.chips);
await p.screenshot({path:'../ad_video/frames/v1267_fix_region.png'});

/* ===== 3) 普通演员卡勘误面板 ===== */
const ac = await p.evaluate(()=>{
  const c=ALL.find(x=>x.type!=='region'&&x.type!=='work'&&x.name&&x.name.length>1)||ALL[5];
  openFix(c);
  const chips=[...document.querySelectorAll('#fixTypes .fchip')].map(x=>x.textContent);
  const row=document.getElementById('fixPhotoRow'),ban=document.getElementById('fixPhotoBan'),warn=document.getElementById('fixUpWarn');
  return {name:c.name,chips,
    rowDisp:getComputedStyle(row).display, banDisp:getComputedStyle(ban).display,
    warnDisp:getComputedStyle(warn).display, warnText:warn.textContent.slice(0,60),
    warnH:+warn.getBoundingClientRect().height.toFixed(1)};
});
ok('普通卡：图片上传入口可见', ac.rowDisp!=='none', ac.rowDisp);
ok('普通卡：无禁传说明', ac.banDisp==='none', ac.banDisp);
ok('普通卡：上传须知可见', ac.warnDisp!=='none' && ac.warnH>20, {d:ac.warnDisp,h:ac.warnH});
ok('普通卡：保留「提交照片」类型', ac.chips.includes('提交照片'), ac.chips);
ok('须知含违规内容提示', /违法违规|色情低俗/.test(ac.warnText) && /肖像权|著作权/.test(ac.warnText), ac.warnText);
await p.screenshot({path:'../ad_video/frames/v1267_fix_actor.png'});

/* ===== 4/5) 申卡弹层地区卡 + 选文件拦截 ===== */
await p.evaluate(()=>{$('fixSheet').classList.remove('on')});
const ad = await p.evaluate(async ()=>{
  openAddSheet();
  await new Promise(r=>setTimeout(r,200));
  const row=()=>getComputedStyle($('addPhotoRow')).display;
  const ban=()=>getComputedStyle($('addPhotoBan')).display;
  const warn=()=>getComputedStyle($('addUpWarn')).display;
  const before={row:row(),ban:ban(),warn:warn()};
  /* 切到地区 */
  const chip=[...document.querySelectorAll('#addTypeChips .fchip')].find(x=>x.textContent==='地区');
  chip.click();
  await new Promise(r=>setTimeout(r,150));
  const region={row:row(),ban:ban(),warn:warn(),type:addType};
  /* 尝试塞文件（应被拦截，addImg 保持 null） */
  const dt=new DataTransfer();
  dt.items.add(new File([new Uint8Array([1,2,3])],'t.png',{type:'image/png'}));
  const inp=$('addFile');inp.files=dt.files;
  inp.dispatchEvent(new Event('change',{bubbles:true}));
  await new Promise(r=>setTimeout(r,300));
  const afterPick={img:addImg,fileVal:inp.value};
  /* 切回演员 */
  const chip2=[...document.querySelectorAll('#addTypeChips .fchip')].find(x=>x.textContent==='演员');
  chip2.click();
  await new Promise(r=>setTimeout(r,150));
  const back={row:row(),ban:ban(),warn:warn(),type:addType};
  return {before,region,afterPick,back};
});
ok('申卡默认(演员)：照片行可见', ad.before.row!=='none', ad.before);
ok('申卡切地区：照片行隐藏', ad.region.row==='none' && ad.region.type==='region', ad.region);
ok('申卡切地区：禁传说明显示', ad.region.ban!=='none', ad.region.ban);
ok('申卡切地区：上传须知隐藏', ad.region.warn==='none', ad.region.warn);
ok('申卡地区卡：选文件被拦截(addImg=null)', ad.afterPick.img===null && ad.afterPick.fileVal==='', ad.afterPick);
ok('申卡切回演员：全部恢复', ad.back.row!=='none' && ad.back.ban==='none' && ad.back.warn!=='none', ad.back);
await p.screenshot({path:'../ad_video/frames/v1267_add_region.png'});

/* ===== 报错检查 ===== */
const real=errs.filter(e=>!/localStorage|SecurityError|Failed to load resource|net::|supabase|favicon/i.test(e));
ok('无新增 JS 报错', real.length===0, real.slice(0,3));

console.log(fail?`\n== ${fail} 项失败 ==`:'\n== 全部通过 ==');
await b.close();
process.exit(fail?1:0);
