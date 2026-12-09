import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const OFFI='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const TEST='https://xiangsheng-battle-test.app.workbuddy.host/?sharecode=F7WX7CXHM5';
const res=[]; const ok=(n,c,extra='')=>res.push([c?'PASS':'FAIL',n,extra]);

const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto(OFFI,{waitUntil:'load',timeout:60000}); await p.waitForTimeout(3500);
ok('正式服首页加载', (await p.locator('#battleBtn').count())===1 && await p.evaluate(()=>getComputedStyle(document.getElementById('battleBtn')).display==='none'), 'battleBtn 隐藏');
ok('正式服无 JS 报错', errs.length===0, errs.slice(0,2).join('|'));
// 打赏入口
ok('打赏顶栏按钮', await p.evaluate(()=>{const b=document.getElementById('rwTopBtn');return !!b && getComputedStyle(b).display!=='none'}));
// 打开图鉴 -> 随便点一张卡进详情，看特效按钮
await p.evaluate(()=>{const m=document.getElementById('annMask'); if(m) m.remove();});
const codexBtn=p.locator('[data-nav="codex"], #codexBtn, .navBtn:has-text("图鉴")').first();
if(await codexBtn.count()){ await codexBtn.click({force:true}); await p.waitForTimeout(1500); }
await p.screenshot({path:'_live_codex.png'});
// 谱系页
await p.goto('https://xiangsheng-cards.app.workbuddy.host/lineage.html?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:60000});
await p.waitForTimeout(3000);
const lin=await p.evaluate(()=>({
  apex:document.querySelectorAll('.apexCard,.apex').length,
  trace:!!document.getElementById('traceMask'),
  hq:!!document.getElementById('hqBtn')||document.body.innerText.includes('海清'),
  chips:document.querySelectorAll('.menChip,.menSeg button').length,
  nodes:document.querySelectorAll('.node').length,
  txt:document.querySelectorAll('.treeRow').length
}));
ok('谱系三门筛选', lin.chips>=3, JSON.stringify(lin));
ok('谱系有内容渲染', lin.nodes>0 || lin.txt>0, `nodes=${lin.nodes} rows=${lin.txt}`);
ok('谱系无 JS 报错', errs.filter(e=>!/ResizeObserver/.test(e)).length===0, errs.slice(0,2).join('|'));
await p.screenshot({path:'_live_lin.png', fullPage:false});
// 测试服：对战入口可见
await p.goto(TEST,{waitUntil:'load',timeout:60000}); await p.waitForTimeout(3000);
ok('测试服对战入口可见', await p.evaluate(()=>{const b=document.getElementById('battleBtn');return !!b && getComputedStyle(b).display!=='none'}));
await b.close();
for(const [s,n,e] of res) console.log(s.padEnd(5), n, e?('· '+e):'');
console.log('\n合计', res.filter(r=>r[0]==='PASS').length+'/'+res.length);
