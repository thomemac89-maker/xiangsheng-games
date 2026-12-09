/** 念招换完整端到端：A投SR卡→B投SR卡撮合→双方到账→云端核对不吞卡 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL='http://127.0.0.1:4220/index.html?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;
const ok=(n,c,i)=>{console.log((c?'PASS ':'FAIL ')+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
async function mkPage(code){
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const p=await ctx.newPage();
  await p.goto(URL,{waitUntil:'load',timeout:120000});
  await p.waitForTimeout(6000);
  await p.evaluate(async c=>{
    const r=await cloud.database.rpc('xs_save_get',{p_code:c});
    if(r&&r.data&&!r.error){
      save.got=r.data.got||{};save.cloud={on:true,code:c,nick:r.data.nick||''};
      localStorage.setItem(SKEY,JSON.stringify(save));
    }
  },code);
  return p;
}
const A=await mkPage('swape2ea');
const B=await mkPage('swape2eb');
// A 投入丁文元(SR)
const rA=await A.evaluate(async()=>{
  const c=ALL.find(x=>x.key==='actor:丁文元');
  const r=await cloud.database.rpc('xs_mjr_put_v1',{p_code:'swape2ea',p_card_key:c.key,p_nick:'甲',p_rare:c.rare});
  return r&&r.data;
});
console.log('A投入',JSON.stringify(rA));
ok('A 投入成功且未立即撮合',rA&&rA.ok&&!rA.matched,rA);
// B 投入丁广泉(SSR) → 撮合
const rB=await B.evaluate(async()=>{
  const c=ALL.find(x=>x.key==='actor:丁广泉');
  const r=await cloud.database.rpc('xs_mjr_put_v1',{p_code:'swape2eb',p_card_key:c.key,p_nick:'乙',p_rare:c.rare});
  return r&&r.data;
});
console.log('B投入',JSON.stringify(rB));
ok('B 投入触发撮合',rB&&rB.ok&&rB.matched,rB);
ok('B 撮合拿到丁文元',rB&&rB.got_key==='actor:丁文元',rB&&rB.got_key);
// 双方到账
const arrA=await A.evaluate(async()=>{
  const n=await syncTradeDeltas(true);
  return {n,dingWenyuan:save.got['actor:丁文元']||0,dingGuangquan:save.got['actor:丁广泉']||0};
});
const arrB=await B.evaluate(async()=>{
  const n=await syncTradeDeltas(true);
  return {n,dingGuangquan:save.got['actor:丁广泉']||0,dingWenyuan:save.got['actor:丁文元']||0};
});
console.log('A到账',JSON.stringify(arrA),'B到账',JSON.stringify(arrB));
ok('A 换出卡被扣(丁文元=0)',arrA.dingWenyuan===0,arrA);
ok('A 收到丁广泉',arrA.dingGuangquan>=1,arrA);
ok('B 换出卡被扣(丁广泉=0)',arrB.dingGuangquan===0,arrB);
ok('B 收到丁文元',arrB.dingWenyuan>=1,arrB);
await b.close();
console.log(fail?'\n✗ '+fail+' 项失败':'\n✓ 念招换端到端全过');
process.exit(fail?1:0);
