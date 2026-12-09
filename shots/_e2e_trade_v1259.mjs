import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const URL='http://127.0.0.1:4196/';
const A_CODE='xsE2E59aaa', B_CODE='xsE2E59bbb';
const A_OUT='actor:朱绍文', B_OUT='actor:阿彦涛';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;const ok=(n,c,i)=>{console.log((c?'PASS':'FAIL')+' '+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};

async function open(code,nick,ownKey){
  const ctx=await b.newContext({viewport:{width:390,height:844}});
  const p=await ctx.newPage();const errs=[];
  p.on('pageerror',e=>errs.push(String(e).slice(0,180)));
  await p.goto(URL,{waitUntil:'load',timeout:120000});
  await p.waitForTimeout(6500);
  await p.evaluate(async({code,nick,ownKey})=>{
    save.cloud={on:true,code,nick};
    save.got={};save.got[ownKey]=2;
    save.lv=5;save.draws=20;
    await cloud.database.rpc('xs_save_put',{p_code:code,p_data:JSON.parse(JSON.stringify(save))});
  },{code,nick,ownKey});
  return {ctx,p,errs};
}
const A=await open(A_CODE,'E2E甲',A_OUT);
const B=await open(B_CODE,'E2E乙',B_OUT);

// A：发起换卡（真实 UI）
const token=await A.p.evaluate(async({outKey})=>{
  openTradePanel(outKey,'make');
  await new Promise(r=>setTimeout(r,300));
  document.getElementById('__trMake').click();
  await new Promise(r=>setTimeout(r,1800));
  const t=document.getElementById('__tradeUI');
  const m=t&&t.innerText.match(/[A-Z0-9]{4,8}/g);
  const tok=m?m.find(x=>/\d/.test(x)&&x.length>=4):null;
  return {tok,text:t?t.innerText.slice(0,260):''};
},{outKey:A_OUT});
console.log('MAKE',JSON.stringify(token));
ok('发起换卡生成口令码',!!token.tok,token.tok);
ok('发起后提示等待接受',/等待接受|发给对方/.test(token.text),token.text.slice(0,120));

// B：接受换卡（输入口令→查询→选卡→确认）
const acc=await B.p.evaluate(async({tok})=>{
  openTradePanel(null,'accept');
  await new Promise(r=>setTimeout(r,300));
  const inp=document.getElementById('__trTok');
  inp.value=tok;
  document.getElementById('__trQuery').click();
  await new Promise(r=>setTimeout(r,2200));
  const t1=document.getElementById('__tradeUI').innerText;
  const hasPeer=t1.includes('你将得到');
  document.getElementById('__trPick2').click();
  await new Promise(r=>setTimeout(r,400));
  const first=document.querySelector('#__tpList [data-k]');
  const pickedName=first?first.innerText.split('\n').filter(Boolean)[0]:'';
  first.click();
  await new Promise(r=>setTimeout(r,400));
  const t2=document.getElementById('__tradeUI').innerText;
  const btn=document.getElementById('__trAccept');
  const canAccept=btn&&!btn.disabled;
  btn.click();
  await new Promise(r=>setTimeout(r,2600));
  const toastTxt=(document.getElementById('toast')||{}).textContent||'';
  return {hasPeer,pickedName,marked:t2.includes('已选'),canAccept,toastTxt,
    got:Object.assign({},save.got)};
},{tok:token.tok});
console.log('ACCEPT',JSON.stringify(acc));
ok('查询后显示对方要换出的卡',acc.hasPeer===true);
ok('选卡后确认按钮可用',acc.canAccept===true,acc.pickedName);
ok('接收方换出/换入都到账',acc.got[A_OUT]===1&&acc.got[B_OUT]===1,acc.got);

// A：同步到账
const back=await A.p.evaluate(async({bKey})=>{
  const n=await syncTradeDeltas(false);
  return {n,got:Object.assign({},save.got),toast:(document.getElementById('toast')||{}).textContent||''};
},{bKey:B_OUT});
console.log('BACK',JSON.stringify(back));
ok('发起方收到对方换来的卡',back.got[B_OUT]===1,back.got);
ok('发起方原卡已扣减',back.got[A_OUT]===1,back.got);
ok('到账提示说清卡名',/换卡到账/.test(back.toast)&&back.toast.includes('阿彦涛'),back.toast);

ok('A无页面错误',A.errs.length===0,A.errs.slice(0,2));
ok('B无页面错误',B.errs.length===0,B.errs.slice(0,2));
await b.close();
console.log(fail?('FAILED '+fail):'ALL PASS');
process.exit(fail?1:0);
