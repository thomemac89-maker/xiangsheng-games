import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;const ok=(n,c,i)=>{console.log((c?'PASS':'FAIL')+' '+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const p=await b.newPage({viewport:{width:390,height:844}});
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,180)));
await p.goto('http://127.0.0.1:4196/',{waitUntil:'load',timeout:120000});
await p.waitForTimeout(6000);

// 同卡拦截：对方换出朱绍文，我也选朱绍文
const same=await p.evaluate(async()=>{
  ALL.slice(0,5).forEach(c=>{save.got[c.key]=1});
  save.cloud={on:true,code:'T99',nick:'同卡测试'};
  const fake={config:{endpoint:'https://example.invalid'},
    auth:{getSession:async()=>({data:{user:{id:'u'}},error:null}),sessions:{peek:()=>null,forceRefresh:async()=>({})}},
    database:{rpc:async(name)=>{
      if(name==='xs_trade_mine_v1')return{data:[],error:null};
      if(name==='xs_trade_query_v1')return{data:{ok:true,token:'AAA111',from_key:'actor:朱绍文',from_nick:'甲',maker_has:1},error:null};
      return{data:[],error:null};
    },from:()=>({select:async()=>({data:[],error:null})})}};
  cloud=fake;
  openTradePanel(null,'accept');
  await new Promise(r=>setTimeout(r,250));
  document.getElementById('__trTok').value='AAA111';
  document.getElementById('__trQuery').click();
  await new Promise(r=>setTimeout(r,1500));
  document.getElementById('__trPick2').click();
  await new Promise(r=>setTimeout(r,400));
  // 选朱绍文（和对方同一张）
  const row=[...document.querySelectorAll('#__tpList [data-k]')].find(x=>x.textContent.includes('朱绍文'));
  row.click();
  await new Promise(r=>setTimeout(r,500));
  const ui=document.getElementById('__tradeUI');
  const btn=document.getElementById('__trAccept');
  return {txt:ui.innerText.slice(-300),disabled:btn?btn.disabled:null,hint:/同一张卡，换不了/.test(ui.innerText)};
});
console.log('SAME',JSON.stringify(same));
ok('同卡时确认按钮被禁用',same.disabled===true);
ok('同卡时给出中文提示',same.hint===true,same.txt.slice(-120));

// 错误中文化：服务端返回英文 cannot swap same card
const errMsg=await p.evaluate(async()=>{
  const fake={config:{endpoint:'https://example.invalid'},
    auth:{getSession:async()=>({data:{user:{id:'u'}},error:null}),sessions:{peek:()=>null,forceRefresh:async()=>({})}},
    database:{rpc:async(name)=>{
      if(name==='xs_trade_mine_v1')return{data:[],error:null};
      if(name==='xs_trade_query_v1')return{data:{ok:true,token:'AAA111',from_key:'actor:朱绍文',from_nick:'甲',maker_has:1},error:null};
      if(name==='xs_trade_accept_v1')return{data:null,error:{message:'P0001: cannot swap same card'}};
      return{data:[],error:null};
    },from:()=>({select:async()=>({data:[],error:null})})}};
  cloud=fake;
  toast('');
  // 直接走 acceptTrade 的错误路径（绕过同卡前端拦截，模拟服务端拒绝）
  const t=document.getElementById('toast');
  try{
    const {data,error}=await cloud.database.rpc('xs_trade_accept_v1',{p_token:'AAA111',p_to_code:'T99',p_to_key:'actor:朱绍文',p_nick:'x'});
    if(error)throw error;
  }catch(e){toast('交换失败：'+tradeErr(e));}
  return t.textContent;
});
console.log('ERRMSG',JSON.stringify(errMsg));
ok('英文报错被翻成中文',/不能换同一张卡/.test(errMsg)&&!/cannot swap/i.test(errMsg),errMsg);
ok('无页面错误',errs.length===0,errs.slice(0,2));
await b.close();
console.log(fail?('FAILED '+fail):'ALL PASS');
process.exit(fail?1:0);
