import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/xiangsheng-single.html';
let pass=0,fail=0;
function assert(name,ok,extra){console.log((ok?'✅':'❌')+' '+name+(extra?' :: '+extra:''));ok?pass++:fail++}
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:390,height:844}});
await page.goto(URL);await page.waitForTimeout(1500);
// close opening mask if present
await page.evaluate(()=>{const m=document.getElementById('mask');if(m&&!m.classList.contains('hidden'))m.classList.add('hidden')});
// 1. reward sheet
await page.evaluate(()=>document.getElementById('rewardBtn').click());
assert('打赏面板打开',await page.evaluate(()=>document.getElementById('rewardSheet').classList.contains('on')));
// 2. amount chips
const chips=await page.evaluate(()=>[...document.querySelectorAll('#rwAmts .rwAmt')].map(b=>b.textContent));
assert('快捷金额 5 个按钮',chips.length===5&&chips[0]==='¥0.9'&&chips[4]==='自定义',chips.join(','));
// 3. wx zoom opens
await page.evaluate(()=>document.getElementById('rwWx').click());
assert('微信点开全屏放大层',await page.evaluate(()=>{const z=document.getElementById('rwZoom');return z.classList.contains('on')&&z.querySelector('img')!==null}));
const wxTip=await page.evaluate(()=>document.getElementById('rwzTip').textContent);
assert('微信提示长按识别',/长按/.test(wxTip),wxTip.slice(0,30));
// 4. ali zoom + one-tap button
await page.evaluate(()=>document.getElementById('rwzClose').click());
await page.evaluate(()=>document.getElementById('rwAli').click());
assert('支付宝放大层打开',await page.evaluate(()=>document.getElementById('rwZoom').classList.contains('on')));
const actOn=await page.evaluate(()=>{const a=document.getElementById('rwzAct');return a.classList.contains('on')&&/一键打开支付宝/.test(a.textContent)});
assert('一键打开支付宝按钮显示',actOn);
// 5. amount chip click → toast + would navigate (mock location)
await page.evaluate(()=>document.getElementById('rwzClose').click());
const toastMsg=await page.evaluate(()=>{const b=document.querySelector('#rwAmts .rwAmt');b.click();return document.getElementById('toast').textContent});
assert('点金额弹提示',/支付宝/.test(toastMsg),toastMsg);
// 6. new cards present in data
const dataOk=await page.evaluate(()=>{const f=typeof ACTORS!=='undefined';const n=['孙薪蕊','华轩宇','纪鸣亮'].map(x=>ACTORS.some(a=>a[0]===x));const z=ACTORS.find(a=>a[0]==='赵臣');const c=ACTORS.find(a=>a[0]==='崔津箔');return {f,all:n.every(Boolean),zhao:z&&!!z[6],cui:c&&!!c[6]}});
assert('新卡孙薪蕊/华轩宇/纪鸣亮已收录',dataOk.all,JSON.stringify(dataOk));
assert('赵臣/崔津箔已接照片',dataOk.zhao&&dataOk.cui);
// 7. codex count
await page.evaluate(()=>document.querySelector('#rewardSheet .closeBtn').click());
await page.evaluate(()=>document.getElementById('codexBtn')?.click()||document.getElementById('navCodex')?.click());
await page.waitForTimeout(400);
const codexTxt=await page.evaluate(()=>document.getElementById('codexCount')?.textContent||'');
assert('图鉴计数更新',/87\d|88\d|12\d\d/.test(codexTxt),codexTxt);
await page.screenshot({path:'v913-reward.png'});
console.log('---');console.log('PASS '+pass+' / FAIL '+fail);
await browser.close();
