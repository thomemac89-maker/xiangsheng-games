import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const res=[];const ok=(n,c,e='')=>res.push([c?'PASS':'FAIL',n,e]);
const SAVE={lv:50,exp:0,got:{'actor:马三立':6,'actor:侯宝林':3,'actor:冯巩':2},man:9000,packs:{classic:5},draws:30};
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.addInitScript(s=>{if(!localStorage.getItem('__seeded')){localStorage.setItem('__seeded','1');localStorage.setItem('xs_cards_v4',s);localStorage.setItem('ann_v940','1');localStorage.setItem('lin_pass','1')}},JSON.stringify(SAVE));
const OFFI='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,150)));p.on('dialog',d=>d.accept());
await p.goto(OFFI,{waitUntil:'load',timeout:60000});await p.waitForTimeout(2500);
ok('正式服线上启动',await p.evaluate(()=>typeof ALL==='object'&&ALL.length>100));
ok('正式服无对战入口',await p.evaluate(()=>{const b=document.getElementById('battleBtn');return !b||getComputedStyle(b).display==='none'}));
// 冯巩卡面：详情页大图 object-position 生效 + 顶部脸露出（烤过的图）
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/我已阅读/.test(x.textContent));if(b)b.click();document.querySelectorAll('.mask.on').forEach(m=>m.classList.remove('on'))});
// 冯巩图已烤成 500x756（原 500x1374）：在线上 IMG 里验证比例
const fg=await p.evaluate(async()=>{
  const d=IMG['Feng Gong in December 2019.jpg'];
  if(!d)return{no:1};
  const im=new Image();im.src=d;
  await new Promise(r=>{im.onload=r;im.onerror=r});
  return {w:im.naturalWidth,h:im.naturalHeight};
});
ok('冯巩图已换烤切版(500x756)',fg.w===500&&fg.h===756,JSON.stringify(fg));
// 图鉴冯巩格子 object-position 生效
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,[class*=nav]')].find(x=>/图鉴/.test(x.textContent));c&&c.click()});
await p.waitForTimeout(900);
const op=await p.evaluate(()=>{const cell=[...document.querySelectorAll('.cell')].find(c=>{const n=c.querySelector('.nm');return n&&n.textContent.trim()==='冯巩'});
  const im=cell&&cell.querySelector('img');return im?getComputedStyle(im).objectPosition:''});
ok('图鉴裁切点18%',/18%/.test(op),op);
// 审查站分节
const p2=await ctx.newPage();
await p2.goto('http://127.0.0.1:4186/index.html#admin',{waitUntil:'load',timeout:30000});
await p2.waitForTimeout(1500);
const adm=await p2.evaluate(()=>{if(typeof aCloudRender!=='function')return{no:1};
  const rows=[
   {id:1,kind:'corr',status:'pending',target:'x',payload:{ty:'lin',n:'甲'}},
   {id:2,kind:'corr',status:'pending',target:'y',payload:{ty:'data',n:'乙',msg:'介绍改'}},
   {id:3,kind:'corr',status:'pending',target:'z',payload:{ty:'rare',n:'丙'}},
   {id:4,kind:'corr',status:'pending',target:'w',payload:{ty:'actor',n:'丁',rare:'R'}},
  ];
  lastCloudRows=rows;aCloudRender(rows);
  const heads=[...document.querySelectorAll('.asecHead')].map(h=>({t:h.textContent.replace(/\d+/,''),open:h.classList.contains('open')}));
  const bodies=[...document.querySelectorAll('.asecBody')].map(b=>({on:b.classList.contains('on'),n:b.children.length}));
  return {heads,bodies};
});
ok('审查站分节渲染',adm.heads&&adm.heads.length>=3,JSON.stringify(adm.heads));
const linOpen=adm.heads.find(h=>/师承/.test(h.t));
const dataOpen=adm.heads.find(h=>/资料/.test(h.t));
const rareOpen=adm.heads.find(h=>/评级/.test(h.t));
ok('师承默认展开',linOpen&&linOpen.open);
ok('资料默认展开',dataOpen&&dataOpen.open);
ok('评级默认折叠',rareOpen&&!rareOpen.open);
// 谱系线上：字科条 + 行距
const p3=await ctx.newPage();
await p3.goto('https://xiangsheng-cards.app.workbuddy.host/lineage.html?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:60000});
await p3.waitForTimeout(4000);
ok('线上谱系字科条',await p3.evaluate(()=>document.querySelectorAll('#zikeBar button').length===10));
ok('线上谱系行距310',await p3.evaluate(()=>{const ys=[...new Set([...document.querySelectorAll('.node')].map(n=>Math.round(parseFloat(n.style.top))))].sort((a,b)=>a-b);return ys.length<2||ys[1]-ys[0]===310}));
ok('全站零报错',errs.length===0,errs[0]||'');
await b.close();
for(const [s,n,e] of res)console.log(s.padEnd(5),n,e?('· '+e):'');
console.log('\n合计',res.filter(r=>r[0]==='PASS').length+'/'+res.length);
