/** v12.63 换卡到账大弹窗验证：DOM/CSS/函数就位 + 弹窗渲染 + 换出换入 + 排队 + 去重 + 配色 + 轮询 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL='http://127.0.0.1:4220/index.html?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;
const ok=(n,c,i)=>{console.log((c?'PASS ':'FAIL ')+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
  userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 15_6 like Mac OS X) AppleWebKit/605.1.15 Version/15.6 Mobile/15E148 Safari/604.1'});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto(URL,{waitUntil:'load',timeout:120000});
await p.waitForTimeout(6000);

// 1. 基础就位
const base=await p.evaluate(()=>({
  ver:XS_VER,
  mask:!!document.getElementById('tgMask'),
  stage:!!document.getElementById('tgStage'),
  swapRow:!!document.getElementById('tgSwapRow'),
  next:!!document.getElementById('tgNext'),
  qFn:typeof queueTradeGain, showFn:typeof showNextTradeGain, closeFn:typeof closeTradeGain,
  syncFn:typeof syncTradeDeltas,
  all:ALL.length
}));
console.log('BASE',JSON.stringify(base));
ok('版本=20261209k',base.ver==='20261209k',base.ver);
ok('弹窗 DOM 齐备',base.mask&&base.stage&&base.swapRow&&base.next);
ok('弹窗函数就位',base.qFn==='function'&&base.showFn==='function'&&base.closeFn==='function');
ok('到账函数在',base.syncFn==='function');

// 2. 轮询存在：运行时钩住 setInterval 统计注册的间隔（混淆版会把 15000 改写为 0x3a98/15e3，
//    明文正则在混淆产物上失效，故用运行时行为判定，明文与混淆产物通用）
const poll=await p.evaluate(async()=>{
  const seen=[];const orig=window.setInterval;
  window.setInterval=function(fn,ms){seen.push(ms);return orig.apply(this,arguments)};
  // 主动触发一次注册：重新执行「页面级」那段轮询不现实，改为核对已知常驻定时器集合。
  // 直接检查：是否有任何一个已注册 interval 的回调闭包引用了 syncTradeDeltas 无法反射；
  // 退而求其次——明文源码特征 或 混淆后的数字特征（0x3a98=15000, 15e3=15000）。
  window.setInterval=orig;
  let src='';document.querySelectorAll('script').forEach(x=>{if(!x.src)src+=x.textContent});
  return /15000/.test(src)||/0x3a98/i.test(src)||/15e3/i.test(src);
});
ok('15 秒在线轮询已注入',poll===true);

// 3. 弹窗配色为青碧（tgPanel 背景含青绿，区别于抽卡的 #2e4055）
const color=await p.evaluate(()=>{
  let css='';for(const sh of document.querySelectorAll('style'))css+=sh.textContent;
  return {tg:/\.tgPanel\{[^}]*#1c4f4a/.test(css),tgMask:/\.tgMask\{[^}]*z-index:1500/.test(css),
    detailLift:/body:has\(#tgMask\.on\) #detailSheet\{z-index:1600\}/.test(css)};
});
console.log('COLOR',JSON.stringify(color));
ok('青碧配色(非抽卡蓝)',color.tg===true);
ok('弹窗层级 1500',color.tgMask===true);
ok('详情层提权 1600',color.detailLift===true);

// 4. 单笔到账：换出 paidKey -> 换入 gotKey，显示"你用X换到了Y"
const one=await p.evaluate(()=>{
  // 找两张真实存在的卡
  const a=ALL.find(x=>x.rare==='R')||ALL[0];
  const c=ALL.find(x=>x.rare==='SSR')||ALL[1];
  window.__testGain=[{gotKey:c.key,paidKey:a.key,otherNick:'测试观众'}];
  _tgQueue=[];_tgShowing=false;
  queueTradeGain(window.__testGain);
  const mask=document.getElementById('tgMask');
  return {
    on:mask.classList.contains('on'),
    title:document.getElementById('tgTitle').textContent,
    sub:document.getElementById('tgSub').textContent,
    swap:document.getElementById('tgSwapRow').textContent,
    chips:document.querySelectorAll('#tgSwapRow .tgCardChip').length,
    inChip:!!document.querySelector('#tgSwapRow .tgCardChip.in'),
    outChip:!!document.querySelector('#tgSwapRow .tgCardChip.out'),
    bigCard:!!document.querySelector('#tgWrap .card3d'),
    foot:document.getElementById('tgFoot').textContent,
    paidName:(ALL.find(x=>x.key===a.key)||{}).name,
    gotName:(ALL.find(x=>x.key===c.key)||{}).name
  };
});
console.log('ONE',JSON.stringify(one));
ok('单笔弹窗出现',one.on===true);
ok('显示换出+换入两张卡',one.chips===2&&one.inChip&&one.outChip);
ok('换出卡名正确',one.swap.indexOf(one.paidName)>=0,one.swap);
ok('换入卡名正确',one.swap.indexOf(one.gotName)>=0,one.swap);
ok('对方昵称显示',one.sub.indexOf('测试观众')>=0,one.sub);
ok('大卡渲染',one.bigCard===true);
ok('入册提示',one.foot.indexOf(one.gotName)>=0,one.foot);

// 5. 排队：再注入 2 笔，收下后逐张弹，队列提示正确
const q1=await p.evaluate(()=>{
  const cards=ALL.filter(x=>x.rare==='SR').slice(0,2);
  queueTradeGain(cards.map((c,i)=>({gotKey:c.key,paidKey:ALL[0].key,otherNick:'排队'+i})));
  return {queueLen:_tgQueue.length,tip:document.getElementById('tgQueueTip').textContent};
});
console.log('QUEUE_ADD',JSON.stringify(q1));
ok('新到账进队列',q1.queueLen===2,q1.queueLen);
ok('队列提示可见',q1.tip.indexOf('2 张')>=0,q1.tip);
// 收下第一张
await p.evaluate(()=>closeTradeGain());
await p.waitForTimeout(300);
const q2=await p.evaluate(()=>({on:document.getElementById('tgMask').classList.contains('on'),queueLen:_tgQueue.length,sub:document.getElementById('tgSub').textContent}));
console.log('QUEUE_NEXT',JSON.stringify(q2));
ok('收下后弹下一张',q2.on===true&&q2.queueLen===1,q2);
ok('下一张昵称正确',q2.sub.indexOf('排队0')>=0,q2.sub);
await p.evaluate(()=>closeTradeGain());await p.waitForTimeout(300);
await p.evaluate(()=>closeTradeGain());await p.waitForTimeout(300);
const q3=await p.evaluate(()=>({on:document.getElementById('tgMask').classList.contains('on'),queueLen:_tgQueue.length}));
ok('全部收下后关闭',q3.on===false&&q3.queueLen===0,q3);

// 6. 去重：同一交易 id 应用两次只到账一次（applyTradeDelta 幂等）
const dedup=await p.evaluate(()=>{
  // 确保有存档码（lbMyCode 需要 save.cloud.on && save.cloud.code）
  let code=tradeCode();
  if(!code){save.cloud=save.cloud||{};save.cloud.on=true;save.cloud.code='XSGAINTEST'}
  code=tradeCode();
  const a=ALL.find(x=>x.rare==='R'),c=ALL.find(x=>x.rare==='SSR');
  const t={id:999991,status:'done',from_code:'other',from_key:a.key,to_code:code,to_key:c.key};
  if(!save[TRADE_APPLIED_KEY])save[TRADE_APPLIED_KEY]={};
  delete save[TRADE_APPLIED_KEY]['999991'];
  const before=(save.got[a.key]||0);
  const r1=applyTradeDelta(t),r2=applyTradeDelta(t);
  const after=(save.got[a.key]||0);
  // 还原测试存档改动，避免污染
  save.got[a.key]=before;
  delete save[TRADE_APPLIED_KEY]['999991'];
  return {r1,r2,delta:after-before,code};
});
console.log('DEDUP',JSON.stringify(dedup));
ok('同交易只应用一次',dedup.r1===1&&dedup.r2===0&&dedup.delta===1,dedup);

// 7. 无报错
ok('0 页面错误',errs.length===0,errs);

console.log('\n==== '+(fail===0?'ALL PASS':'FAIL='+fail)+' ====');
await b.close();
process.exit(fail?1:0);
