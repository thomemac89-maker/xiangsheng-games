import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const base='http://127.0.0.1:4196/';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;
const ok=(n,c)=>{console.log((c?'PASS':'FAIL')+' '+n);if(!c)fail++};

// 1) 正常产物 + 打码 + 地区卡 + 换卡入口
{
  const p=await b.newPage({viewport:{width:390,height:844}});const errs=[];
  p.on('pageerror',e=>errs.push(String(e).slice(0,180)));
  await p.goto(base,{waitUntil:'load',timeout:90000});await p.waitForTimeout(3000);
  const r=await p.evaluate(()=>{
    const regionCards=ALL.filter(c=>c.type==='region');
    const tw=regionCards.find(c=>c.name==='中国台湾');
    const taipei=regionCards.find(c=>c.name==='台北');
    const kaohsiung=regionCards.find(c=>c.name==='高雄');
    // 打码函数
    const mask6=lbMaskCode('DGZL52ZC');
    const mask4=lbMaskCode('ABCD');
    const nickDisp=lbDisplayName({nick:'机智的鸡翅',code:'DGZL52ZC'});
    const codeDisp=lbDisplayName({nick:'DGZL52ZC',code:'DGZL52ZC'}); // 后端默认nick=code
    // 关键 key 存在性（老存档 region-15 台北、region-42 高雄、region-8 中国台湾）
    const byKey={};
    ['region-8','region-15','region-42'].forEach(k=>{byKey[k]=!!ALL.find(c=>c.key===k)});
    return {
      XS_VER:typeof XS_VER!=='undefined'?XS_VER:null,
      cloud:typeof cloud!=='undefined'&&!!cloud,
      allLen:ALL.length,regionCount:regionCards.length,
      tw:!!tw,taipei:taipei&&{tag:taipei.data[1],desc:taipei.data[2]},kaohsiung:kaohsiung&&{tag:kaohsiung.data[1],desc:kaohsiung.data[2]},
      mask6,mask4,nickDisp,codeDisp,byKey,
      lbFn:typeof showLeaderboard,tradeFn:typeof openTrade||typeof startTrade,
      mTrade:!!document.getElementById('mTrade'),
      REMOVED:typeof REGION_REMOVED!=='undefined'?REGION_REMOVED:null
    };
  });
  console.log('MAIN',JSON.stringify(r));
  ok('版本=20261209e',r.XS_VER==='20261209e');
  ok('云端已连',r.cloud===true);
  ok('中国台湾不进卡池',r.tw===false);
  ok('台北在池且写中国台湾省',!!r.taipei&&r.taipei.tag.indexOf('中国台湾省')===0&&r.taipei.desc.indexOf('中国台湾省')===0);
  ok('高雄在池且写中国台湾省',!!r.kaohsiung&&r.kaohsiung.tag.indexOf('中国台湾省')===0&&r.kaohsiung.desc.indexOf('中国台湾省')===0);
  ok('下架名单含中国台湾',Array.isArray(r.REMOVED)&&r.REMOVED.indexOf('中国台湾')>=0);
  ok('打码8位只留尾号4',r.mask6==='••••52ZC');
  ok('打码4位保留首位',r.mask4==='A***');
  ok('昵称正常显示',r.nickDisp==='机智的鸡翅');
  ok('后端默认nick=code时打码',r.codeDisp==='••••52ZC');
  ok('region-15/42 仍存在(台北)',r.byKey['region-15']===true);
  ok('region-42 仍存在(高雄)',r.byKey['region-42']===true);
  ok('排行榜函数存在',r.lbFn==='function');
  ok('无页面错误',errs.length===0);
  if(errs.length)console.log('ERRS',JSON.stringify(errs));
  await p.close();
}

// 2) 昵称整包上传带顶层 nick（mock cloud 捕获 xs_save_put 参数）
{
  const p=await b.newPage({viewport:{width:390,height:844}});const errs=[];
  p.on('pageerror',e=>errs.push(String(e).slice(0,180)));
  await p.addInitScript(()=>{
    window.__puts=[];
    const fake={
      config:{endpoint:'https://example.invalid'},
      auth:{getSession:async()=>({data:{user:{id:'u'}},error:null}),sessions:{peek:()=>null,forceRefresh:async()=>({})}},
      database:{rpc:async(name,args)=>{
        if(name==='xs_save_put')window.__puts.push(args&&args.p_data);
        if(name==='xs_visit')return {data:{pv:1},error:null};
        if(name==='xs_nick_set_v1')return {data:{ok:true},error:null};
        return {data:[],error:null};
      },from:()=>({select:async()=>({data:[],error:null}),insert:async()=>({error:null})})}
    };
    window.WorkBuddyCloud={createWorkBuddyCloud:()=>fake};
  });
  await p.route(base,async route=>{const resp=await route.fetch();let body=await resp.text();body=body.replace(/<script>\s*var WorkBuddyCloud=[\s\S]*?<\/script>/,'<script>/* mock sdk */</script>');await route.fulfill({response:resp,body})});
  await p.goto(base,{waitUntil:'load',timeout:90000});await p.waitForTimeout(2500);
  const cloudOk=await p.evaluate(()=>!!cloud);
  console.log('NICK_CLOUD_READY',cloudOk);
  const r=await p.evaluate(async()=>{
    // 模拟已设昵称并开启云存档的存档
    save.cloud={on:true,code:'TESTCODE9'};
    save.cloud.nick='测试昵称';
    persistNow();  // 走真实链路：scheduleCloudBackup 置脏 -> 1.2s 后 flush
    await new Promise(r=>setTimeout(r,1600));
    const last=window.__puts[window.__puts.length-1];
    let parsed=null;try{parsed=typeof last==='string'?JSON.parse(last):last}catch(e){parsed='PARSE_ERR:'+String(e)}
    return {puts:window.__puts.length, topNick:parsed&&parsed.nick, cloudNick:parsed&&parsed.cloud&&parsed.cloud.nick};
  });
  console.log('NICK',JSON.stringify(r));
  ok('整包备份发生',r.puts>=1);
  ok('顶层 nick 已提升(排行榜可读)',r.topNick==='测试昵称');
  ok('cloud.nick 仍在',r.cloudNick==='测试昵称');
  ok('昵称场景无页面错误',errs.length===0);
  if(errs.length)console.log('ERRS',JSON.stringify(errs));
  await p.close();
}

await b.close();
console.log(fail?('FAILED '+fail):'ALL PASS');
process.exit(fail?1:0);
