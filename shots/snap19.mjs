import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html#admin';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage();
const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.goto(URL);await page.waitForTimeout(600);
await page.fill('#aKey','jiachi2026');
await page.click('#aKeyBtn');
await page.waitForTimeout(2200);
if(await page.evaluate(()=>document.getElementById('aCloudStat').textContent.includes('加载中'))){console.log('手动调用:',await page.evaluate(()=>aCloudLoad().then(()=>document.getElementById('aCloudStat').textContent)))}
const stat=await page.evaluate(()=>document.getElementById('aCloudStat').textContent);
const first=await page.evaluate(()=>{
  const el=document.querySelector('#aCloudList .aitem');
  if(!el)return null;
  const nm=el.querySelector('.anm')?.textContent;
  const btn=[...el.querySelectorAll('[data-a]')].map(b=>b.dataset.a);
  return {nm,btn};
});
console.log('云端统计:',stat);
console.log('第一条:',JSON.stringify(first));
// 驳回测试数据（保护线上）：找到 __测试人物__ 的驳回按钮
const rej=await page.evaluate(async()=>{
  const rows=lastCloudRows;
  const t=rows.find(r=>r.target==='__测试人物__');
  if(!t)return 'no-test-row';
  const {data,error}=await cloud.database.rpc('xs_review',{p_id:t.id,p_secret:'jiachi2026',p_status:'rej'});
  if(error)throw error;
  return 'rej-ok id='+t.id+' affected='+data;
});
console.log('驳回测试行:',rej);
console.log('JS错误:',errs.length?errs.join(';'):'无');
await browser.close();
