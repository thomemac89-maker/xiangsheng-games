import { webkit } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='https://xiangsheng-cards.app.workbuddy.host/index.html?sharecode=DGZL52ZCWR';
const browser=await webkit.launch({headless:true,executablePath:'C:/Users/12464/AppData/Local/ms-playwright/webkit-2388/Playwright.exe'});
const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'});
const page=await ctx.newPage();
const errs=[];
page.on('pageerror',e=>errs.push('PAGEERROR: '+e.message));
page.on('requestfailed',r=>errs.push('REQFAIL: '+r.url().slice(0,80)+' '+(r.failure()&&r.failure().errorText)));
await page.goto(URL,{waitUntil:'load',timeout:30000});await page.waitForTimeout(2500);
console.log('loaded. errors:',errs.length?errs:'none');
const ver=await page.evaluate(()=>({
  hasFlush:typeof flushCloudBackup==='function',
  hasBl:typeof toggleBlack==='function',
  sheetOy:getComputedStyle(document.querySelector('#ruleSheet .sheetBody')).overflowY,
  cloudUI:!!document.getElementById('cloudCodeInput'),
  zsw:document.title
}));
console.log('--- features:',JSON.stringify(ver));
// 开服面板滚动到云存档并点击（真实 RPC 写入测试码）
await page.evaluate(()=>{document.getElementById('mask')&&document.getElementById('mask').classList.add('hidden');document.getElementById('ruleBtn').click()});
await page.waitForTimeout(500);
const cloudRes=await page.evaluate(async()=>{
  const inp=document.getElementById('cloudCodeInput');
  inp.scrollIntoView({block:'center'});
  inp.value='iosjiachi1';
  document.getElementById('cloudSaveBtn').click();
  await new Promise(r=>setTimeout(r,3500));
  return {stat:document.getElementById('cloudSaveStat').textContent.slice(0,50),toast:document.getElementById('toast')?document.getElementById('toast').textContent:''};
});
console.log('--- cloud save (real rpc):',JSON.stringify(cloudRes));
// 读回验证
const readBack=await page.evaluate(async()=>{
  const {data,error}=await cloud.database.rpc('xs_save_get',{p_code:'iosjiachi1'});
  return {ok:!!data,error:error&&error.message||null,draws:data&&data.draws};
});
console.log('--- read back:',JSON.stringify(readBack));
// 公开查重 rpc（纯读）
const chk=await page.evaluate(async()=>{
  const {data,error}=await cloud.database.rpc('xs_add_check',{p_name:'张三'});
  return {ok:!error,error:error&&error.message||null,data};
});
console.log('--- xs_add_check:',JSON.stringify(chk).slice(0,120));
console.log('--- errors total:',errs.length?errs:'none');
await browser.close();
