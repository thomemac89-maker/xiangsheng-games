import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const URL='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:390,height:844}});const errs=[];
p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
await p.goto(URL,{waitUntil:'load',timeout:90000});await p.waitForTimeout(7000);
// 设一个本机假存档码以便打开排行榜（不写云端），然后真实拉取线上排行
await p.evaluate(()=>{save.cloud={on:true,code:'__viewer_test__'};showLeaderboard()});
await p.waitForTimeout(3500);
const r=await p.evaluate(()=>{
  const c=document.getElementById('leaderboardContent');
  const txt=c?c.innerText:'';
  // 统计出现了几处打码
  const masked=(txt.match(/••••/g)||[]).length;
  // 是否存在明显的长字母数字串（疑似未打码存档码，长度>=6的连续字母数字）
  const rawCodes=(txt.match(/[A-Za-z0-9]{6,}/g)||[]);
  return {sample:txt.slice(0,400),maskedCount:masked,rawCodes:rawCodes.slice(0,5),totalLine:(txt.match(/共\s*\d+\s*人上榜/)||[])[0]||''};
});
console.log('FINAL_LB',JSON.stringify(r,null,1));
console.log(errs.length?('ERRS '+JSON.stringify(errs)):'NO_ERR');
await b.close();
