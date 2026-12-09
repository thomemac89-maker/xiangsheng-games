/** v12.66 线上终验：线上版本 + 两种卡可旋转 + 松手回正 + 抽卡翻卡 + 0报错 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;
const ok=(n,c,i)=>{console.log((c?'PASS ':'FAIL ')+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto(URL,{waitUntil:'load',timeout:180000});
await p.waitForTimeout(6000);
await p.evaluate(()=>{
  try{dismissDisclaimer()}catch(e){}
  try{closeAnn&&closeAnn()}catch(e){}
  document.querySelectorAll('.sheet.on,.mask').forEach(x=>x.classList.remove('on'));
  const m=document.getElementById('mask');if(m)m.classList.add('hidden');
});
await p.waitForTimeout(300);

const base=await p.evaluate(()=>({ver:XS_VER,all:ALL.length,cloud:!!cloud}));
console.log('BASE',JSON.stringify(base));
ok('线上版本=20261209n',base.ver==='20261209n',base.ver);
ok('卡池已加载',base.all>1000,base.all);

const readCard=async(sel)=>p.evaluate((sel)=>{
  const w=document.querySelector(sel+' .card3d');if(!w)return {found:false};
  const cs=getComputedStyle(w);
  return {found:true,ryComp:cs.getPropertyValue('--ry')||'(unset)',pe:cs.pointerEvents,spin:!!w.__spin};
},sel);
const drag=async(sel,dx,dy)=>p.evaluate(({sel,dx,dy})=>{
  const w=document.querySelector(sel+' .card3d');
  w.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:100,clientY:100,pointerId:1,button:0}));
  w.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:100+dx,clientY:100+dy,pointerId:1}));
  return w.style.getPropertyValue('--ry');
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
  queueTradeGain([{gotKey:c.key,paidKey:a.key,otherNick:'live'}]);
});
await p.waitForTimeout(300);
const tg=await readCard('#tgWrap');
console.log('TG',JSON.stringify(tg));
ok('线上换卡卡初始正面',tg.found&&tg.ryComp==='0deg',tg);
ok('线上换卡卡可交互',tg.pe!=='none',tg.pe);
ok('线上换卡卡可旋转',tg.spin===true);
const tgD=await drag('#tgWrap',60,30);await p.waitForTimeout(60);
ok('线上换卡拖动变角',tgD!=='0deg',tgD);
const tgU=await release('#tgWrap');
ok('线上换卡松手回正',(()=>{const r=parseFloat(tgU.ry);return Math.round(r/180)*180===r&&parseFloat(tgU.rx)===0})(),tgU);

// 抽卡弹窗
await p.evaluate(()=>{try{closeTradeGain()}catch(e){};const c=ALL.find(x=>x.rare==='SSR')||ALL[0];lastCards=[c];showStagedBig(c)});
await p.waitForTimeout(1500);
const dr=await readCard('#bigCardWrap');
console.log('DRAW',JSON.stringify(dr));
ok('线上抽卡卡翻卡后正面',dr.found&&dr.ryComp==='0deg',dr);
ok('线上抽卡卡可交互',dr.pe!=='none',dr.pe);
ok('线上抽卡卡可旋转',dr.spin===true);
const drD=await drag('#bigCardWrap',60,30);await p.waitForTimeout(60);
ok('线上抽卡拖动变角',drD!=='0deg',drD);
const drU=await release('#bigCardWrap');
ok('线上抽卡松手回正',(()=>{const r=parseFloat(drU.ry);return Math.round(r/180)*180===r&&parseFloat(drU.rx)===0})(),drU);

ok('0 页面错误',errs.length===0,errs);
console.log('\n==== '+(fail===0?'ALL PASS':'FAIL='+fail)+' ====');
await b.close();
process.exit(fail?1:0);
