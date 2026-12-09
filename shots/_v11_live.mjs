// v11 线上验收：SSR+ 光栅/相框/竖谱/公告无作者信息/零报错
import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium }=req('playwright-core');
let PASS=0,FAIL=0;const chk=(n,v,i)=>{console.log((v?'✓':'✗')+' '+n+(i?'  ['+i+']':''));v?PASS++:FAIL++};
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
const BASE='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
await p.goto(BASE,{waitUntil:'load',timeout:60000});await p.waitForTimeout(4000);
// 关掉公告与免责
await p.evaluate(()=>{localStorage.setItem('ann_v1100','1');const a=document.getElementById('annMask');if(a)a.style.display='none';const ok=document.getElementById('okBtn');if(ok)ok.click();const mk=document.getElementById('mask');if(mk)mk.classList.add('hidden')});
await p.waitForTimeout(400);
const layer=await p.evaluate(()=>({css:!!document.getElementById('holo3d-css'),js:!!document.getElementById('holo3d-js'),all:ALL.length,cloud:!!cloud}));
chk('线上 holo3d 外挂层注入',layer.css&&layer.js);
chk('线上云端已连 + 卡池加载',layer.cloud&&layer.all>1000,'ALL='+layer.all);
// 公告文案无作者相关词
const ann=await p.evaluate(()=>document.querySelector('#annMask').innerText);
const banned=/鸡翅|作者|明宇|反馈|测试/.test(ann);
chk('公告无作者/测试相关词',!banned,ann.slice(0,60));
// SSR 卡 3D 光栅
const st=await p.evaluate(()=>{const c=ALL.find(x=>x.rare==='SSR'&&cardText(x).img);window.__c=c;DETAIL_CTX=[c];DETAIL_IDX=0;renderDetail();document.getElementById('detailSheet').classList.add('on');return {rare:c.rare,name:c.name}});
await p.waitForTimeout(2200);
const holo=await p.evaluate(()=>{const a=document.querySelector('#detailBody .card-face .card-art');return {has:a&&a.classList.contains('has-holo'),cv:!!(a&&a.querySelector('canvas.p-holo')),frame:a&&a.getAttribute('data-frame')}});
chk('线上 SSR 卡 3D 光栅生效',holo.has&&holo.cv,JSON.stringify(holo));
// 相框面板
const panel=await p.evaluate(()=>{fxTab='frame';openFxPanel(window.__c);const f=[...document.querySelectorAll('#fxBody [data-framebuy]')].length;document.getElementById('fxSheet').classList.remove('on');return f});
chk('线上相框面板 4 款',panel===4,'frames='+panel);
// SSR- 不做增强
const low=await p.evaluate(async()=>{const c=ALL.find(x=>x.rare==='R'&&cardText(x).img);DETAIL_CTX=[c];DETAIL_IDX=0;renderDetail();await new Promise(r=>setTimeout(r,700));const a=document.querySelector('#detailBody .card-face .card-art');return !!(a&&a.classList.contains('has-holo'))});
chk('线上 SSR- 卡无增强',!low);
// 竖谱（单独页，新开 page 用同 context）
const p2=await ctx.newPage();const errs2=[];p2.on('pageerror',e=>errs2.push(String(e).slice(0,160)));
await p2.goto('https://xiangsheng-cards.app.workbuddy.host/lineage.html?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:60000});await p2.waitForTimeout(3500);
await p2.evaluate(()=>{localStorage.setItem('lin_pass','1');const g=document.getElementById('gate');if(g)g.classList.add('off')});
await p2.reload({waitUntil:'load',timeout:60000});await p2.waitForTimeout(3500);
const tree=await p2.evaluate(()=>({view:VIEW_MODE,nodes:document.querySelectorAll('.node').length,paths:[...document.querySelectorAll('.edge-line')].slice(0,2).map(x=>x.getAttribute('d')),tb:document.getElementById('tipbar')&&document.getElementById('tipbar').innerText.slice(0,20)}));
chk('线上手机默认竖谱',tree.view==='tree','view='+tree.view);
chk('线上竖谱节点+横折线',tree.nodes>0&&tree.paths.length>0&&tree.paths.every(d=>/L/.test(d||'')),'nodes='+tree.nodes+' d='+tree.paths[0]);
chk('谱系页零报错',errs2.length===0,errs2.join('|').slice(0,120));
chk('主页全程零报错',errs.length===0,errs.slice(0,2).join('|'));
console.log(`\n线上 v11 验收：${PASS} 通过 / ${FAIL} 失败`);
await b.close();process.exit(FAIL?1:0);
