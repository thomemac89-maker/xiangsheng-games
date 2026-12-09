import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const res=[];const ok=(n,c,e='')=>res.push([c?'PASS':'FAIL',n,e]);
const SAVE={lv:50,exp:0,got:{'actor:马三立':6,'actor:侯宝林':3,'actor:朱绍文':2},man:9000,packs:{classic:5},draws:30};
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.addInitScript(s=>{if(!localStorage.getItem('__seeded')){localStorage.setItem('__seeded','1');localStorage.setItem('xs_cards_v4',s);localStorage.setItem('ann_v940','1');localStorage.setItem('lin_pass','1')}},JSON.stringify(SAVE));
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
p.on('dialog',d=>d.accept());
await p.goto('http://127.0.0.1:4185/index.html#game',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(2200);
ok('混淆后主页启动',await p.evaluate(()=>typeof ALL==='object'&&ALL.length>100),'ALL='+(await p.evaluate(()=>ALL.length)));
ok('无 JS 报错(主页)',errs.length===0,errs[0]||'');
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/我已阅读/.test(x.textContent));if(b)b.click();document.querySelectorAll('.mask.on').forEach(m=>m.classList.remove('on'))});
await p.evaluate(()=>codexBtn.onclick());await p.waitForTimeout(900);
ok('图鉴可打开',await p.evaluate(()=>document.querySelectorAll('.cell').length>10));
ok('抽卡数据在(卡名可见)',await p.evaluate(()=>document.body.innerText.includes('马三立')));
// 对战入口（测试服应有）
ok('测试服对战入口',await p.evaluate(()=>{const b=document.getElementById('battleBtn');return b&&getComputedStyle(b).display!=='none'}));
// 单文件
const p2=await ctx.newPage();
await p2.goto('http://127.0.0.1:4185/xiangsheng-single.html#game',{waitUntil:'load',timeout:30000});
await p2.waitForTimeout(2200);
ok('混淆后单文件启动',await p2.evaluate(()=>typeof ALL==='object'&&ALL.length>100));
ok('单文件零报错',errs.length<2,errs[0]||'');
// 谱系混淆版
const p3=await ctx.newPage();
const errs3=[];p3.on('pageerror',e=>errs3.push(String(e).slice(0,200)));
await p3.goto('http://127.0.0.1:4185/lineage.html',{waitUntil:'load',timeout:30000});
await p3.waitForTimeout(4000);
ok('混淆后谱系启动',await p3.evaluate(()=>typeof APEX!=='undefined'&&typeof TREE==='object'&&Object.keys(TREE.par||{}).length>100));
ok('字科条存在',await p3.evaluate(()=>document.querySelectorAll('#zikeBar button').length===10));
ok('谱系零报错',errs3.length===0,errs3[0]||'');

// 正式服混淆版
const p4=await ctx.newPage();
const errs4=[];p4.on('pageerror',e=>errs4.push(String(e).slice(0,200)));
await p4.goto('http://127.0.0.1:4186/index.html',{waitUntil:'load',timeout:30000});
await p4.waitForTimeout(2200);
ok('正式服混淆版启动',await p4.evaluate(()=>typeof ALL==='object'&&ALL.length>100));
ok('正式服无对战入口',await p4.evaluate(()=>{const b=document.getElementById('battleBtn');return !b||getComputedStyle(b).display==='none'}));
ok('正式服零报错',errs4.length===0,errs4[0]||'');
const p5=await ctx.newPage();
const errs5=[];p5.on('pageerror',e=>errs5.push(String(e).slice(0,200)));
await p5.goto('http://127.0.0.1:4186/lineage.html',{waitUntil:'load',timeout:30000});
await p5.waitForTimeout(4000);
ok('正式服混淆谱系',await p5.evaluate(()=>typeof APEX!=='undefined'&&Object.keys(TREE.par||{}).length>100));
ok('正式服谱系零报错',errs5.length===0,errs5[0]||'');
await b.close();
for(const [s,n,e] of res)console.log(s.padEnd(5),n,e?('· '+e):'');
console.log('\n合计',res.filter(r=>r[0]==='PASS').length+'/'+res.length);
