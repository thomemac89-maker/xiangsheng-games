import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const URL='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR&_fv=20261209e';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;const ok=(n,c,i)=>{console.log((c?'PASS':'FAIL')+' '+n+(i?'  ['+i+']':''));if(!c)fail++};
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();const errs=[];
p.on('pageerror',e=>errs.push(String(e).slice(0,180)));
await p.goto(URL,{waitUntil:'load',timeout:90000});
await p.waitForTimeout(8000);  // 等云端 override 加载
const r=await p.evaluate(()=>{
  const regionCards=ALL.filter(c=>c.type==='region');
  const tw=regionCards.find(c=>c.name==='中国台湾');
  const taipei=regionCards.find(c=>c.name==='台北');
  const kaohsiung=regionCards.find(c=>c.name==='高雄');
  return {
    XS_VER:typeof XS_VER!=='undefined'?XS_VER:null,
    cloud:typeof cloud!=='undefined'&&!!cloud,
    sdk:typeof CLOUD_HAS_SDK!=='undefined'?CLOUD_HAS_SDK:null,
    allLen:ALL.length, regionCount:regionCards.length,
    tw:!!tw,
    taipeiTag:taipei&&taipei.data[1],taipeiDesc:taipei&&taipei.data[2],
    kaohsiungTag:kaohsiung&&kaohsiung.data[1],kaohsiungDesc:kaohsiung&&kaohsiung.data[2],
    mask:typeof lbMaskCode==='function'?lbMaskCode('DGZL52ZC'):'NOFN',
    disp:typeof lbDisplayName==='function'?lbDisplayName({nick:'DGZL52ZC',code:'DGZL52ZC'}):'NOFN',
    lbFn:typeof showLeaderboard,mTrade:!!document.getElementById('mTrade'),
    capy:!!window.__XS_CAPY__
  };
});
console.log('LIVE',JSON.stringify(r));
ok('线上版本=20261209e',r.XS_VER==='20261209e',r.XS_VER);
ok('云端已连',r.cloud===true);
ok('SDK正常',r.sdk===true);
ok('中国台湾已下架',r.tw===false);
ok('台北在池·中国台湾省',!!r.taipeiTag&&r.taipeiTag.indexOf('中国台湾省')===0,r.taipeiTag);
ok('台北介绍写中国台湾省',!!r.taipeiDesc&&r.taipeiDesc.indexOf('中国台湾省')===0);
ok('高雄在池·中国台湾省',!!r.kaohsiungTag&&r.kaohsiungTag.indexOf('中国台湾省')===0,r.kaohsiungTag);
ok('高雄介绍写中国台湾省',!!r.kaohsiungDesc&&r.kaohsiungDesc.indexOf('中国台湾省')===0);
ok('打码函数就位',r.mask==='••••52ZC',r.mask);
ok('无昵称时打码',r.disp==='••••52ZC',r.disp);
ok('排行榜入口',r.lbFn==='function'&&r.mTrade===true);
ok('卡皮巴拉特效',r.capy===true);
ok('零页面错误',errs.length===0,errs.join('|').slice(0,120));
await b.close();
console.log(fail?('FAILED '+fail):'ALL PASS');
process.exit(fail?1:0);
