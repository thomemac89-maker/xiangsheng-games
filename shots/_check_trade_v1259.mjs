import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const base='http://127.0.0.1:4196/';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;const ok=(n,c,i)=>{console.log((c?'PASS':'FAIL')+' '+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto(base,{waitUntil:'load',timeout:120000});await p.waitForTimeout(6000);

// 压测：把全部 1900+ 张卡都设为已拥有，再打开选卡器
const r=await p.evaluate(()=>{
  const n=ALL.length;
  ALL.forEach(c=>{save.got[c.key]=1});
  save.cloud={on:true,code:'TESTCODE9',nick:'换卡测试'};
  window.__picked=null;
  const t0=performance.now();
  openTradePick(k=>{window.__picked=k});
  const cost=performance.now()-t0;
  const rows=document.querySelectorAll('#__tpList [data-k]').length;
  const cnt=document.getElementById('__tpCount').textContent;
  return {n,cost:Math.round(cost),rows,cnt,searchPh:document.getElementById('__tpSearch').placeholder};
});
console.log('PICK',JSON.stringify(r));
ok('卡池已造出上千张已拥有卡',r.n>=1500,r.n);
ok('选卡器首屏只挂40行',r.rows>0&&r.rows<=40,r.rows);
ok('首屏渲染耗时<300ms',r.cost<300,r.cost+'ms');
ok('显示进度提示',/已显示\s*\d+\s*\/\s*\d+/.test(r.cnt),r.cnt);

// 搜索响应
const s=await p.evaluate(()=>{
  const el=document.getElementById('__tpSearch');
  el.value='朱';
  const t0=performance.now();el.dispatchEvent(new Event('input'));
  const cost=performance.now()-t0;
  const rows=[...document.querySelectorAll('#__tpList [data-k]')].map(x=>x.textContent);
  const cnt=document.getElementById('__tpCount').textContent;
  return {cost:Math.round(cost),n:rows.length,sample:rows.slice(0,3),cnt};
});
console.log('SEARCH',JSON.stringify(s));
ok('搜索耗时<200ms',s.cost<200,s.cost+'ms');
ok('搜索结果数已收敛',s.n<40&&s.n>0,s.n);
ok('搜索结果包含朱',s.sample.every(x=>x.includes('朱')),s.sample);

// 清空搜索后滚动加载
const more=await p.evaluate(()=>{
  const el=document.getElementById('__tpSearch');el.value='';el.dispatchEvent(new Event('input'));
  const before=document.querySelectorAll('#__tpList [data-k]').length;
  const list=document.getElementById('__tpList');
  list.scrollTop=list.scrollHeight;list.dispatchEvent(new Event('scroll'));
  const after=document.querySelectorAll('#__tpList [data-k]').length;
  return {before,after,cnt:document.getElementById('__tpCount').textContent};
});
console.log('MORE',JSON.stringify(more));
ok('下滑能续加卡',more.after>more.before,more);

// 点击选卡
const pick=await p.evaluate(()=>{
  const first=document.querySelector('#__tpList [data-k]');
  const name=first.querySelector('div div').textContent;
  first.click();
  return {picked:window.__picked,name,maskGone:!document.getElementById('__tradePick')};
});
console.log('PICKED',JSON.stringify(pick));
ok('点卡能选中并回调',!!pick.picked&&pick.picked.startsWith('actor:'),pick);
ok('选中后弹层关闭',pick.maskGone===true);

// 记录页：mock 一笔 pending 交易，验证是我发起的能看到取消按钮
await p.evaluate(()=>{
  const fake={config:{endpoint:'https://example.invalid'},
    auth:{getSession:async()=>({data:{user:{id:'u'}},error:null}),sessions:{peek:()=>null,forceRefresh:async()=>({})}},
    database:{rpc:async(name,args)=>{
      if(name==='xs_trade_mine_v1')return{data:[{id:1,token:'ABC123',status:'pending',from_code:'TESTCODE9',from_key:'actor:朱绍文',from_nick:'换卡测试',to_code:null,to_key:null,to_nick:null,created_at:'2026-12-09T15:00:00'}],error:null};
      if(name==='xs_visit')return{data:{pv:1},error:null};
      return{data:[],error:null};
    },from:()=>({select:async()=>({data:[],error:null})})}};
  cloud=fake;
  openTradePanel(null,'mine');
});
await p.waitForTimeout(1200);
const mine=await p.evaluate(()=>{
  const m=document.getElementById('__tradeUI');
  const txt=m?m.innerText:'';
  return {open:!!m,txt:txt.slice(0,400),cancel:!!m.querySelector('[data-cancel]'),refresh:!!m.querySelector('#__trRefresh'),
    marked:txt.includes('你换出'),label:txt.includes('等待对方接受')};
});
console.log('MINE',JSON.stringify(mine));
ok('记录页显示等待对方接受',mine.label===true,mine.txt.slice(0,120));
ok('发起方能看到取消按钮',mine.cancel===true);
ok('标注你换出',mine.marked===true);
ok('有刷新状态按钮',mine.refresh===true);
ok('无页面错误',errs.length===0,errs.slice(0,2));

await b.close();
console.log(fail?('FAILED '+fail):'ALL PASS');
process.exit(fail?1:0);
