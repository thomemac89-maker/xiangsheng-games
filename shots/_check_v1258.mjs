import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const base='http://127.0.0.1:4196/';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;const ok=(n,c,i)=>{console.log((c?'PASS':'FAIL')+' '+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};

// A) 正常产物：版本/入口条/图标标签/四标签/打码/无错误
{
  const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,180)));
  await p.goto(base,{waitUntil:'load',timeout:120000});await p.waitForTimeout(6000);
  const r=await p.evaluate(()=>{
    const tools=[...document.querySelectorAll('.tools .iconBtn')].map(x=>x.innerText.replace(/\n/g,'/'));
    const tr=document.querySelector('.tools').getBoundingClientRect();
    const br=document.querySelector('.brand').getBoundingClientRect();
    const lbEntry=document.getElementById('lbTopEntry');
    const lbr=lbEntry?lbEntry.getBoundingClientRect():null;
    return {
      ver:XS_VER, cloud:!!cloud, all:ALL.length,
      icons:tools, toolsW:Math.round(tr.width), brandW:Math.round(br.width),
      overlap: br.right>tr.left+0.5,
      inViewport: tr.right<=390.5,
      lbEntryExists:!!lbEntry, lbTop:lbr?Math.round(lbr.top):null,
      lbText:lbEntry?lbEntry.innerText.replace(/\n/g,'/'):'',
      metrics:typeof LB_METRICS!=='undefined'?LB_METRICS.map(x=>x.k+':'+x.n):null,
      mask:lbMaskCode('DGZL52ZC')
    };
  });
  console.log('MAIN',JSON.stringify(r));
  ok('版本=20261209g',r.ver==='20261209g',r.ver);
  ok('云端已连',r.cloud===true);
  ok('5个图标都有文字标签',r.icons.length===5&&r.icons.every(x=>/[\u4e00-\u9fa5]/.test(x)),r.icons);
  ok('顶栏不溢出屏宽',r.inViewport===true,r.toolsW);
  ok('品牌区未被图标压叠',r.overlap===false,{brandW:r.brandW,toolsW:r.toolsW});
  ok('首页顶部有排行榜入口',r.lbEntryExists===true&&r.lbTop!==null&&r.lbTop<400,{top:r.lbTop,text:r.lbText});
  ok('四个指标含总卡数',Array.isArray(r.metrics)&&r.metrics.length===4&&r.metrics[1]==='total:总卡数',r.metrics);
  ok('打码仍生效',r.mask==='••••52ZC',r.mask);
  ok('无页面错误',errs.length===0,errs.slice(0,2));
  // 先关掉首次访问的免责声明遮罩，再点入口条
  await p.evaluate(()=>{const m=document.getElementById('mask');if(m)m.classList.add('hidden');const a=document.getElementById('annMask');if(a)a.style.display='none';});
  await p.waitForTimeout(200);
  await p.click('#lbTopEntry');await p.waitForTimeout(2500);
  const lb=await p.evaluate(()=>{
    const m=document.getElementById('leaderboardModal');
    const tabs=[...document.querySelectorAll('#lbTabs button')].map(x=>x.innerText.trim());
    const txt=(document.getElementById('leaderboardContent')||{}).innerText||'';
    return {open:!!m,tabs,head:txt.slice(0,200),masked:(txt.match(/••••/g)||[]).length};
  });
  console.log('LB',JSON.stringify(lb).slice(0,600));
  ok('点入口能打开排行榜',lb.open===true);
  ok('榜单四个tab',lb.tabs.length===4&&lb.tabs.includes('总卡数'),lb.tabs);
  ok('真实榜单已打码',lb.masked>0,lb.masked);
  await p.close();
}

// B) mock 云端：验证卡池 key 上报 + 总卡数取数
{
  const p=await b.newPage({viewport:{width:390,height:844}});
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,180)));
  await p.addInitScript(()=>{
    window.__calls=[];
    const fake={config:{endpoint:'https://example.invalid'},
      auth:{getSession:async()=>({data:{user:{id:'u'}},error:null}),sessions:{peek:()=>null,forceRefresh:async()=>({})}},
      database:{rpc:async(name,args)=>{
        window.__calls.push({name,args});
        if(name==='xs_visit')return{data:{pv:1},error:null};
        if(name==='xs_cardkeys_set_v1')return{data:{ok:true},error:null};
        if(name==='xs_leaderboard_v2')return{data:{metric:args.p_metric,total:2,
          rows:[{rank:1,code:'AAAA1111',nick:'相声爱好者',val:77},{rank:2,code:'TESTCODE9',nick:'TESTCODE9',val:33}],me:null},error:null};
        return{data:[],error:null};
      },from:()=>({select:async()=>({data:[],error:null}),insert:async()=>({error:null})})}};
    window.WorkBuddyCloud={createWorkBuddyCloud:()=>fake};
  });
  await p.route(base,async route=>{const resp=await route.fetch();let body=await resp.text();body=body.replace(/<script>\s*var WorkBuddyCloud=[\s\S]*?<\/script>/,'<script>/* mock sdk */</script>');await route.fulfill({response:resp,body})});
  await p.goto(base,{waitUntil:'load',timeout:120000});await p.waitForTimeout(9000);
  const r=await p.evaluate(async()=>{
    const c=window.__calls.filter(x=>x.name==='xs_cardkeys_set_v1');
    const keysSet=c.length?c[c.length-1].args.p_keys:null;
    save.cloud={on:true,code:'TESTCODE9'};
    showLeaderboard();
    await new Promise(r=>setTimeout(r,1800));
    const lbCalls=window.__calls.filter(x=>x.name==='xs_leaderboard_v2').map(x=>x.args.p_metric);
    const txt=(document.getElementById('leaderboardContent')||{}).innerText||'';
    return {
      keysCalls:c.length,
      keysN:keysSet?keysSet.length:0,
      keysVer:c.length?c[c.length-1].args.p_ver:null,
      sample:keysSet?keysSet.slice(0,2):null,
      lbCalls,
      head:txt.slice(0,160)
    };
  });
  console.log('MOCK',JSON.stringify(r));
  ok('卡池key已上报云端',r.keysCalls>=1&&r.keysN>=1500,{calls:r.keysCalls,n:r.keysN,ver:r.keysVer});
  ok('上报含当前版本号',r.keysVer==='20261209g',r.keysVer);
  ok('上报内容是真实卡key',Array.isArray(r.sample)&&/^(actor|duo|work|region|spring|master|history):/.test(r.sample[0]),r.sample);
  // 切到总卡数
  const t2=await p.evaluate(async()=>{
    LB_METRIC='total';renderLbTabs();await loadLeaderboardData();
    await new Promise(r=>setTimeout(r,1200));
    return {text:(document.getElementById('leaderboardContent')||{}).innerText||'',
            calls:window.__calls.filter(x=>x.name==='xs_leaderboard_v2').map(x=>x.args.p_metric)};
  });
  const t=t2.text;
  ok('切总卡数tab会请求total指标',t2.calls.includes('total'),t2.calls);
  ok('总卡数榜单正常渲染',/相声爱好者/.test(t)&&/张/.test(t),t.slice(0,120));
  ok('mock场景无页面错误',errs.length===0,errs.slice(0,2));
  await p.close();
}
await b.close();
console.log(fail?('FAILED '+fail):'ALL PASS');
process.exit(fail?1:0);
