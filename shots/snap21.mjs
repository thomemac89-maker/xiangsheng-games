import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const BASE='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const browser=await chromium.launch({channel:'msedge',headless:true});
const errs=[];
// 玩家端
const p1=await browser.newPage();
p1.on('pageerror',e=>errs.push('player:'+e.message));
await p1.goto(BASE);await p1.waitForTimeout(2500);
const r1=await p1.evaluate(()=>({cloud:!!cloud,zy:ACTORS.some(a=>a[0]==='赵景煜'&&a[5]==='淤了三叹真不冤。')}));
console.log('线上云初始化+新卡:',JSON.stringify(r1));
// 提交一条测试申请
await p1.evaluate(()=>{save.seen=true;document.getElementById('mask').classList.add('hidden');document.getElementById('addBtn').onclick()});
await p1.fill('#addName','__线上测试__');
await p1.fill('#addMsg','线上端到端测试，作者审核后请驳回');
await p1.click('#addSubmit');
await p1.waitForTimeout(2200);
console.log('线上提交:',await p1.evaluate(()=>document.getElementById('toast').textContent));
// 审核台
const p2=await browser.newPage();
p2.on('pageerror',e=>errs.push('admin:'+e.message));
await p2.goto(BASE+'#admin');await p2.waitForTimeout(2200);
await p2.fill('#aKey','jiachi2026');await p2.click('#aKeyBtn');
await p2.waitForTimeout(2800);
console.log('审核台统计:',await p2.evaluate(()=>document.getElementById('aCloudStat').textContent));
const cleaned=await p2.evaluate(async()=>{
  const t=lastCloudRows.find(r=>r.target==='__线上测试__');
  if(!t)return 'no-row';
  const {data,error}=await cloud.database.rpc('xs_review',{p_id:t.id,p_secret:'jiachi2026',p_status:'rej'});
  if(error)throw error;
  return 'rej id='+t.id+' rows='+data;
});
console.log('清理测试行:',cleaned);
console.log('JS错误:',errs.length?errs.join(';'):'无');
await browser.close();
