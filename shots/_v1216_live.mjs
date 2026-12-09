import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;const ok=(n,c,x='')=>{if(c){pass++;console.log('  ✓',n)}else{fail++;console.log('  ✗',n,x)}};
const OFF='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const TST='https://xiangsheng-battle-test.app.workbuddy.host/?sharecode=F7WX7CXHM5';
(async()=>{
  const b=await chromium.launch({channel:'msedge',headless:true});
  // 正式站玩家侧：卡池完整 + endpoint 正确 + 群聊入口
  {
    const p=await b.newPage({viewport:{width:390,height:844}});
    const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,150)));
    await p.goto(OFF,{waitUntil:'load',timeout:45000});
    await p.waitForTimeout(6000);
    const s=await p.evaluate(()=>({
      all:typeof ALL!=='undefined'?ALL.length:0,
      cloud:typeof cloud!=='undefined'&&!!cloud,
      grp:!!document.getElementById('grpEntry')||!!document.getElementById('grpTopBtn'),
      err:0
    }));
    console.log('== 正式站玩家侧 ==',JSON.stringify(s));
    ok('卡池 ≥1400（线上混淆产物）',s.all>=1400,'实际 '+s.all);
    ok('云端客户端已建立',s.cloud);
    ok('群聊入口在',s.grp);
    ok('零页面报错',errs.length===0,errs.join('|'));
    // 轻量 RPC 直接调
    const rpc=await p.evaluate(async()=>{try{const {data,error}=await cloud.database.rpc('xs_ov_core');return {ok:!error,rows:data?data.length:0,bytes:data?JSON.stringify(data).length:0}}catch(e){return {ok:false,err:String(e).slice(0,100)}}});
    console.log('  xs_ov_core 线上:',JSON.stringify(rpc));
    ok('轻量结构 RPC 线上可用',rpc.ok&&rpc.rows>500,JSON.stringify(rpc));
    ok('轻量 RPC <1MB（体积修复）',rpc.bytes<1000000,'bytes='+rpc.bytes);
    await p.close();
  }
  // 审查站：审核台 + 谱系定谱链路（endpoint 修复后仍通）
  {
    const p=await b.newPage({viewport:{width:1280,height:900}});
    await p.goto(TST+'#admin',{waitUntil:'load',timeout:45000});
    await p.waitForSelector('#aKey',{timeout:20000});
    await p.evaluate(()=>{document.getElementById('aKey').value='jiachi2026'});
    await p.click('#aKeyBtn');
    await p.waitForTimeout(1200);
    const s=await p.evaluate(()=>({gateHidden:document.getElementById('aGate').classList.contains('ahidden'),treeBtn:!!document.getElementById('aTreeBtn')}));
    console.log('== 审查站审核台 ==',JSON.stringify(s));
    ok('审核台可进入',s.gateHidden);
    ok('谱系定谱按钮在',s.treeBtn);
    await p.close();
  }
  await b.close();
  console.log(`\n合计 ${pass+fail}：${pass} 通过 / ${fail} 失败`);
  process.exit(fail?1:0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
