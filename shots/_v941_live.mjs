import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const res=[];const ok=(n,c,e='')=>res.push([c?'PASS':'FAIL',n,e]);
const SAVE={lv:50,exp:0,got:{'actor:马三立':6,'actor:侯宝林':3},man:9000,packs:{classic:5},draws:30,blacklist:['actor:马三立'],blkRm:{}};
const FX={'actor:马三立':{owned:['sepia'],fx:'sepia',tex:''}};
const OFFI='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.addInitScript(([s,fx])=>{if(!localStorage.getItem('__seeded')){localStorage.setItem('__seeded','1');localStorage.setItem('xs_cards_v4',s);localStorage.setItem('xs_card_fx',fx);}
 localStorage.setItem('ann_v940','1');localStorage.setItem('lin_pass','1')},[JSON.stringify(SAVE),JSON.stringify(FX)]);
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,120)));p.on('dialog',d=>d.accept());
await p.goto(OFFI,{waitUntil:'load',timeout:60000});await p.waitForTimeout(1800);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/我已阅读/.test(x.textContent));if(b)b.click();document.querySelectorAll('.mask.on').forEach(m=>m.classList.remove('on'))});
// 解除拉黑并刷新
const r1=await p.evaluate(()=>{const c=ALL.find(x=>x.key==='actor:马三立');toggleBlack(c);persistNow();return (save.blacklist||[]).length});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1500);
const r2=await p.evaluate(()=>(save.blacklist||[]).length);
ok('线上解除拉黑后刷新仍解除', r1===0&&r2===0, `前后=${r1}/${r2}`);
// 特效上图鉴
await p.evaluate(()=>codexBtn.onclick());await p.waitForTimeout(900);
const fx=await p.evaluate(()=>{const cell=[...document.querySelectorAll('.cell')].find(c=>{const n=c.querySelector('.nm');return n&&n.textContent.trim()==='马三立'});
 const im=cell&&cell.querySelector('img');return {cls:cell?cell.className:'',f:im?getComputedStyle(im).filter:''}});
ok('线上图鉴卡面带特效滤镜', /fx-sepia/.test(fx.cls)&&/sepia/.test(fx.f), fx.cls+' | '+fx.f);
ok('主页零报错', errs.length===0, errs[0]||'');
// 谱系不可考分组
const p2=await ctx.newPage();await p2.goto('https://xiangsheng-cards.app.workbuddy.host/lineage.html?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:60000});
await p2.evaluate(()=>localStorage.setItem('lin_view_v2','hq'));
await p2.reload({waitUntil:'load'});await p2.waitForTimeout(4000);
const lk=await p2.evaluate(()=>{const t=document.querySelector('#textView');return {on:!!t&&t.classList.contains('on'),txt:(t?t.innerText:'').slice(0,80),opt:[...document.querySelectorAll('#addRel option')].map(o=>o.value)}});
ok('线上待考页加载', lk.on, lk.txt.replace(/\n/g,' ').slice(0,40));
ok('线上关系类型含不可考', lk.opt.includes('bukao'), lk.opt.join(','));
await p2.screenshot({path:'_live_hq.png'});
await b.close();
for(const [s,n,e] of res)console.log(s.padEnd(5),n,e?('· '+e):'');
console.log('\n合计',res.filter(r=>r[0]==='PASS').length+'/'+res.length);
