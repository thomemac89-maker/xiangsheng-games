/** v12.66 验证：抽卡/换卡大卡 可旋转 + 松手回正 + 初始正面 + 抽卡翻卡动画保留 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL='http://127.0.0.1:4220/index.html?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;
const ok=(n,c,i)=>{console.log((c?'PASS ':'FAIL ')+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto(URL,{waitUntil:'load',timeout:120000});
await p.waitForTimeout(4000);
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
  return {found:true,cls:w.className,
    ry:w.style.getPropertyValue('--ry')||'(unset)',rx:w.style.getPropertyValue('--rx')||'(unset)',
    ryComp:cs.getPropertyValue('--ry')||'(unset)',rxComp:cs.getPropertyValue('--rx')||'(unset)',
    pe:cs.pointerEvents,spin:!!w.__spin};
},sel);

// 模拟拖动：dx 让 ry 到 51deg 附近，dy 让 rx 偏离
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

// ===== 换卡到账弹窗 =====
await p.evaluate(()=>{
  const a=ALL.find(x=>x.rare==='R')||ALL[0];
  const c=ALL.find(x=>x.rare==='SSR')||ALL[1];
  _tgQueue=[];_tgShowing=false;
  queueTradeGain([{gotKey:c.key,paidKey:a.key,otherNick:'v1266'}]);
});
await p.waitForTimeout(300);
const tg0=await readCard('#tgWrap');
console.log('TG_INIT',JSON.stringify(tg0));
ok('换卡卡存在',tg0.found);
ok('换卡卡初始正面(ryComp=0deg)',tg0.ryComp==='0deg',tg0.ryComp);
ok('换卡卡可交互(非none)',tg0.pe!=='none',tg0.pe);
ok('换卡卡已绑定旋转',tg0.spin===true);
const tgDrag=await drag('#tgWrap',60,30);
await p.waitForTimeout(60);
ok('换卡卡拖动后角度变化',tgDrag.ry!=='0deg',tgDrag);
const tgUp=await release('#tgWrap');
console.log('TG_AFTER_UP',JSON.stringify(tgUp));
const ryOk=(Math.round(parseFloat(tgUp.ry)/180)*180)===parseFloat(tgUp.ry);
ok('换卡松手回正到180倍数',ryOk,tgUp.ry);
ok('换卡松手rx归零',parseFloat(tgUp.rx)===0,tgUp.rx);

// ===== 抽卡弹窗 =====
await p.evaluate(()=>{
  closeTradeGain();
  const c=ALL.find(x=>x.rare==='SSR')||ALL[0];
  lastCards=[c];showStagedBig(c);
});
await p.waitForTimeout(120);
const drawEarly=await readCard('#bigCardWrap'); // rAF flip 前，应背面180
console.log('DRAW_EARLY',JSON.stringify(drawEarly));
await p.waitForTimeout(1400); // flip 动画结束，应正面0
const draw0=await readCard('#bigCardWrap');
console.log('DRAW_INIT',JSON.stringify(draw0));
ok('抽卡卡存在',draw0.found);
ok('抽卡卡翻卡后正面(ryComp=0deg)',draw0.ryComp==='0deg',draw0.ryComp);
ok('抽卡卡可交互(非none)',draw0.pe!=='none',draw0.pe);
ok('抽卡卡已绑定旋转',draw0.spin===true);
const drawDrag=await drag('#bigCardWrap',60,30);
await p.waitForTimeout(60);
ok('抽卡卡拖动后角度变化',drawDrag.ry!=='0deg',drawDrag);
const drawUp=await release('#bigCardWrap');
console.log('DRAW_AFTER_UP',JSON.stringify(drawUp));
const ryOk2=(Math.round(parseFloat(drawUp.ry)/180)*180)===parseFloat(drawUp.ry);
ok('抽卡松手回正到180倍数',ryOk2,drawUp.ry);
ok('抽卡松手rx归零',parseFloat(drawUp.rx)===0,drawUp.rx);

await p.screenshot({path:'tests/_verify_v1266_card.png'});
ok('0 页面错误',errs.length===0,errs);
console.log('\n==== '+(fail===0?'ALL PASS':'FAIL='+fail)+' ====');
await b.close();
process.exit(fail?1:0);
