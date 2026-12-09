// v11.7 每日幸运转盘回归：入口可见、8格、首次可抽、当天限一次、奖励发放、连续天数、跨天重置
import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium }=req('playwright-core');
let PASS=0,FAIL=0;const chk=(n,v,i)=>{console.log((v?'✓':'✗')+' '+n+(i?'  ['+i+']':''));v?PASS++:FAIL++};
const SRC='http://127.0.0.1:4190/index.html?sharecode=X';
const b=await chromium.launch({channel:'msedge',headless:true});

async function fresh(spoofDate){
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await ctx.addInitScript((d)=>{
    try{localStorage.clear()}catch(e){}
    if(d){const RealDate=Date;Date=class extends RealDate{constructor(...a){if(a.length===0)super(d);else super(...a)}static now(){return new RealDate(d).getTime()}}}
  },spoofDate||null);
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
  await p.goto(SRC,{waitUntil:'load',timeout:30000});await p.waitForTimeout(1000);
  return {ctx,p,errs};
}

{
  const {ctx,p,errs}=await fresh();
  // 入口可见
  const vis=await p.evaluate(()=>{const e=document.getElementById('dailyEntry');const r=e.getBoundingClientRect();return {disp:getComputedStyle(e).display,txt:document.getElementById('dailyTitle').textContent,dot:getComputedStyle(document.getElementById('dailyDot')).display}});
  chk('转盘入口可见',vis.disp!=='none'&&vis.disp!=='','disp='+vis.disp);
  chk('入口显示今日免费',vis.txt.includes('今日免费'),vis.txt);
  chk('红点提示显示',vis.dot!=='none','dot='+vis.dot);
  // 打开转盘
  await p.evaluate(()=>openDaily());
  await p.waitForTimeout(300);
  const wheel=await p.evaluate(()=>({
    on:document.getElementById('dailySheet').classList.contains('on'),
    labels:[...document.querySelectorAll('#wheelDisc .wlTxt')].map(x=>x.textContent),
    bg:document.getElementById('wheelDisc').style.background,
  }));
  chk('转盘弹层打开',wheel.on);
  chk('转盘8格',wheel.labels.length===8,'n='+wheel.labels.length);
  chk('8格有奖励文案',wheel.labels.every(x=>x&&x.length>0),wheel.labels.join('/'));
  chk('扇区conic渐变',wheel.bg.includes('conic-gradient'));
  // 首次可抽 + 锁定
  const before=await p.evaluate(()=>({man:save.man,packs:JSON.stringify(save.packs),got:Object.keys(save.got).length}));
  await p.evaluate(()=>spinDaily());
  await p.waitForTimeout(300);
  const locked=await p.evaluate(()=>({spinning:dailySpinning,hubDisabled:document.getElementById('wheelHub').disabled}));
  chk('抽取中已锁定',locked.spinning&&locked.hubDisabled,'spinning='+locked.spinning);
  await p.waitForTimeout(4600);
  const after=await p.evaluate(()=>({
    man:save.man,packs:JSON.stringify(save.packs),got:Object.keys(save.got).length,
    last:save.daily.last,streak:save.daily.streak,ready:dailyReady(),
    result:document.getElementById('dailyResult').textContent,
    entryDone:document.getElementById('dailyEntry').classList.contains('done'),
    spinning:dailySpinning,
  }));
  const changed=(after.man!==before.man)||(after.packs!==before.packs)||(after.got!==before.got);
  chk('奖励已发放',changed,'man '+before.man+'→'+after.man+' got '+before.got+'→'+after.got);
  chk('今日标记已记录',!!after.last,'last='+after.last);
  chk('连续天数=1',after.streak===1,'streak='+after.streak);
  chk('当天不能再抽',after.ready===false,'ready='+after.ready);
  chk('转盘中解锁',after.spinning===false);
  chk('结果显示奖项',after.result.includes('恭喜抽中'),after.result.slice(0,60));
  chk('入口变已完成态',after.entryDone===true);
  // 再次点击 spinDaily 不生效
  const man2=after.man;
  await p.evaluate(()=>spinDaily());
  await p.waitForTimeout(300);
  const man3=await p.evaluate(()=>save.man);
  chk('重复点击不重复发奖',man2===man3,'man '+man2+'→'+man3);
  chk('零报错',errs.length===0,errs.join('|').slice(0,120));
  await ctx.close();
}

// 跨天：昨天抽过 + 今天再抽 → 连续+1
{
  const y=new Date(Date.now()-864e5);const ykey=y.getFullYear()+'-'+String(y.getMonth()+1).padStart(2,'0')+'-'+String(y.getDate()).padStart(2,'0');
  const {ctx,p,errs}=await fresh();
  await p.evaluate((yk)=>{save.daily={last:yk,streak:3};persist();renderDailyEntry()},ykey);
  const ready=await p.evaluate(()=>dailyReady());
  chk('跨天后可再抽',ready===true,'ready='+ready);
  await p.evaluate(()=>openDaily());
  await p.evaluate(()=>spinDaily());
  await p.waitForTimeout(4600);
  const st=await p.evaluate(()=>({streak:save.daily.streak,ready:dailyReady()}));
  chk('连续天数递增=4',st.streak===4,'streak='+st.streak);
  chk('零报错(跨天)',errs.length===0,errs.join('|').slice(0,120));
  await ctx.close();
}

console.log(`\nv11.7 转盘回归：${PASS} 通过 / ${FAIL} 失败`);
await b.close();process.exit(FAIL?1:0);
