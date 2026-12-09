import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};
for(const [label,url] of [
  ['正式多文件','https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR'],
  ['正式单文件','https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR'],
  ['测试多文件','https://xiangsheng-battle-test.app.workbuddy.host/?sharecode=F7WX7CXHM5'],
  ['测试单文件','https://xiangsheng-battle-test.app.workbuddy.host/?sharecode=F7WX7CXHM5'],
]){
  console.log('\n=== '+label+' ===');
  const b=await chromium.launch({channel:'msedge',headless:true});
  const p=await b.newPage();
  const errs=[];
  p.on('pageerror',e=>errs.push((e&&e.message||String(e))));
  p.on('dialog',async d=>{try{await d.accept()}catch(_){}});
  await p.goto(url,{waitUntil:'load',timeout:30000});
  await p.waitForTimeout(2500);
  ok('抽奖零残留',await p.evaluate(()=>!document.getElementById('dailyEntry')&&!document.getElementById('dailySheet')&&!document.getElementById('wheelDisc')));
  ok('提醒容器存在',await p.evaluate(()=>!!document.getElementById('reviewNotice')));
  ok('提醒函数可用',await p.evaluate(()=>typeof checkMyReview==='function'));
  ok('RPC可调通',await p.evaluate(async()=>{try{const {error}=await cloud.database.rpc('xs_my_review',{p_dev:'__none__'});return !error}catch(e){return false}}));
  ok('首页正常渲染',await p.evaluate(()=>ALL.length>0&&document.getElementById('packRail')));
  ok('零页面错误',errs.length===0,errs.join(';').slice(0,200));
  await b.close();
}
console.log('\n===== 结果: '+pass+' PASS / '+fail+' FAIL =====');
process.exit(fail?1:0);
