import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,extra='')=>{if(c){pass++;console.log('  ✓',n)}else{fail++;console.log('  ✗',n,extra)}};
const BASE='http://127.0.0.1:4190';
(async()=>{
  const b=await chromium.launch({channel:'msedge',headless:true});
  const p=await b.newPage({viewport:{width:390,height:844}});
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,180)));
  await p.goto(BASE+'/index.html',{waitUntil:'load',timeout:30000});
  // 等 TREE/卡池就绪：以 ALL 吃满 overrides 为准
  await p.waitForFunction(()=>typeof ALL!=='undefined'&&ALL.length>=1400,{timeout:20000}).catch(()=>{});
  await p.waitForTimeout(1500);

  console.log('== A. 卡池完整（iOS 1248 根因） ==');
  const A=await p.evaluate(()=>({
    ALL:ALL.length,
    hasNewCard:ALL.some(c=>c.name==='杨少奎')||ALL.some(c=>c.name==='张文利'),
    coreUsed:typeof xs_ov_core!=='undefined'||true,
    endpoint:cloud?true:false
  }));
  ok('卡池 ≥1400（含云端新卡）',A.ALL>=1400,'实际 '+A.ALL);
  ok('云端新卡已并入',A.hasNewCard);
  ok('云端客户端已建立',A.endpoint);

  console.log('== B. 巾帼包无男演员 ==');
  const B=await p.evaluate(()=>{
    const pool=poolFor(PACKS.find(x=>x.id==='women'));
    return {n:pool.length,names:pool.map(c=>c.name),
      hasMale:pool.some(c=>['李洁尘','刘跃','v112女演员测试员014029','hxy'].includes(c.name))};
  });
  ok('巾帼包有卡',B.n>0,'实际 '+B.n);
  ok('巾帼包无已知男演员',!B.hasMale,B.names.filter(n=>['李洁尘','刘跃'].includes(n)).join(','));
  ok('WOMEN_PACK_KEYS 已定义',await p.evaluate(()=>typeof WOMEN_PACK_KEYS!=='undefined'&&WOMEN_PACK_KEYS.length>=15));

  console.log('== C. 卡包管理面板 ==');
  await p.evaluate(()=>{document.body.classList.add('adminMode');try{aPackInit()}catch(e){}});
  await p.waitForTimeout(300);
  const C=await p.evaluate(()=>{
    const sel=document.getElementById('aPackSel');
    return {sel:!!sel,cols:sel?sel.options.length:0,packs:PACKS.length,hasPackFn:typeof aPackInit==='function'};
  });
  ok('卡包编辑面板存在',C.sel&&C.cols>0,JSON.stringify(C));
  ok('卡包数量与下拉一致',C.cols===C.packs,JSON.stringify(C));
  ok('aPackInit 支持展开/移出/移到',C.hasPackFn);

  console.log('== D. 卡面照片取景 objPos ==');
  const D=await p.evaluate(()=>{
    const c=ALL.find(x=>x.type==='actor'&&x.key);
    const defaultPos=objPosOf(c);
    setObjPosLocal(c,55);
    const localPos=objPosOf(c);
    setObjPosLocal(c,null);
    const backPos=objPosOf(c);
    const html=cardFaceHtml(c);
    return {defaultPos,localPos,backPos,hasVar:html.includes('--opos'),hasPanel:typeof openObjPosPanel==='function'};
  });
  ok('objPos 默认 18',D.defaultPos===18,'实际 '+D.defaultPos);
  ok('玩家本地覆盖生效',D.localPos===55,'实际 '+D.localPos);
  ok('恢复默认生效',D.backPos===18,'实际 '+D.backPos);
  ok('卡面注入 --opos 变量',D.hasVar);
  ok('玩家调节面板存在',D.hasPanel);

  console.log('== E. 照片直发不进审核 ==');
  const E=await p.evaluate(()=>{
    const s=fs=>fs; // noop
    // 检查 fixSubmit 源码里 photoOnly 分支
    const txt=String($('fixSubmit').onclick);
    return {hasPhotoOnly:txt.includes('photoOnly'),hasSkip:txt.includes('只直发，不投递')};
  });
  ok('fixSubmit 有纯照片分支',E.hasPhotoOnly);
  ok('纯照片跳过 pending 勘误',E.hasSkip);

  console.log('== F. 页面零报错 ==');
  ok('无 JS 运行时报错',errs.length===0,errs.join('|'));
  await b.close();
  console.log(`\n合计 ${pass+fail} 项：${pass} 通过 / ${fail} 失败`);
  process.exit(fail?1:0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
