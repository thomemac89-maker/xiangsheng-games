/** v12.66 混淆产物验证：卡可旋转 + 松手回正（行为判定，不依赖明文字符串/变量名） */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL='http://127.0.0.1:4221/index.html?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;
const ok=(n,c,i)=>{console.log((c?'PASS ':'FAIL ')+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto(URL,{waitUntil:'load',timeout:180000});
await p.waitForTimeout(5000);
await p.evaluate(()=>{
  try{dismissDisclaimer()}catch(e){}
  try{closeAnn&&closeAnn()}catch(e){}
  document.querySelectorAll('.sheet.on,.mask').forEach(x=>x.classList.remove('on'));
  const m=document.getElementById('mask');if(m)m.classList.add('hidden');
});
await p.waitForTimeout(300);

const readCard=async(sel)=>p.evaluate((sel)=>{
  const w=document.querySelector(sel+' .card3d');if(!w)return {found:false};
  const cs=getComputedStyle(w);
  return {found:true,ry:w.style.getPropertyValue('--ry')||'(unset)',rx:w.style.getPropertyValue('--rx')||'(unset)',
    ryComp:cs.getPropertyValue('--ry')||'(unset)',pe:cs.pointerEvents,spin:!!w.__spin};
},sel);
const drag=async(sel,dx,dy)=>p.evaluate(({sel,dx,dy})=>{
  const w=document.querySelector(sel+' .card3d');
  w.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:100,clientY:100,pointerId:1,button:0}));
  w.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:100+dx,clientY:100+dy,pointerId:1}));
  return {ry:w.style.getPropertyValue('--ry'),rx:w.style.getPropertyValue('--rx')};
},{sel,dx,dy});
const release=async(sel)=>p.evaluate((sel)=>{
  const w=document.querySelector(sel+' .card3d');
  w.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,clientX:160,clientY:130,pointerId:1}));
  return {ry:w.style.getPropertyValue('--ry'),rx:w.style.getPropertyValue('--rx')};
},sel);

// 换卡弹窗
await p.evaluate(()=>{
  const a=ALL.find(x=>x.rare==='R')||ALL[0],c=ALL.find(x=>x.rare==='SSR')||ALL[1];
  _tgQueue=[];_tgShowing=false;
  queueTradeGain([{gotKey:c.key,paidKey:a.key,otherNick:'prod'}]);
});
await p.waitForTimeout(300);
const tg0=await readCard('#tgWrap');
console.log('TG_INIT',JSON.stringify(tg0));
ok('产物换卡卡初始正面',tg0.found&&tg0.ryComp==='0deg',tg0);
ok('产物换卡卡可交互',tg0.pe!=='none',tg0.pe);
ok('产物换卡卡可旋转',tg0.spin===true);
const tgD=await drag('#tgWrap',60,30);await p.waitForTimeout(60);
ok('产物换卡拖动变角',tgD.ry!=='0deg',tgD);
const tgU=await release('#tgWrap');
ok('产物换卡松手回正',(()=>{const r=parseFloat(tgU.ry);return Math.round(r/180)*180===r&&parseFloat(tgU.rx)===0})(),tgU);

// 抽卡弹窗
await p.evaluate(()=>{try{closeTradeGain()}catch(e){};const c=ALL.find(x=>x.rare==='SSR')||ALL[0];lastCards=[c];showStagedBig(c)});
await p.waitForTimeout(1500);
const dr0=await readCard('#bigCardWrap');
console.log('DRAW_INIT',JSON.stringify(dr0));
ok('产物抽卡卡翻卡后正面',dr0.found&&dr0.ryComp==='0deg',dr0);
ok('产物抽卡卡可交互',dr0.pe!=='none',dr0.pe);
ok('产物抽卡卡可旋转',dr0.spin===true);
const drD=await drag('#bigCardWrap',60,30);await p.waitForTimeout(60);
ok('产物抽卡拖动变角',drD.ry!=='0deg',drD);
const drU=await release('#bigCardWrap');
ok('产物抽卡松手回正',(()=>{const r=parseFloat(drU.ry);return Math.round(r/180)*180===r&&parseFloat(drU.rx)===0})(),drU);

ok('0 页面错误',errs.length===0,errs);
console.log('\n==== '+(fail===0?'ALL PASS':'FAIL='+fail)+' ====');
await b.close();
process.exit(fail?1:0);
