import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};
const DEV='__RN预览_v119';
const PROBE='__RN预览_';

// 探针清理走云端 exec_sql（客户端 delete 被 RLS 拦），脚本跑完另做
for(const [label,base] of [
  ['正式多文件','http://127.0.0.1:4196/index.html?sharecode=DGZL52ZCWR'],
  ['正式单文件','http://127.0.0.1:4196/xiangsheng-single.html?sharecode=DGZL52ZCWR'],
]){
  console.log('\n=== '+label+' ===');
  const b=await chromium.launch({channel:'msedge',headless:true});
  const ctx=await b.newContext();
  await ctx.addInitScript(d=>{
    // 每个新 context 首屏清空已读记录（sessionStorage 区分：reload 保留已读）
    if(!sessionStorage.getItem('__v119_t')){localStorage.setItem('xs_rn_seen','{}');sessionStorage.setItem('__v119_t','1')}
    localStorage.setItem('lin_dev_id',d.dev);
  },{dev:DEV});
  const p=await ctx.newPage();
  const errs=[];
  p.on('pageerror',e=>errs.push((e&&e.message||String(e))));
  p.on('dialog',async d=>{try{await d.accept()}catch(_){}});
  await p.goto(base,{waitUntil:'load',timeout:30000});
  await p.waitForTimeout(2200);
  // 首访公告弹窗会拦截点击，先关掉（幂等）
  await p.evaluate(()=>{const m=document.getElementById('annMask');if(m&&m.style.display!=='none')document.getElementById('annOk').click()});
  ok('正式站无预览横幅',await p.evaluate(()=>!document.body.textContent.includes('界面预览站')));

  // 种 5 条该 dev 的已审记录（2 通过申卡/1 驳回申卡/1 通过勘误/1 驳回勘误，2 条带留言）
  const seed=await p.evaluate(async({dev,probe})=>{ /* 留言截断120 */
    const rows=[
      {kind:'add',target:probe+'甲_申卡通过',status:'pass',payload:{v:1,ty:'actor',n:probe+'甲_申卡通过',dev,msg:'这张卡写得真好，已收进待上新清单'}},
      {kind:'corr',target:probe+'乙_勘误通过',status:'pass',payload:{v:1,ty:'actor',n:probe+'乙_勘误通过',dev,msg:'生卒年已更正，谢谢你指正'}},
      {kind:'add',target:probe+'丙_申卡驳回',status:'rej',payload:{v:1,ty:'actor',n:probe+'丙_申卡驳回',dev,msg:'照片太模糊，请重拍后再提交'}},
      {kind:'corr',target:probe+'丁_勘误驳回',status:'rej',payload:{v:1,ty:'actor',n:probe+'丁_勘误驳回',dev}},
      {kind:'add',target:probe+'戊_申卡通过2',status:'pass',payload:{v:1,ty:'actor',n:probe+'戊_申卡通过2',dev,msg:'与已有卡重复，稍后合并上新'}},
    ];
    let e0=null;
    for(const row of rows){const {error}=await cloud.database.from('xs_feedback').insert(row);if(error){e0=error;break}}
    return e0?String(JSON.stringify(e0)).slice(0,150):null;
  },{dev:DEV,probe:PROBE});
  ok('探针数据入库',!seed,seed||'');

  // 拉取审核结果 → 应弹一条汇总弹窗（直接调 checkMyReview，避开 init RPC 时序）
  await p.evaluate(()=>checkMyReview());
  await p.waitForFunction(()=>{const el=document.getElementById('reviewNotice');return el&&el.classList.contains('on')&&document.getElementById('rnList')},null,{timeout:15000});
  await p.waitForTimeout(300);
  const st=await p.evaluate(()=>{
    const el=document.getElementById('reviewNotice');
    const list=document.getElementById('rnList');
    const items=el?el.querySelectorAll('.rnItem').length:0;
    return {
      on:el&&el.classList.contains('on'),
      count:items,
      items:(el&&[...el.querySelectorAll('.rnItem')].map(i=>i.textContent.slice(0,30)))||[],
      badge:(el&&el.querySelector('.rnCount')&&el.querySelector('.rnCount').textContent)||'',
      scrollable:list?list.scrollHeight>list.clientHeight+2:false,
      listH:list?list.clientHeight:0,
      scrollMax:list?list.scrollHeight-list.clientHeight:0,
      hint:(el&&el.textContent.includes('下滑'))||false,
      noticeCount:document.querySelectorAll('.reviewNotice').length,
    };
  });
  ok('单弹窗容器（无重复弹）',st.noticeCount===1&&st.on,'弹窗数'+st.noticeCount);
  ok('5条结果全部在一个弹窗内',st.count===5,'实际'+st.count+' '+JSON.stringify(st.items));
  ok('计数徽章「5 条」',st.badge==='5 条',st.badge);
  ok('列表可滚动（超出40vh出现滚动）',st.scrollable,'clientH='+st.listH);
  ok('下滑提示存在',st.hint);

  // 下滑到底 → 最后一条可见
  const bottom=await p.evaluate(async()=>{
    const list=document.getElementById('rnList');
    list.scrollTop=list.scrollHeight;
    await new Promise(r=>setTimeout(r,300));
    return list.textContent.includes('戊_申卡通过2');
  });
  ok('下滑后能看到最早一条',bottom);

  // 徽章颜色抽查
  const badges=await p.evaluate(()=>{
    const els=[...document.querySelectorAll('.reviewNotice .rnBadge')];
    return {ok:els.filter(e=>e.classList.contains('ok')).length,no:els.filter(e=>e.classList.contains('no')).length};
  });
  ok('通过/驳回徽章 3绿2红',badges.ok===3&&badges.no===2,JSON.stringify(badges));

  // 截图（弹窗顶部 + 下滑到底部）
  const notice=p.locator('#reviewNotice');
  await notice.screenshot({path:'_v119_shot_top.png'});
  await p.evaluate(()=>{document.getElementById('rnList').scrollTop=99999});
  await p.waitForTimeout(250);
  await notice.screenshot({path:'_v119_shot_bottom.png'});

  // 知道了 → 关闭；再刷新 → 不再弹（已读）
  await p.click('#rnGo');
  await p.waitForTimeout(300);
  ok('知道了可关闭',await p.evaluate(()=>!document.getElementById('reviewNotice').classList.contains('on')));
  await p.reload({waitUntil:'load',timeout:30000});
  await p.waitForTimeout(6000);   // 等 RPC 完整返回后再判不弹
  ok('已读后刷新不再弹',await p.evaluate(()=>!document.getElementById('reviewNotice').classList.contains('on')));

  // 其他 dev 不弹
  const b2=await chromium.launch({channel:'msedge',headless:true});
  const ctx2=await b2.newContext();
  await ctx2.addInitScript(()=>localStorage.setItem('lin_dev_id','__别家设备__'));
  const p2=await ctx2.newPage();
  p2.on('pageerror',e=>errs.push('p2:'+e.message));
  await p2.goto(base,{waitUntil:'load',timeout:30000});
  await p2.waitForTimeout(6000);  // 等 RPC 返回后再判不弹
  ok('未提交者不弹',await p2.evaluate(()=>!document.getElementById('reviewNotice').classList.contains('on')));
  await b2.close();

  ok('零页面错误',errs.length===0,errs.join(';').slice(0,200));
  await b.close();
}
console.log('\n===== 结果: '+pass+' PASS / '+fail+' FAIL =====');
process.exit(fail?1:0);
