import { createRequire } from 'module';
const rq=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium }=rq('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:420,height:900},deviceScaleFactor:2});
await p.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/xiangsheng-single.html');
await p.waitForTimeout(1200);
await p.evaluate(()=>{try{$('lvDialog').classList.remove('on')}catch(e){};$('mask').classList.add('hidden')});
// 全卡码
await p.evaluate(()=>{$('redeemInput').value='JICHI2026ALL';$('redeemBtn').click()});
await p.waitForTimeout(300);
await p.evaluate(()=>{try{$('shMask').classList.remove('on')}catch(e){};try{$('detailSheet').classList.remove('on')}catch(e){};try{$('lvDialog').classList.remove('on')}catch(e){}});
// 图鉴
await p.evaluate(()=>{$('codexSheet').classList.add('on');buildGrid()});
await p.waitForTimeout(500);
await p.locator('#codexSheet').screenshot({path:'v926_codex.png'});
// 详情：郭德纲 正面 + 卡背
await p.evaluate(()=>{$('codexSheet').classList.remove('on');const c=ALL.find(x=>x.key==='actor:郭德纲');showDetail(c,[c])});
await p.waitForTimeout(500);
await p.locator('#detailSheet').screenshot({path:'v926_card_front.png'});
// 翻到背面
await p.evaluate(()=>{const f=document.querySelector('#detailBody .dcard3d');if(f)f.classList.add('flipped')});
await p.waitForTimeout(600);
await p.locator('#detailSheet').screenshot({path:'v926_card_back.png'});
// 审核台
await p.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/xiangsheng-single.html#admin');
await p.waitForTimeout(700);await p.reload();await p.waitForTimeout(1000);
await p.evaluate(()=>{$('aKey').value='jiachi2026';$('aKeyBtn').click()});
await p.waitForTimeout(500);
await p.screenshot({path:'v926_admin_fb.png',fullPage:false});
await p.evaluate(()=>{[...document.querySelectorAll('.aTab')].find(x=>x.dataset.p==='edit').click()});
await p.waitForTimeout(300);
await p.screenshot({path:'v926_admin_edit.png',fullPage:false});
console.log('shots done');
await b.close();
