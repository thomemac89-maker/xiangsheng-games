import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const BASE='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const browser=await chromium.launch({channel:'msedge',headless:true});
const errs=[];
// 审核台：全新页面带 #admin 加载
const page2=await browser.newPage();
page2.on('pageerror',e=>errs.push('admin:'+e.message));
await page2.goto(BASE+'#admin');
await page2.waitForTimeout(2200);
await page2.fill('#aKey','jiachi2026');
await page2.click('#aKeyBtn');
await page2.waitForTimeout(2600);
const stat1=await page2.evaluate(()=>document.getElementById('aCloudStat').textContent);
console.log('审核台统计:',stat1);
const cleaned=await page2.evaluate(async()=>{
  const t=lastCloudRows.find(r=>r.target==='__线上测试__');
  if(!t)return 'no-row';
  const {data,error}=await cloud.database.rpc('xs_review',{p_id:t.id,p_secret:'jiachi2026',p_status:'rej'});
  if(error)throw error;
  return 'rej id='+t.id+' rows='+data;
});
console.log('清理测试行:',cleaned);
// 通过按钮人工路径也验证一次：用 SQL 已验证过 review，这里复核列表刷新
const stat2=await page2.evaluate(()=>document.getElementById('aCloudStat').textContent);
console.log('刷新后统计:',stat2);
console.log('JS错误:',errs.length?errs.join(';'):'无');
await browser.close();
