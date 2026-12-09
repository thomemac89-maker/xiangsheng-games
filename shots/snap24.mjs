import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
let ok=0,fail=0;
function assert(name,cond,detail){if(cond){ok++;console.log('✓',name)}else{fail++;console.log('✗',name,detail||'')}}
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:390,height:844}});
const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.goto(URL);await page.waitForTimeout(2500);
await page.evaluate(()=>{const m=document.getElementById('mask');if(m)m.classList.add('hidden')});
await page.click('#rewardBtn');await page.waitForTimeout(250);
assert('线上打赏面板打开',await page.evaluate(()=>document.getElementById('rewardSheet').classList.contains('on')));
// 访问量已计数（本次打开应 ≥1）
const pv=await page.evaluate(async()=>{const {data}=await cloud.database.rpc('xs_visit',{p_uid:'__线上验证__'});return data});
assert('线上访问统计 rpc',pv&&pv.pv>=1,JSON.stringify(pv));
console.log('线上访问量:',JSON.stringify(pv));
// 审核台
const p2=await browser.newPage({viewport:{width:390,height:844}});
p2.on('pageerror',e=>errs.push('admin:'+e.message));
await p2.goto(URL+'#admin');await p2.waitForTimeout(1500);
await p2.fill('#aKey','jiachi2026');await p2.click('#aKeyBtn');await p2.waitForTimeout(2500);
const sc=await p2.evaluate(async()=>{window.scrollTo(0,400);await new Promise(r=>setTimeout(r,150));return {scrolled:window.scrollY>0,visit:document.getElementById('visitStat').textContent}});
assert('线上审核台可滚动',sc.scrolled,JSON.stringify(sc));
assert('线上审核台显示访问量',/访问量 \d+/.test(sc.visit),sc.visit);
// 清理验证行
await page.evaluate(async()=>{await cloud.database.from('xs_visits').delete().eq('uid','__线上验证__')}).catch(()=>{});
console.log('JS错误:',errs.length?errs.join(';'):'无');
assert('无JS错误',errs.length===0);
console.log(`\n结果: ${ok} 过 / ${fail} 败`);
await browser.close();
process.exit(fail?1:0);
