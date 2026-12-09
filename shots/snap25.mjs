import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html';
let ok=0,fail=0;
function assert(name,cond,detail){if(cond){ok++;console.log('✓',name)}else{fail++;console.log('✗',name,detail||'')}}
const browser=await chromium.launch({channel:'msedge',headless:true});
const errs=[];
// 设备A：抽几张卡 → 设置存档码 → 云端备份
const ctxA=await browser.newContext({viewport:{width:390,height:844}});
ctxA.on('pageerror',e=>errs.push('A:'+e.message));
const a=await ctxA.newPage();
await a.goto(URL);await a.waitForTimeout(1200);
await a.evaluate(()=>{const m=document.getElementById('mask');if(m)m.classList.add('hidden')});
const before=await a.evaluate(()=>{save.got['actor:马三立']=(save.got['actor:马三立']||0)+2;save.man+=500;persistNow();return {got:save.got['actor:马三立'],man:save.man}});
assert('设备A注入进度',before.got===2&&before.man>=500,JSON.stringify(before));
await a.click('#ruleBtn');await a.waitForTimeout(250);
await a.fill('#cloudCodeInput','鸡翅2026');await a.click('#cloudSaveBtn');await a.waitForTimeout(1500);
assert('设备A备份提示成功',await a.evaluate(()=>document.getElementById('cloudSaveStat').textContent.includes('鸡翅2026')));
// 等自动防抖上传
await a.evaluate(()=>persistNow());await a.waitForTimeout(2500);
// 设备B：全新环境（模拟换微信）→ 找回
const ctxB=await browser.newContext({viewport:{width:390,height:844}});
ctxB.on('pageerror',e=>errs.push('B:'+e.message));
const b=await ctxB.newPage();
await b.goto(URL);await b.waitForTimeout(1200);
const empty=await b.evaluate(()=>({got:Object.keys(save.got).length,lv:save.lv}));
assert('设备B初始为空档',empty.got===0&&empty.lv>=1,JSON.stringify(empty));
await b.evaluate(()=>{const m=document.getElementById('mask');if(m)m.classList.add('hidden')});
await b.click('#ruleBtn');await b.waitForTimeout(250);
// 错误码处理（先给B注入本地进度，确保错误码不覆盖）
await b.evaluate(()=>{save.got['actor:马三立']=1;persistNow()});
await b.fill('#cloudRestoreInput','不存在码99');await b.click('#cloudRestoreBtn');await b.waitForTimeout(1200);
assert('错误码不覆盖存档',await b.evaluate(()=>save.got['actor:马三立']===1));
await b.fill('#cloudRestoreInput','鸡翅2026');
await b.evaluate(()=>{window.confirm=()=>true});
await b.click('#cloudRestoreBtn');await b.waitForTimeout(1800);
const restored=await b.evaluate(()=>({got:save.got['actor:马三立'],man:save.man,code:save.cloud&&save.cloud.code}));
assert('设备B找回成功（马三立×2 + 蔓 + 存档码）',restored.got===2&&restored.man>=500&&restored.code==='鸡翅2026',JSON.stringify(restored));
// 收款码图片加载
assert('微信收款码已加载',await a.evaluate(()=>document.querySelectorAll('#rwWx img').length===1));
assert('支付宝收款码已加载',await a.evaluate(()=>document.querySelectorAll('#rwAli img').length===1));
console.log('JS错误:',errs.length?errs.join(';'):'无');
assert('无JS错误',errs.length===0);
console.log(`\n结果: ${ok} 过 / ${fail} 败`);
await browser.close();
process.exit(fail?1:0);
