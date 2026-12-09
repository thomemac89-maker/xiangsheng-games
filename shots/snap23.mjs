import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html';
let ok=0,fail=0;
function assert(name,cond,detail){if(cond){ok++;console.log('✓',name)}else{fail++;console.log('✗',name,detail||'')}}
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:390,height:844}});
const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.goto(URL);await page.waitForTimeout(1800);
await page.evaluate(()=>{const m=document.getElementById('mask');if(m)m.classList.add('hidden')});
// 1. 访问量统计
const v=await page.evaluate(()=>window._visitLast||null);
// 直接再调一次确认 rpc 通
const v2=await page.evaluate(async()=>{const {data,error}=await cloud.database.rpc('xs_visit',{p_uid:'__测试__'});return error?null:data});
assert('访问量 rpc 返回 pv/uv/pv_today',v2&&v2.pv>0&&v2.uv>0&&v2.pv_today>0,JSON.stringify(v2));
// 2. 打赏面板
await page.click('#rewardBtn');await page.waitForTimeout(300);
assert('打赏面板打开',await page.evaluate(()=>document.getElementById('rewardSheet').classList.contains('on')));
assert('打赏面板有微信/支付宝两个槽位',await page.evaluate(()=>document.querySelectorAll('#rewardSheet .rwBox').length===2));
await page.evaluate(()=>document.querySelector('#rewardSheet .closeBtn').click());
// 3. 审核台滚动修复
const p2=await browser.newPage({viewport:{width:390,height:844}});
p2.on('pageerror',e=>errs.push('admin:'+e.message));
await p2.goto(URL+'#admin');await p2.waitForTimeout(1200);
await p2.fill('#aKey','jiachi2026');await p2.click('#aKeyBtn');await p2.waitForTimeout(2200);
const sc=await p2.evaluate(async()=>{
  const before=window.scrollY;window.scrollTo(0,500);
  await new Promise(r=>setTimeout(r,150));
  return {scrolled:window.scrollY>0,docH:document.documentElement.scrollHeight,viewH:window.innerHeight,visit:document.getElementById('visitStat').textContent};
});
assert('审核台页面可滚动',sc.scrolled,JSON.stringify(sc));
assert('审核台显示访问量统计',/访问量 \d+/.test(sc.visit),sc.visit);
console.log('访问量数据:',sc.visit);
console.log('JS错误:',errs.length?errs.join(';'):'无');
assert('无JS错误',errs.length===0);
console.log(`\n结果: ${ok} 过 / ${fail} 败`);
await browser.close();
process.exit(fail?1:0);
