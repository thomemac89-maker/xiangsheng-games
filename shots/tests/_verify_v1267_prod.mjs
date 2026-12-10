/** v12.67 正式服（混淆产物）验证：跑 deploy-xs 而非明文源，确认构建没把新逻辑搅坏 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL='http://127.0.0.1:4221/index.html?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;
const ok=(n,c,i)=>{console.log((c?'PASS ':'FAIL ')+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{try{localStorage.setItem('ann_v12490','1')}catch(e){}});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto(URL,{waitUntil:'load',timeout:120000});
await p.waitForTimeout(6000);
await p.evaluate(()=>{
  try{dismissDisclaimer()}catch(e){}
  try{$('annMask').style.display='none'}catch(e){}
  document.querySelectorAll('.sheet.on').forEach(x=>x.classList.remove('on'));
  const m=document.getElementById('mask');if(m)m.classList.add('hidden');
});
await p.waitForTimeout(500);

const tg = await p.evaluate(async ()=>{
  const reg=ALL.find(c=>c.type==='region')||ALL[0];
  const act=ALL.find(c=>c.type!=='region')||ALL[2];
  queueTradeGain([{paidKey:act.key,gotKey:reg.key,otherNick:'验收'}]);
  await new Promise(r=>setTimeout(r,700));
  const stage=$('tgStage'),wrap=$('tgWrap'),card=wrap.querySelector('.card3d');
  const sr=stage.getBoundingClientRect(),wr=wrap.getBoundingClientRect();
  return {open:$('tgMask').classList.contains('on'),
    stageDisp:getComputedStyle(stage).display,
    offX:+Math.abs((wr.left+wr.width/2)-(sr.left+sr.width/2)).toFixed(2),
    ry:card?getComputedStyle(card).getPropertyValue('--ry').trim():null};
});
ok('正式服：换卡弹窗打开', tg.open, tg.open);
ok('正式服：卡片水平居中(偏差<2px)', tg.offX<2, tg.offX);
ok('正式服：卡片正面 ry=0', parseFloat(tg.ry)===0, tg.ry);
await p.evaluate(()=>{try{closeTradeGain()}catch(e){}});
await p.waitForTimeout(300);

const r = await p.evaluate(()=>{
  const reg=ALL.find(c=>c.type==='region')||ALL[0];
  openFix(reg);
  const st1={row:getComputedStyle($('fixPhotoRow')).display,ban:getComputedStyle($('fixPhotoBan')).display,
    warn:getComputedStyle($('fixUpWarn')).display,
    chips:[...document.querySelectorAll('#fixTypes .fchip')].map(x=>x.textContent)};
  $('fixSheet').classList.remove('on');
  const act=ALL.find(c=>c.type!=='region')||ALL[2];
  openFix(act);
  const st2={row:getComputedStyle($('fixPhotoRow')).display,ban:getComputedStyle($('fixPhotoBan')).display,
    warn:getComputedStyle($('fixUpWarn')).display};
  $('fixSheet').classList.remove('on');
  openAddSheet();
  const before=getComputedStyle($('addPhotoRow')).display;
  [...document.querySelectorAll('#addTypeChips .fchip')].find(x=>x.textContent==='地区').click();
  const s3={row:getComputedStyle($('addPhotoRow')).display,ban:getComputedStyle($('addPhotoBan')).display,
    warn:getComputedStyle($('addUpWarn')).display,type:addType};
  $('addSheet').classList.remove('on');
  return {st1,st2,before,s3};
});
ok('正式服：地区卡入口隐藏', r.st1.row==='none' && r.st1.ban!=='none' && r.st1.warn==='none', r.st1.row+'/'+r.st1.ban+'/'+r.st1.warn);
ok('正式服：地区卡无「提交照片」', !r.st1.chips.includes('提交照片'), r.st1.chips);
ok('正式服：普通卡入口在+须知在', r.st2.row!=='none' && r.st2.ban==='none' && r.st2.warn!=='none', r.st2);
ok('正式服：申卡切地区隐藏入口', r.s3.row==='none' && r.s3.ban!=='none' && r.s3.type==='region', r.s3);

const real=errs.filter(e=>!/localStorage|SecurityError|Failed to load resource|net::|supabase|favicon/i.test(e));
ok('正式服：无 JS 报错', real.length===0, real.slice(0,3));

console.log(fail?`\n== ${fail} 项失败 ==`:'\n== 正式服全部通过 ==');
await b.close();
process.exit(fail?1:0);
