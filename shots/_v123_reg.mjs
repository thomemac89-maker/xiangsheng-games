import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844}});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
p.on('dialog',async d=>{try{await d.accept()}catch(_){}});
await p.goto('http://127.0.0.1:4190/index.html?sharecode=DGZL52ZCWR&v=123',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(2500);
await p.evaluate(()=>{
  const m=document.getElementById('annMask');if(m&&m.style.display!=='none')document.getElementById('annOk').click();
  const d=document.getElementById('mask');if(d&&!d.classList.contains('hidden'))document.getElementById('okBtn').click();
});

console.log('\n=== 第1条：1杵一包 ===');
ok('CAVE_COST = 1',await p.evaluate(()=>CAVE_COST===1));
ok('文案无"100杵/百杵"',await p.evaluate(()=>{const h=document.documentElement.outerHTML;return !/每包100杵|百杵启一包|百杵开一包/.test(h)}));
ok('开包按钮文案 1杵',await p.evaluate(()=>{save.chu=500;document.getElementById('caveEntry').click();const t=document.getElementById('cavGrid').textContent;return t.includes('1杵 / 25连')&&!t.includes('100杵')}));

console.log('\n=== 第2条：删"不可言说者" ===');
ok('页面无"不可言说者"明文',await p.evaluate(()=>!document.documentElement.outerHTML.includes('不可言说')));
ok('隐藏卡仍彻底藏(源码无明文key)',await p.evaluate(()=>{
  const s=document.documentElement.outerHTML;
  return !s.includes(String.fromCharCode(21518,22825,20063,19981,33021,21162,21147))
}));

console.log('\n=== 第3条：卡包名保密 + SX进图鉴 ===');
ok('卡包印章字统一为"穴"',await p.evaluate(()=>{
  document.getElementById('caveEntry').click();
  const seals=[...document.querySelectorAll('#cavGrid .cpSeal')].map(x=>x.textContent.trim());
  return seals.length===10&&seals.every(x=>x==='穴');
}));
ok('卡包名无曲目名',await p.evaluate(()=>{
  const ns=[...document.querySelectorAll('#cavGrid .cpNm')].map(x=>x.textContent);
  return ns.every(x=>x.includes('秘境'))&&!ns.some(x=>/五官争功|扒马褂|跑题|金刚腿|训徒|翻四辈|酒令/.test(x));
}));
ok('SX 加入 RORDER',await p.evaluate(()=>RORDER.includes('SX')));
ok('图鉴渲染出 SX 分组',await p.evaluate(()=>{
  document.getElementById('caveApp').classList.remove('on');
  document.getElementById('codexBtn').click();
  const grid=document.getElementById('grid');
  return [...grid.querySelectorAll('.secRare')].some(x=>x.textContent.includes('秘境·群口'));
}));

console.log('\n=== 第4条：无限蔓码已移除（用户用完） ===');
ok('MONEY码已从注册表删除',await p.evaluate(()=>REDEEM_CODES['JICHI2026MONEY']===undefined));
ok('输入旧MONEY码无效(蔓不变)',await p.evaluate(async()=>{
  save.man=0;persistNow();
  document.getElementById('mRule')&&document.getElementById('mRule').click();
  const inp=document.getElementById('redeemInput');if(!inp)return false;
  inp.value='JICHI2026MONEY';
  let toasted='';const ot=window.toast;window.toast=m=>{toasted=String(m)};
  document.getElementById('redeemBtn').click();
  window.toast=ot;
  await new Promise(r=>setTimeout(r,200));
  return save.man===0&&toasted.includes('无效');
}));

console.log('\n=== 第6条：照片黑名单机制 ===');
ok('IMG_BLACK 是 Set 且可判空',await p.evaluate(()=>IMG_BLACK instanceof Set&&!isBlackedImg('data:image/x;base64,abc')));
ok('hash 命中即拉黑',await p.evaluate(()=>{
  const src='data:image/jpeg;base64,TESTBLACK123';
  IMG_BLACK.add(String(hash(src)));
  const hit=isBlackedImg(src);
  IMG_BLACK.delete(String(hash(src)));
  return hit;
}));
ok('albumImgs 过滤拉黑图',await p.evaluate(()=>{
  // 构造一个临时卡，验证 IMG_VISIBLE 过滤
  const src='data:image/jpeg;base64,FILTERME456';
  const c={key:'actor:测试拉黑',type:'actor',data:['测试拉黑'],name:'测试拉黑',rare:'R'};
  OVR_DIRECT[c.key]=[src];
  IMG_BLACK.add(String(hash(src)));
  const al=albumImgs(c);
  delete OVR_DIRECT[c.key];IMG_BLACK.delete(String(hash(src)));
  return !al||!al.includes(src);
}));

console.log('\n=== 第7条：照片拖动取景 ===');
ok('openCrop 支持 dataURI 字符串入参',await p.evaluate(()=>{
  const s=String(openCrop);
  return s.includes("typeof file==='string'")&&s.includes('run(file)');
}));
ok('照片编辑器有"构图"按钮',await p.evaluate(()=>{
  const s=String(photoEditor);
  return s.includes('peCrop')&&s.includes('调整构图');
}));
ok('构图按钮绑定 openCrop',await p.evaluate(()=>String(photoEditor).includes('openCrop(src')));

console.log('\n=== 第8条：卡面滑动换照片不换人 ===');
ok('bindSwipe 检测卡面区跳过换人',await p.evaluate(()=>{
  const s=String(bindSwipe);
  return s.includes('.artStack,.sxStack')&&s.includes('!skipX');
}));
ok('detailSheet 仍绑 bindSwipe',await p.evaluate(()=>{
  // onLeft 换人逻辑还在
  const s=String(bindSwipe);
  return s.includes('onLeft')&&s.includes('onRight');
}));

console.log('\n=== 防退化 ===');
ok('水穴10包仍渲染',await p.evaluate(()=>{document.getElementById('caveEntry').click();return document.querySelectorAll('#cavGrid .cavPack').length===10}));
ok('SX卡11张含隐藏',await p.evaluate(()=>ALL.filter(c=>c.rare==='SX').length===11));
ok('全卡码仍有效',await p.evaluate(()=>REDEEM_CODES['JICHI2026ALL']==='__ALL__'));
ok('无页面错误',errs.length===0,errs.slice(0,3).join(';'));

console.log('\n=== 结果 '+pass+' PASS / '+fail+' FAIL ===');
await b.close();
process.exit(fail?1:0);
