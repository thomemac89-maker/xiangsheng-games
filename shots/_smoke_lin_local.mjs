import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const res=[]; const ok=(n,c,e='')=>res.push([c?'PASS':'FAIL',n,e]);
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:4173/lineage.html',{waitUntil:'load'});
await p.fill('#gateInput','jizhidejichi'); await p.click('#gateOk');
await p.waitForTimeout(4500);
const s1=await p.evaluate(()=>({
  tvOn:document.getElementById('textView').classList.contains('on'),
  vpShown:getComputedStyle(document.getElementById('viewport')).display!=='none',
  rows:document.querySelectorAll('.treeRow').length,
  onBtn:(document.querySelector('#viewSeg button.on')||{}).dataset?.v,
  firstRows:[...document.querySelectorAll('.treeRow')].slice(0,3).map(r=>r.innerText.replace(/\s+/g,' ').trim())
}));
ok('首屏进入文字视图', s1.tvOn && !s1.vpShown && s1.onBtn==='text', JSON.stringify({tvOn:s1.tvOn,vp:s1.vpShown,on:s1.onBtn}));
ok('首屏有家谱行', s1.rows>50, 'rows='+s1.rows);
console.log('  前3行:', s1.firstRows);
await p.screenshot({path:'_fix_text.png'});
// 切到总谱，看金字塔
await p.click('#viewSeg button[data-v="canvas"]'); await p.waitForTimeout(1800);
const s2=await p.evaluate(()=>({
  nodes:document.querySelectorAll('.node').length,
  paths:document.querySelectorAll('#svg path,.edge').length,
  tvOn:document.getElementById('textView').classList.contains('on'),
  vp:getComputedStyle(document.getElementById('viewport')).display
}));
ok('总谱有节点', s2.nodes>50, JSON.stringify(s2));
ok('切总谱后文字层隐藏', !s2.tvOn && s2.vp!=='none');
await p.screenshot({path:'_fix_canvas.png'});
ok('无 JS 报错', errs.length===0, errs.slice(0,2).join('|'));
await b.close();
for(const [s,n,e] of res) console.log(s.padEnd(5),n,e?('· '+e):'');
console.log('\n合计',res.filter(r=>r[0]==='PASS').length+'/'+res.length);
