import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const page=await b.newPage({viewport:{width:1280,height:860},deviceScaleFactor:2});
const errs=[];page.on('pageerror',e=>errs.push(String(e)));
await page.goto('http://localhost:8791/lineage.html');
await page.evaluate(()=>localStorage.setItem('lin_pass','1'));
await page.reload();
await page.waitForTimeout(3200);

// 基础状态
const base=await page.evaluate(()=>({
  edges:EDGES.length,
  nodes:document.querySelectorAll('.node').length,
  paths:document.querySelectorAll('.edge-line').length,
  anchors:document.querySelectorAll('.anchor').length,
  cloud:!!cloud,
  ayi:EDGES.find(e=>e.child_key==='actor:阿彦涛')?.rel,
  shen:EDGES.find(e=>e.child_key==='actor:沈春和')?.rel,
  posZhu:POS['actor:朱绍文'],
  scale:+scale.toFixed(3)
}));
console.log('BASE',JSON.stringify(base));
await page.screenshot({path:'lin_v2_initial.png'});

// 拖节点：朱绍文右移 120、下移 60，连线路径必须跟着变
const before=await page.evaluate(()=>{
  const e=EDGES.find(x=>x.child_key==='actor:阿彦涛');
  return {d:pathEls[e.id].line.getAttribute('d'),x:POS['actor:朱绍文'].x,y:POS['actor:朱绍文'].y};
});
const box=await page.evaluate(()=>{
  const el=nodeEl('actor:朱绍文');const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};
});
await page.mouse.move(box.x,box.y);
await page.mouse.down();
await page.mouse.move(box.x+120,box.y+60,{steps:12});
await page.mouse.up();
await page.waitForTimeout(300);
const after=await page.evaluate(()=>{
  const e=EDGES.find(x=>x.child_key==='actor:阿彦涛');
  return {d:pathEls[e.id].line.getAttribute('d'),x:POS['actor:朱绍文'].x,y:POS['actor:朱绍文'].y,
    saved:JSON.parse(localStorage.getItem('lin_pos_v2')||'{}')['actor:朱绍文']};
});
console.log('DRAG',JSON.stringify({moved:Math.round(after.x-before.x),dy:Math.round(after.y-before.y),pathChanged:before.d!==after.d,saved:!!after.saved}));
await page.screenshot({path:'lin_v2_drag.png'});

// 长按卡片 → 径向菜单
const box2=await page.evaluate(()=>{const r=nodeEl('actor:阿彦涛').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}});
await page.mouse.move(box2.x,box2.y);await page.mouse.down();
await page.waitForTimeout(750);
const radial=await page.evaluate(()=>({open:document.querySelectorAll('#radial .rb').length,text:[...document.querySelectorAll('#radial .rb')].map(b=>b.textContent.replace(/\s+/g,''))}));
console.log('RADIAL',JSON.stringify(radial));
await page.screenshot({path:'lin_v2_radial.png'});
await page.mouse.up();await page.waitForTimeout(200);

// 拉线：从沈春和右锚点拖到范有缘 → 关系选择弹层
const link=await page.evaluate(()=>{
  const a=nodeEl('actor:沈春和').querySelector('.anchor.r').getBoundingClientRect();
  const b=nodeEl('actor:范有缘').getBoundingClientRect();
  return {ax:a.x+a.width/2,ay:a.y+a.height/2,bx:b.x+b.width/2,by:b.y+b.height/2};
});
await page.mouse.move(link.ax,link.ay);await page.mouse.down();
await page.mouse.move(link.bx,link.by,{steps:16});await page.mouse.up();
await page.waitForTimeout(300);
const picker=await page.evaluate(()=>({open:document.getElementById('linkMask').classList.contains('on'),opts:document.querySelectorAll('#relPick .relOpt').length,sub:document.getElementById('linkSub').textContent.replace(/\s+/g,' ')}));
console.log('LINKPICK',JSON.stringify(picker));
await page.screenshot({path:'lin_v2_linkpicker.png'});
await page.evaluate(()=>document.getElementById('linkMask').classList.remove('on'));

// 点线 → 编辑弹层
await page.evaluate(()=>{const e=EDGES.find(x=>x.child_key==='actor:沈春和');openEdge(e.id)});
await page.waitForTimeout(250);
const edge=await page.evaluate(()=>({open:document.getElementById('edgeMask').classList.contains('on'),opts:document.querySelectorAll('#edgeRelPick .relOpt').length,del:!!document.getElementById('edgeDel')}));
console.log('EDGE',JSON.stringify(edge));
await page.screenshot({path:'lin_v2_edge.png'});
await page.evaluate(()=>document.getElementById('edgeMask').classList.remove('on'));

// 手机端
const m=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
m.on('pageerror',e=>errs.push('M:'+String(e)));
await m.goto('http://localhost:8791/lineage.html');
await m.evaluate(()=>localStorage.setItem('lin_pass','1'));
await m.reload();
await m.waitForTimeout(3000);
const mob=await m.evaluate(()=>({nodes:document.querySelectorAll('.node').length,sideCollapsed:document.getElementById('side').classList.contains('collapsed'),scale:+scale.toFixed(2),anchorsVisible:getComputedStyle(document.querySelector('.anchor')).opacity}));
console.log('MOBILE',JSON.stringify(mob));
await m.screenshot({path:'lin_v2_mobile.png'});

console.log('ERRS',errs.length,errs.slice(0,6));
await b.close();
