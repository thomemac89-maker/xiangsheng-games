/** 换卡大厅端到端：A挂卡+许愿→B看到→B用卡换走→双方到账→不吞卡 */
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
  await p.goto(URL,{waitUntil:'load',timeout:120000});await p.waitForTimeout(6000);
  await p.evaluate(async c=>{const r=await cloud.database.rpc('xs_save_get',{p_code:c});if(r&&r.data&&!r.error){save.got=r.data.got||{};save.cloud={on:true,code:c,nick:r.data.nick||''};localStorage.setItem(SKEY,JSON.stringify(save))}},code);
  return p;
}
const A=await mkPage('swape2ea'), B=await mkPage('swape2eb');
// A 挂丁文元 + 写想要
const put=await A.evaluate(async()=>{const r=await cloud.database.rpc('xs_hall_put_v1',{p_code:'swape2ea',p_card_key:'actor:丁文元',p_nick:'甲',p_want:'想要丁广泉'});return r&&r.data});
console.log('A挂单',JSON.stringify(put));
ok('A 挂单成功',put&&put.ok&&put.id,put);
const lid=put.id;
// B 看到挂单
const list=await B.evaluate(async()=>{const r=await cloud.database.rpc('xs_hall_list_v1',{p_code:'swape2eb',p_limit:50});return r&&r.data});
console.log('B大厅',JSON.stringify(list&&list.slice(0,2)));
ok('B 看到 A 的挂单',Array.isArray(list)&&list.some(x=>x.id===lid&&x.card_key==='actor:丁文元'),list&&list.length);
const selfList=await A.evaluate(async()=>{const r=await cloud.database.rpc('xs_hall_list_v1',{p_code:'swape2ea',p_limit:50});return r&&r.data});
ok('A 看不到自己的挂单',Array.isArray(selfList)&&!selfList.some(x=>x.id===lid));
// B 用丁广泉换走
const take=await B.evaluate(async id=>{const r=await cloud.database.rpc('xs_hall_take_v1',{p_code:'swape2eb',p_id:id,p_my_key:'actor:丁广泉',p_nick:'乙'});return r&&r.data},lid);
console.log('B换走',JSON.stringify(take));
ok('B 换走成功拿到丁文元',take&&take.got_key==='actor:丁文元',take);
// 双方到账
const arrA=await A.evaluate(async()=>{const n=await syncTradeDeltas(true);return{n,w:save.got['actor:丁文元']||0,g:save.got['actor:丁广泉']||0}});
const arrB=await B.evaluate(async()=>{const n=await syncTradeDeltas(true);return{n,g:save.got['actor:丁广泉']||0,w:save.got['actor:丁文元']||0}});
console.log('A到账',JSON.stringify(arrA),'B到账',JSON.stringify(arrB));
ok('A 挂出卡被扣、收到丁广泉',arrA.w===0&&arrA.g>=1,arrA);
ok('B 换出卡被扣、收到丁文元',arrB.g===0&&arrB.w>=1,arrB);
// 重复换走被拒
const dup=await B.evaluate(async id=>{try{const r=await cloud.database.rpc('xs_hall_take_v1',{p_code:'swape2eb',p_id:id,p_my_key:'actor:丁广泉',p_nick:'乙'});if(r&&r.error)return{rejected:true,msg:String(r.error.message||r.error).slice(0,40)};return {rejected:false,r:r&&r.data}}catch(e){return{rejected:true,msg:String(e.message||e).slice(0,40)}}},lid);
console.log('重复换',JSON.stringify(dup));
ok('重复换走被拒',dup.rejected===true,dup);
await b.close();
console.log(fail?'\n✗ '+fail+' 项失败':'\n✓ 换卡大厅端到端全过');
process.exit(fail?1:0);
