import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};
for(const [label,base] of [['多文件','http://127.0.0.1:4190/index.html?sharecode=DGZL52ZCWR'],['单文件','http://127.0.0.1:4190/xiangsheng-single.html?sharecode=DGZL52ZCWR']]){
  console.log('\n=== '+label+' ===');
  const b=await chromium.launch({channel:'msedge',headless:true});
  const ctx=await b.newContext();
  const p=await ctx.newPage();
  const errs=[];
  p.on('pageerror',e=>errs.push((e&&e.message||String(e))));
  p.on('dialog',async d=>{try{await d.accept()}catch(_){}});
  await p.goto(base,{waitUntil:'load',timeout:30000});
  await p.waitForTimeout(2200);
  const src=await p.evaluate(()=>document.documentElement.outerHTML);
  // 1. 抽奖零残留
  ok('抽奖入口已移除',!src.includes('dailyEntry')&&!src.includes('每日幸运轮'));
  ok('转盘弹层已移除',!src.includes('dailySheet')&&!src.includes('wheelDisc'));
  ok('转盘CSS已移除',!src.includes('.dailyEntry')&&!src.includes('wheelBox'));
  // 2. 提醒组件存在
  ok('提醒容器存在',await p.evaluate(()=>!!document.getElementById('reviewNotice')));
  ok('提醒函数已定义',await p.evaluate(()=>typeof checkMyReview==='function'&&typeof renderReviewNotice==='function'));
  // 3. 申卡提交带 dev
  const addDev=await p.evaluate(async()=>{
    let captured=null;
    const orig=cloud.database.from.bind(cloud.database);
    cloud.database.from=(t)=>{const q=orig(t);const ins=q.insert.bind(q);q.insert=(row)=>{if(t==='xs_feedback'&&row&&row.payload)captured=row.payload;return ins(row)};return q};
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    openAddSheet();
    document.getElementById('addName').value='__RN探针_'+Date.now().toString().slice(-6);
    document.getElementById('addMsg').value='提醒链路测试，稍后删除';
    document.getElementById('addSubmit').click();
    await sleep(3000);
    return {dev:captured?captured.dev:null,name:captured?captured.n:null};
  });
  ok('申卡payload带dev',!!addDev.dev,JSON.stringify(addDev));
  // 4. 勘误提交带 dev
  const fixDev=await p.evaluate(async()=>{
    let captured=null;
    const orig=cloud.database.from.bind(cloud.database);
    cloud.database.from=(t)=>{const q=orig(t);const ins=q.insert.bind(q);q.insert=(row)=>{if(t==='xs_feedback'&&row&&row.payload)captured=row.payload;return ins(row)};return q};
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    const c=ALL.find(x=>x.type==='actor'&&typeof x.name==='string');
    openFix(c,'data');
    document.getElementById('fixMsg').value='提醒链路勘误测试，稍后删除';
    document.getElementById('fixSubmit').click();
    await sleep(3000);
    return {dev:captured?captured.dev:null};
  });
  ok('勘误payload带dev',!!fixDev.dev,JSON.stringify(fixDev));
  ok('申卡勘误dev一致',addDev.dev&&addDev.dev===fixDev.dev);
  // 5. 提醒链路：云端插一条该 dev 的已审记录 → 刷新页面 → 应弹提醒
  const dev=addDev.dev;
  const ins=await p.evaluate(async(dev)=>{
    const {data,error}=await cloud.database.from('xs_feedback').insert({kind:'add',target:'__RN提醒测试_'+Date.now().toString().slice(-6),status:'pass',payload:{v:1,ty:'actor',n:'__RN提醒测试卡',dev,msg:'测试留言，稍后删除'}});
    return error?null:true;
  },dev);
  ok('测试提醒记录已入库',!!ins);
  // 重新加载页面
  const p2=await ctx.newPage();
  const errs2=[];
  p2.on('pageerror',e=>errs2.push((e&&e.message||String(e))));
  await p2.goto(base,{waitUntil:'load',timeout:30000});
  await p2.waitForTimeout(3200);
  const notice=await p2.evaluate(()=>{const el=document.getElementById('reviewNotice');return {on:el&&el.classList.contains('on'),text:el?el.textContent.slice(0,150):''}});
  ok('进游戏弹出审核结果提醒',notice.on,JSON.stringify(notice));
  ok('提醒文案含申卡通过',/申卡通过/.test(notice.text),notice.text);
  /* v12.0 起：payload.msg 是提交者原话，显示「你的诉求」；作者留言走 rvmsg 字段 */
  ok('提醒带提交者诉求',/你的诉求/.test(notice.text),notice.text);
  ok('提醒页零报错',errs2.length===0,errs2.join(';').slice(0,200));
  // 已读去重：再刷新不应再弹
  const p3=await ctx.newPage();
  await p3.goto(base,{waitUntil:'load',timeout:30000});
  await p3.waitForTimeout(3200);
  const again=await p3.evaluate(()=>{const el=document.getElementById('reviewNotice');return el?el.classList.contains('on'):false});
  ok('已读后不再重复弹',!again);
  // 6. 其他设备不弹
  const b2=await chromium.launch({channel:'msedge',headless:true});
  const p4=await b2.newPage();
  await p4.goto(base,{waitUntil:'load',timeout:30000});
  await p4.waitForTimeout(3200);
  const other=await p4.evaluate(()=>{const el=document.getElementById('reviewNotice');return el?el.classList.contains('on'):false});
  ok('其他设备（没申的人）不弹',!other);
  await b2.close();
  console.log('  测试dev:',dev);
  await b.close();
}
console.log('\n===== 结果: '+pass+' PASS / '+fail+' FAIL =====');
process.exit(fail?1:0);
