import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
let ok=0,fail=0;
function assert(n,c,d){if(c){ok++;console.log('✓',n)}else{fail++;console.log('✗',n,d||'')}}
const browser=await chromium.launch({channel:'msedge',headless:true});
const errs=[];
const a=await browser.newPage({viewport:{width:390,height:844}});
a.on('pageerror',e=>errs.push('A:'+e.message));
await a.goto(URL);await a.waitForTimeout(2200);
await a.evaluate(()=>{const m=document.getElementById('mask');if(m)m.classList.add('hidden')});
const w=await a.evaluate(()=>({wjz:ACTORS.find(x=>x[0]==='魏吉兆')?.[2],jk:ACTORS.find(x=>x[0]==='姜昆')?.[2],yy:ACTORS.find(x=>x[0]==='杨议')?.[2]}));
assert('线上:魏吉兆R/姜昆UR/杨议SSR',w.wjz==='R'&&w.jk==='UR'&&w.yy==='SSR',JSON.stringify(w));
// 云端存档备份
await a.click('#ruleBtn');await a.waitForTimeout(250);
await a.fill('#cloudCodeInput','线上验证2026');await a.click('#cloudSaveBtn');await a.waitForTimeout(1800);
assert('线上备份成功',await a.evaluate(()=>document.getElementById('cloudSaveStat').textContent.includes('线上验证2026')));
// 新页面找回
const b=await browser.newPage({viewport:{width:390,height:844}});
b.on('pageerror',e=>errs.push('B:'+e.message));
await b.goto(URL);await b.waitForTimeout(2000);
await b.evaluate(()=>{const m=document.getElementById('mask');if(m)m.classList.add('hidden')});
await b.click('#ruleBtn');await b.waitForTimeout(250);
await b.fill('#cloudRestoreInput','线上验证2026');await b.click('#cloudRestoreBtn');await b.waitForTimeout(1800);
assert('线上找回成功',await b.evaluate(()=>save.cloud&&save.cloud.code==='线上验证2026'));
// 收款码
assert('线上微信收款码加载',await a.evaluate(()=>document.querySelectorAll('#rwWx img').length===1));
assert('线上支付宝收款码加载',await a.evaluate(()=>document.querySelectorAll('#rwAli img').length===1));
console.log('JS错误:',errs.length?errs.join(';'):'无');
assert('无JS错误',errs.length===0);
console.log(`结果: ${ok} 过 / ${fail} 败`);
await browser.close();process.exit(fail?1:0);
