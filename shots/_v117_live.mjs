// v11.7 部署产物冒烟：正式/测试 × 多文件/单文件，转盘入口+8格+抽奖功能
import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium }=req('playwright-core');
let PASS=0,FAIL=0;const chk=(n,v,i)=>{console.log((v?'✓':'✗')+' '+n+(i?'  ['+i+']':''));v?PASS++:FAIL++};
const b=await chromium.launch({channel:'msedge',headless:true});
const targets=[
  {name:'正式多文件',url:'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR',beta:false},
  {name:'正式单文件',url:'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR',beta:false},
  {name:'测试多文件',url:'https://xiangsheng-battle-test.app.workbuddy.host/?sharecode=F7WX7CXHM5',beta:true},
  {name:'测试单文件',url:'https://xiangsheng-battle-test.app.workbuddy.host/?sharecode=F7WX7CXHM5',beta:true},
];
for(const t of targets){
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await ctx.addInitScript(()=>{try{localStorage.clear()}catch(e){}});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,120)));
  await p.goto(t.url,{waitUntil:'load',timeout:30000});await p.waitForTimeout(900);
  const r=await p.evaluate(()=>{
    const e=document.getElementById('dailyEntry');
    const disp=e?getComputedStyle(e).display:'none';
    const battle=document.getElementById('battleBtn');
    const battleDisp=battle?getComputedStyle(battle).display:'none';
    return {dailyDisp:disp,battleDisp,title:document.getElementById('dailyTitle')?.textContent||''};
  });
  chk(t.name+' 转盘入口可见',r.dailyDisp!=='none'&&r.dailyDisp!=='','disp='+r.dailyDisp);
  chk(t.name+' 入口文案',r.title.includes('每日')||r.title.includes('今日'),r.title);
  // 8 格
  await p.evaluate(()=>openDaily());await p.waitForTimeout(200);
  const n=await p.evaluate(()=>document.querySelectorAll('#wheelDisc .wlTxt').length);
  chk(t.name+' 转盘8格',n===8,'n='+n);
  // 抽一次
  await p.evaluate(()=>spinDaily());await p.waitForTimeout(4500);
  const done=await p.evaluate(()=>({ready:dailyReady(),result:document.getElementById('dailyResult').textContent}));
  chk(t.name+' 抽奖即可用',done.ready===false&&done.result.includes('恭喜抽中'),done.result.slice(0,30));
  chk(t.name+' 零报错',errs.length===0,errs.join('|').slice(0,100));
  await ctx.close();
}
console.log(`\nv11.7 部署冒烟：${PASS} 通过 / ${FAIL} 失败`);
await b.close();process.exit(FAIL?1:0);
