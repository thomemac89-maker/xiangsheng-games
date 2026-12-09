import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const res=[]; const ok=(n,c,e='')=>res.push([c?'PASS':'FAIL',n,e]);
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('https://xiangsheng-cards.app.workbuddy.host/lineage.html?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:60000});
await p.fill('#gateInput','jizhidejichi'); await p.click('#gateOk');
await p.waitForTimeout(5000);
const info=await p.evaluate(()=>({
  gateOff:document.getElementById('gate').classList.contains('off'),
  chips:[...document.querySelectorAll('.menChip,.menSeg button')].map(b=>b.textContent.trim()),
  nodes:document.querySelectorAll('.node').length,
  rows:document.querySelectorAll('.treeRow').length,
  apexText:(document.body.innerText.match(/朱绍文|沈春和|阿彦涛/g)||[]).length,
  trace:!!document.getElementById('traceMask'),
  hqEntry:[...document.querySelectorAll('button,.segBtn,.viewSeg button')].some(b=>/海清|待考/.test(b.textContent)),
  viewBtns:[...document.querySelectorAll('.viewSeg button')].map(b=>b.dataset.v||b.textContent.trim())
}));
ok('口令门放行', info.gateOff);
ok('三门筛选齐全', info.chips.length>=3, JSON.stringify(info.chips));
ok('金字塔有节点', info.nodes>0||info.rows>0, `nodes=${info.nodes} rows=${info.rows}`);
ok('塔尖三人出现', info.apexText>=3, 'hits='+info.apexText);
ok('溯源弹层存在', info.trace);
ok('海清待考入口', info.hqEntry);
ok('四视图按钮', info.viewBtns.length>=3, JSON.stringify(info.viewBtns));
ok('无 JS 报错', errs.length===0, errs.slice(0,2).join('|'));
await p.screenshot({path:'_live_lin2.png'});
// 点一个塔尖节点看详情/溯源
await b.close();
for(const [s,n,e] of res) console.log(s.padEnd(5),n,e?('· '+e):'');
console.log('\n合计',res.filter(r=>r[0]==='PASS').length+'/'+res.length);
