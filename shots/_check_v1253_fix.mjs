import { createRequire } from 'module';
import fs from 'fs';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=req('playwright-core');
const base='http://localhost:4196/';
const b=await chromium.launch({channel:'msedge',headless:true});

// 1) 正常产物
{
  const p=await b.newPage({viewport:{width:390,height:844}});const errs=[];
  p.on('pageerror',e=>errs.push(String(e)));
  await p.goto(base,{waitUntil:'load',timeout:90000});await p.waitForTimeout(2500);
  const r=await p.evaluate(()=>({cloud:!!cloud,sdk:CLOUD_HAS_SDK,all:ALL.length,lbMenu:!!document.getElementById('mLeaderboard'),lbFn:typeof showLeaderboard,capy:!!window.__XS_CAPY__}));
  console.log('NORMAL',JSON.stringify(r),'ERRS',JSON.stringify(errs));
  if(!r.cloud||!r.sdk||!r.lbMenu||r.lbFn!=='function'||!r.capy||errs.length)throw new Error('normal regression failed');
  await p.close();
}

// 2) 模拟陈旧页面：内联 SDK 丢失，CDN 补载
{
  const p=await b.newPage({viewport:{width:390,height:844}});const errs=[];
  p.on('pageerror',e=>errs.push(String(e)));
  await p.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({status:200,contentType:'application/javascript',body:fs.readFileSync('C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/wbc-sdk.js','utf8')}));
  await p.route(base,async route=>{const resp=await route.fetch();let body=await resp.text();body=body.replace(/<script>\s*var WorkBuddyCloud=[\s\S]*?<\/script>/,'<script>/* simulated stale page: sdk missing */</script>');await route.fulfill({response:resp,body})});
  await p.goto(base,{waitUntil:'load',timeout:90000});
  await p.waitForTimeout(6000);
  const dbg=await p.evaluate(()=>({cloud:!!cloud,sdk:CLOUD_HAS_SDK,initErr:CLOUD_INIT_ERR,hasGlobal:!!window.WorkBuddyCloud,scripts:[...document.scripts].map(s=>s.src).filter(Boolean)}));
  console.log('SDK_FALLBACK_DEBUG',JSON.stringify(dbg),'ERRS',JSON.stringify(errs));
  await p.waitForFunction(()=>typeof cloud!=='undefined'&&!!cloud&&typeof CLOUD_HAS_SDK!=='undefined'&&CLOUD_HAS_SDK===true,{timeout:10000});
  const r=await p.evaluate(()=>({cloud:!!cloud,sdk:CLOUD_HAS_SDK,initErr:CLOUD_INIT_ERR}));
  console.log('SDK_FALLBACK',JSON.stringify(r),'ERRS',JSON.stringify(errs));
  if(!r.cloud||!r.sdk||errs.length)throw new Error('sdk fallback failed');
  await p.close();
}

// 3) 审查站清除 + 师承清除（mock 云端，验证真实 UI 调用的 RPC）
{
  const p=await b.newPage({viewport:{width:390,height:844}});const errs=[];
  p.on('pageerror',e=>errs.push(String(e)));
  await p.addInitScript(()=>{
    const calls=[];window.__calls=calls;
    const fake={
      config:{endpoint:'https://example.invalid'},
      auth:{getSession:async()=>({data:{user:{id:'reviewer'}},error:null}),sessions:{peek:()=>null,forceRefresh:async()=>({})}},
      database:{rpc:async(name,args)=>{
        calls.push({name,args:args||{}});
        if(name==='xs_review_me_v2')return {data:[{owner_id:'reviewer',display_name:'测试审核',role:'owner',active:true}],error:null};
        if(name==='xs_review_page_v5')return {data:{total:1,rows:[{id:123,kind:'corr',target:'actor:测试清除',status:'pending',review_version:0,created_at:new Date().toISOString(),payload:{ty:'data',t:'actor:测试清除',msg:'测试清除'},has_img:false}]},error:null};
        if(name==='xs_lin_pending_v4')return {data:[{child:'actor:测试师承',n:1,rels:[{id:456,parent_key:'actor:测试父',rel:'shicheng',note:'测试',owner:'tester',created_at:new Date().toISOString(),yes:0,no:0}]}],error:null};
        if(name==='xs_review_ignore_v2'||name==='xs_lin_ignore_v2')return {data:{ok:true,id:args?.p_fb_id??args?.p_id},error:null};
        if(name==='xs_ov_all_v2')return {data:[],error:null};
        if(name==='xs_visit')return {data:{pv:1,uv:1,pv_today:1},error:null};
        return {data:[],error:null};
      },from:()=>({select:async()=>({data:[],error:null}),insert:async()=>({error:null})})}
    };
    window.WorkBuddyCloud={createWorkBuddyCloud:()=>fake};
  });
  await p.route(base,async route=>{const resp=await route.fetch();let body=await resp.text();body=body.replace(/<script>\s*var WorkBuddyCloud=[\s\S]*?<\/script>/,'<script>/* mock sdk from init script */</script>');await route.fulfill({response:resp,body})});
  await p.goto(base+'#admin',{waitUntil:'load',timeout:90000});
  await p.waitForSelector('[data-act="clear"]',{timeout:30000});
  p.once('dialog',d=>d.accept());
  await p.click('[data-act="clear"]');
  await p.waitForFunction(()=>window.__calls.some(x=>x.name==='xs_review_ignore_v2'),{timeout:10000});
  await p.click('#rvTabLin');
  await p.waitForSelector('[data-ignore]',{timeout:10000});
  p.once('dialog',d=>d.accept());
  await p.click('[data-ignore]');
  await p.waitForFunction(()=>window.__calls.some(x=>x.name==='xs_lin_ignore_v2'),{timeout:10000});
  const calls=await p.evaluate(()=>window.__calls.filter(x=>x.name.includes('ignore')).map(x=>x.name));
  console.log('REVIEW_CLEAR',JSON.stringify(calls),'ERRS',JSON.stringify(errs));
  if(!calls.includes('xs_review_ignore_v2')||!calls.includes('xs_lin_ignore_v2')||errs.length)throw new Error('review clear regression failed');
  await p.close();
}
await b.close();
console.log('ALL PASS');
