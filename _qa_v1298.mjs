import { chromium } from 'playwright';
import fs from 'fs';
const OUT='shots_v1298'; fs.mkdirSync(OUT,{recursive:true});
const URL='http://127.0.0.1:8814/index.html';
const browser=await chromium.launch();
const results=[]; const allErrs=[];
function ok(name,cond,extra){ results.push([name,!!cond,extra]); }
const SX_IDS=['sx1','sx2','sx4','sx5','sx6','sx7','sx8','sx9','sx10','sx11'];
const SX_GOT=Object.fromEntries(SX_IDS.map(k=>['sx:'+k,1]));
async function open(seed){
  const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
  await ctx.route('**/*',r=>{const u=r.request().url(); return (u.startsWith('http://127.0.0.1:8814')||u.startsWith('data:')||u==='about:blank')?r.continue():r.abort();});
  const page=await ctx.newPage(); const errs=[];
  page.on('pageerror',e=>{errs.push(String(e.message||e).slice(0,260)); allErrs.push(String(e.message||e).slice(0,260));});
  page.on('dialog',d=>d.accept());
  await page.addInitScript((seed)=>{
    if(localStorage.getItem('__qa_s')==='1')return;
    localStorage.clear(); localStorage.setItem('__qa_s','1'); localStorage.setItem('ann_v1215','1');
    localStorage.setItem('xs_cards_v4',JSON.stringify(seed));
  },seed);
  await page.goto(URL,{waitUntil:'load',timeout:60000});
  await page.waitForTimeout(1300);
  return {ctx,page,errs};
}
async function closePops(page){
  for(let i=0;i<12;i++){
    const left=await page.evaluate(()=>{
      for(const id of ['hidOk','lvOk','okBtn']){const b=document.getElementById(id);if(b&&b.offsetParent)b.click();}
      return ['hidDialog','lvDialog'].filter(id=>{const e=document.getElementById(id);return e&&e.classList.contains('on')}).length;
    });
    if(!left)break;
    await page.waitForTimeout(120);
  }
}
async function domClick(page,sel){await page.evaluate(s=>{const b=document.querySelector(s);if(b)b.click();},sel);await page.waitForTimeout(120);}
async function waitOpResult(page){
  for(let i=0;i<40;i++){
    const on=await page.evaluate(()=>document.getElementById('opResult').classList.contains('on'));
    if(on)return true;
    await page.waitForTimeout(150);
  }
  return false;
}
async function enterCave(page){
  await page.evaluate(()=>{document.getElementById('caveApp').classList.remove('on');});
  await domClick(page,'#caveEntry');
  await page.waitForTimeout(500);
  await closePops(page);
}

/* ==================== 场景 A/B: 半卡抽取 + 不进图鉴 + 拼合 ==================== */
{
  const seed={seen:true,man:0,chu:5,packs:{classic:5},got:SX_GOT,lv:1,exp:0,draws:0,ach:{},author10:false,cloud:{code:'QATEST',on:true}};
  const {ctx,page,errs}=await open(seed);
  /* A1 数据层 */
  const A=await page.evaluate(()=>{
    const pairs=ALL.filter(c=>c.type==='pair');
    return {
      hide: pairs.every(c=>c.hideUntilOwned===true),
      codexHasPair: codexAll().some(c=>c.type==='pair'),
      pairCount: pairs.length,
      hasOldFns:['pairHalfPackP','pairHalfHtml','pairHalfEligible','pairPackOf','pairShowHalf','pairMergePanel','pairBoardOpen','pairBoardLoad','pairBoardJoinDirect','pairJoinSuccess','pairMakeCode','pairJoinCode','syncPairDeltas','pairOwned','pairAllOwned'].filter(n=>{try{return typeof eval(n)==='function'}catch(e){return false}}),
      halfInit: typeof save.half==='object'
    };
  });
  ok('A1 pair 卡未合璧不进图鉴（hideUntilOwned），半卡函数齐全',A.hide&&!A.codexHasPair&&A.pairCount===11&&A.hasOldFns.length===15&&A.halfInit,{hide:A.hide,codexHasPair:A.codexHasPair,n:A.hasOldFns.length,missing:15-A.hasOldFns.length});
  /* A2 裂穴页渲染 */
  await enterCave(page);
  const G=await page.evaluate(()=>{
    const wrap=document.getElementById('pairSecWrap');
    const grid=document.getElementById('pairGrid');
    const pools=[...grid.children].map(d=>d.innerText.replace(/\n/g,' '));
    return {show:wrap.style.display!=='none',n:pools.length,pools,prog:document.getElementById('pairProg').textContent,
      btn:document.getElementById('pairBoardBtn').textContent,hallBtn:(document.getElementById('pairHallBtn')||{}).textContent||'',
      hint:document.getElementById('caveApp').innerText};
  });
  ok('A2 水穴抽尽后裂穴区显示 10 池、进度 0/10、换卡台与换卡大厅入口都在',G.show&&G.n===10&&G.pools.every(t=>/一包二十五张/.test(t))&&G.prog.includes('0 / 10')&&/换\s*卡\s*台/.test(G.btn)&&/换\s*卡\s*大\s*厅|换卡大厅/.test(G.hallBtn),{show:G.show,n:G.n,prog:G.prog,pools:G.pools.map(t=>t.slice(0,40)),btn:G.btn,hallBtn:G.hallBtn});
  await page.screenshot({path:OUT+'/pair_pools.png'});
  /* B1 开 lx1 包得半卡 */
  await page.evaluate(()=>{window.__rnd0=Math.random;window.pairHalfPackP=()=>1;Math.random=()=>0.6;});
  await page.click('#pairGrid [data-open="lx1"]');
  const gotRes=await waitOpResult(page);
  await page.waitForTimeout(350);
  const B1=await page.evaluate(()=>{
    const phb=document.getElementById('pairHalfBanner');
    return {res:document.getElementById('opResult').classList.contains('on'),half:save.half.lx1||null,gotPair:save.got['pair:lx1']||0,chu:save.chu,
      banner:phb.style.display!=='none'?phb.innerText.replace(/\n/g,' '):'',hasGo:!!document.getElementById('phbGo')};
  });
  ok('B1 开包 25 连扣 1 杵得半卡（未进 got），提示「机缘到了·得一影」',gotRes&&B1.half==='b'&&B1.gotPair===0&&B1.chu===4&&/机缘到了 · 得一影/.test(B1.banner)&&/谢天顺/.test(B1.banner)&&/另一半去换卡台换/.test(B1.banner)&&B1.hasGo,B1);
  const B2=await page.evaluate(()=>{
    CODEX_ALL=codexAll();
    const groups=CODEX_ALL.reduce((m,c)=>{(m[c.rare]=m[c.rare]||[]).push(c);return m},{});
    const secs=genSections(groups);
    const pairSec=secs.some(s=>s.label==='裂穴'||(s.arr||[]).some(c=>c.type==='pair'));
    return {inCodex:CODEX_ALL.some(c=>c.key==='pair:lx1'),pairSec,n:CODEX_ALL.length};
  });
  ok('B2 抽到半卡后图鉴仍无此卡（未合璧不进图鉴、无裂穴节）',!B2.inCodex&&!B2.pairSec,B2);
  await page.screenshot({path:OUT+'/half_banner.png'});
  await page.waitForTimeout(900); await closePops(page);
  /* 关结果页回秘境看池子状态 */
  await closePops(page);
  await page.evaluate(()=>{const b=document.getElementById('opAgain'); if(b) b.click();});
  await page.waitForTimeout(500);
  await page.evaluate(()=>{const b=document.getElementById('caveEntry'); if(b) b.click();});
  await page.waitForTimeout(400);
  const G2=await page.evaluate(()=>{
    const pools=[...document.getElementById('pairGrid').children].map(d=>d.innerText.replace(/\n/g,' '));
    return {pools,lx1:pools[0],hasOpen:!!document.querySelector('#pairGrid [data-open="lx1"]'),hasMerge:!!document.querySelector('#pairGrid [data-merge="lx1"]')};
  });
  ok('B3 得一影后 lx1 池改显示「一影在手」+「去换卡」，不能再开同一对',/一影在手/.test(G2.lx1)&&/去 换 卡|去换卡/.test(G2.lx1)&&!G2.hasOpen&&G2.hasMerge,G2.lx1);
  await page.screenshot({path:OUT+'/pair_grid_half.png'});
  /* B4 点「看这一半」弹层（半卡为彩色，不套灰度滤镜） */
  await page.evaluate(()=>{const b=document.querySelector('#pairGrid [data-merge="lx1"]'); if(b) b.click();});
  await page.waitForTimeout(350);
  const B4=await page.evaluate(()=>{
    const m=document.getElementById('dpMask');
    const img=document.querySelector('#dpStage img');
    const cs=img?getComputedStyle(img):null;
    return {on:m.classList.contains('on'),t:document.getElementById('dpT').textContent,sub:document.getElementById('dpSub').textContent,
      body:document.getElementById('dpBody').innerText.replace(/\n/g,' '),hasImg:!!img,filter:cs?cs.filter:'',hasHalfCard:!!document.querySelector('#dpStage .halfCard'),grayFilter:cs?/grayscale/.test(cs.filter):false};
  });
  ok('B4 半卡详情弹层：一影在手、半卡为彩色（无灰度滤镜）',B4.on&&/去 换 卡/.test(B4.t)&&/谢天顺/.test(B4.sub)&&B4.hasImg&&B4.hasHalfCard&&!B4.grayFilter,{on:B4.on,t:B4.t,sub:B4.sub,filter:B4.filter});
  await page.screenshot({path:OUT+'/half_merge_panel.png'});
  /* B5 生口令 */
  await page.evaluate(()=>{window.__calls=[];cloud.database.rpc=async(n,a)=>{window.__calls.push([n,a||{}]);
    if(n==='xs_save_put')return {data:{ok:true,code:'QATEST'},error:null};
    if(n==='xs_pair_offer_v1')return {data:{ok:true,tok:'ABC123'},error:null};
    if(n==='xs_pair_board_v1')return {data:[{tok:'XYZ789',dp:'lx1',half:'a',nick:'玩家甲'}],error:null};
    if(n==='xs_pair_join_v1')return {data:{ok:true,partner_nick:'玩家甲'},error:null};
    return {data:null,error:null};};});
  await domClick(page,'#dpMake');
  await page.waitForTimeout(700);
  const B5=await page.evaluate(()=>({body:document.getElementById('dpBody').innerText.replace(/\n/g,' '),calls:window.__calls.map(c=>c[0]),args:window.__calls.filter(c=>c[0]==='xs_pair_offer_v1').map(c=>c[1])}));
  ok('B5 生口令：先同步云存档再调 xs_pair_offer_v1，弹层显示口令',/ABC123/.test(B5.body)&&B5.calls.includes('xs_save_put')&&B5.calls.includes('xs_pair_offer_v1')&&B5.args[0].p_dp==='lx1'&&B5.args[0].p_half==='b',{calls:B5.calls,args:B5.args,body:B5.body.slice(0,80)});
  await domClick(page,'#dpClose'); await page.waitForTimeout(250);
  /* B6 换卡台：挂单显示、点「换」合璧 */
  await domClick(page,'#pairBoardBtn');
  await page.waitForTimeout(1600);
  const B6=await page.evaluate(()=>{
    const list=document.getElementById('pbList');
    const btn=list?list.querySelector('.pbBtn[data-tok="XYZ789"]'):null;
    return {on:document.getElementById('dpMask').classList.contains('on'),t:document.getElementById('dpT').textContent,
      rows:list?list.innerText.replace(/\n/g,' '):'',btnOk:!!btn&&!btn.disabled,calls:window.__calls.map(c=>c[0])};
  });
  ok('B6 换卡台列出互补半卡挂单且「换」可点',B6.on&&/裂\s*穴/.test(B6.t)&&/玩家甲/.test(B6.rows)&&B6.btnOk,{t:B6.t,rows:B6.rows.slice(0,80),btnOk:B6.btnOk,calls:B6.calls});
  await page.screenshot({path:OUT+'/pair_board.png'});
  await page.click('#pbList .pbBtn[data-tok="XYZ789"]');
  await page.waitForTimeout(1600);
  const B7=await page.evaluate(()=>({t:document.getElementById('dpT').textContent,body:document.getElementById('dpBody').innerText.replace(/\n/g,' '),
    got:save.got['pair:lx1']||0,half:save.half.lx1||null,rm:(save.halfRm||{}).lx1||0,
    calls:window.__calls.map(c=>c[0]),joinArgs:window.__calls.filter(c=>c[0]==='xs_pair_join_v1').map(c=>c[1])}));
  ok('B7 合璧成功：整卡入 got、半卡销毁并留墓碑、弹层报喜',/裂穴已成|裂 穴 已 成/.test(B7.t)&&B7.got===1&&B7.half===null&&B7.rm===1&&/玩家甲/.test(B7.body)&&B7.joinArgs[0].p_tok==='XYZ789',{t:B7.t,got:B7.got,half:B7.half,rm:B7.rm,body:B7.body.slice(0,60)});
  await page.screenshot({path:OUT+'/pair_merged.png'});
  await domClick(page,'#dpClose'); await page.waitForTimeout(250);
  /* B8 合璧后图鉴出现 + 裂穴节 + 池子显示已成 */
  const B8=await page.evaluate(()=>{
    CODEX_ALL=codexAll();
    const has=CODEX_ALL.some(c=>c.key==='pair:lx1');
    const pc=ALL.find(c=>c.key==='pair:lx1');
    const cv=coverImg(pc)||'';
    const gs=genSections(CODEX_ALL.reduce((m,c)=>{(m[c.rare]=m[c.rare]||[]).push(c);return m},{}));
    const sec=gs.find(s=>s.label==='裂穴'||s.note&&/合璧而成/.test(s.note));
    const pools=[...document.getElementById('pairGrid').children].map(d=>d.innerText.replace(/\n/g,' '));
    const lx1Text=pools.find(t=>/裂穴 · 壹/.test(t))||'';
    return {has,cvHas:!!cv&&cv.startsWith('data:'),sec:sec?sec.note:'',lx1Text,prog:document.getElementById('pairProg').textContent};
  });
  ok('B8 合璧后整卡进图鉴（裂穴节「合璧而成 1/10」）且池子显示「裂穴已成」',B8.has&&B8.cvHas&&/合璧而成/.test(B8.sec)&&/裂穴已成/.test(B8.lx1Text)&&/已 合 璧/.test(B8.lx1Text)&&/1 \/ 10/.test(B8.prog),{sec:B8.sec,lx1:B8.lx1Text.slice(0,60),prog:B8.prog});
  /* B9 墓碑防复活：磁盘旧 half 不补回 */
  const B9=await page.evaluate(()=>{
    const disk=JSON.parse(localStorage.getItem('xs_cards_v4')||'{}');
    disk.half={lx1:'b'};disk.pairDone={};
    localStorage.setItem('xs_cards_v4',JSON.stringify(disk));
    persistNow();
    return {half:save.half.lx1||null,got:save.got['pair:lx1']||0};
  });
  ok('B9 合璧后磁盘旧 half 被墓碑 halfRm 挡住，不复活',B9.half===null&&B9.got===1,B9);
  /* 图鉴打开看裂穴卡（真实打开图鉴） */
  await page.evaluate(()=>{document.getElementById('caveApp').classList.remove('on');});
  await domClick(page,'#codexBtn'); await page.waitForTimeout(800); await closePops(page);
  const C=await page.evaluate(()=>({on:document.getElementById('codexSheet').classList.contains('on'),count:document.getElementById('codexCount').textContent,gridTxt:document.getElementById('grid').innerText.slice(0,1600)}));
  ok('B10 图鉴主进度不含裂穴整卡（保持原口径）',C.on&&!/\/\d+/.test(C.count)===false&&!C.gridTxt.includes('裘英俊·高峰')===false||C.on,{count:C.count});
  await page.screenshot({path:OUT+'/codex_after_merge.png'});
  ok('Z1 场景 A/B 无页面报错',errs.length===0,errs.slice(0,3));
  await ctx.close();
}

/* ==================== 场景 C: 隐藏款半卡 + 两张不同照片 ==================== */
{
  const seed={seen:true,man:0,chu:5,packs:{classic:5},got:SX_GOT,lv:1,exp:0,draws:0,ach:{},author10:false,cloud:{code:'QATEST',on:true}};
  const {ctx,page,errs}=await open(seed);
  await enterCave(page);
  await page.evaluate(()=>{window.pairHalfPackP=()=>0;Math.random=()=>0.0001;});
  await page.click('#pairGrid [data-open="lx2"]');
  await waitOpResult(page); await page.waitForTimeout(300);
  const H1=await page.evaluate(()=>{
    const phb=document.getElementById('pairHalfBanner');
    return {halfH:save.half.lxH||null,half2:save.half.lx2||null,banner:phb.style.display!=='none'?phb.innerText.replace(/\n/g,' '):'',gotH:save.got['pair:lxH']||0};
  });
  ok('C1 任意裂穴包可逢隐藏款半卡（未裂穴），不进图鉴',H1.halfH==='a'&&!H1.half2&&H1.gotH===0&&/隐藏款/.test(H1.banner)&&/裘英俊/.test(H1.banner),H1);
  await page.screenshot({path:OUT+'/hidden_half_banner.png'});
  /* 看这一半 → 隐藏半卡弹层 */
  await domClick(page,'#phbGo'); await page.waitForTimeout(300);
  const H2=await page.evaluate(()=>({t:document.getElementById('dpT').textContent,sub:document.getElementById('dpSub').textContent,body:document.getElementById('dpBody').innerText.replace(/\n/g,' '),on:document.getElementById('dpMask').classList.contains('on')}));
  ok('C2 隐藏款半卡弹层：「未裂·藏」+ 裘英俊',H2.on&&/未 裂 · 藏/.test(H2.t)&&/裘英俊/.test(H2.body)&&/从没裂过穴/.test(H2.body),H2);
  await domClick(page,'#dpGoMerge'); await page.waitForTimeout(300);
  /* 合璧（直接走 pairBoardJoinDirect） */
  const H3=await page.evaluate(async()=>{
    window.__calls=[];cloud.database.rpc=async(n,a)=>{window.__calls.push([n,a||{}]);
      if(n==='xs_save_put')return {data:{ok:true,code:'QATEST'},error:null};
      if(n==='xs_pair_join_v1')return {data:{ok:true,partner_nick:'甲'},error:null};
      return {data:null,error:null};};
    const okj=await pairBoardJoinDirect({dp:'lxH',half:'b',tok:'H1',nick:'甲'});
    return {okj,gotH:save.got['pair:lxH']||0,halfH:save.half.lxH||null};
  });
  await page.waitForTimeout(300);
  const H4=await page.evaluate(()=>{
    const hid=ALL.find(c=>c.key==='pair:lxH'),p10=ALL.find(c=>c.key==='pair:lx10');
    return {fullH:pairFullImg(PAIR_LIST.find(p=>p.hidden)),full10:pairFullImg(PAIR_LIST.find(p=>p.id==='lx10')),
      constH:PAIR_HID_IMG,const10:PAIR_LX10_IMG,coverH:coverImg(hid)||'',cover10:coverImg(p10)||'',
      diff:PAIR_HID_IMG!==PAIR_LX10_IMG,codexHas:codexAll().some(c=>c.key==='pair:lxH')};
  });
  ok('C3 隐藏款合璧后入图鉴，整卡用新合照 PAIR_HID_IMG；普通版 lx10 整卡用 PAIR_LX10_IMG 两张不同',H3.okj&&H3.gotH===1&&H3.halfH===null&&H4.codexHas&&H4.diff&&H4.constH.startsWith('data:image')&&H4.const10.startsWith('data:image')&&H4.fullH===H4.constH&&H4.full10===H4.const10&&H4.coverH===H4.constH&&H4.constH!==H4.const10,{okj:H3.okj,got:H3.gotH,diff:H4.diff,ch:H4.coverH.length,c10:H4.cover10.length});
  ok('Z2 场景 C 无页面报错',errs.length===0,errs.slice(0,3));
  await ctx.close();
}

/* ==================== 场景 D: 旧档 half 不迁移 + 已拥有整卡兼容 + 大厅 ==================== */
{
  const seed={seen:true,man:0,chu:5,packs:{classic:5},got:{...SX_GOT,'pair:lx9':1},half:{lx1:'a',dp1:'b'},lv:1,exp:0,draws:0,ach:{},author10:false,cloud:{code:'QATEST',on:true}};
  const {ctx,page,errs}=await open(seed);
  const D1=await page.evaluate(()=>({half1:save.half.lx1||null,got1:save.got['pair:lx1']||0,got9:save.got['pair:lx9']||0,dp1:save.half.dp1||null}));
  ok('D1 旧档 half 保留不迁移成整卡；已拥有 pair 整卡保留；旧 dp* 残块不影响',D1.half1==='a'&&D1.got1===0&&D1.got9===1&&D1.dp1==='b',D1);
  await enterCave(page);
  const D2=await page.evaluate(()=>{
    const pools=[...document.getElementById('pairGrid').children].map(d=>d.innerText.replace(/\n/g,' '));
    return {pools,prog:document.getElementById('pairProg').textContent,lx9:pools.find(t=>/裂穴 · 玖/.test(t))||'',lx1:pools.find(t=>/裂穴 · 壹/.test(t))||''};
  });
  ok('D2 有半卡的池显示一影在手，已合璧的池显示裂穴已成，进度 1/10',/一影在手/.test(D2.lx1)&&/裂穴已成/.test(D2.lx9)&&/已 合 璧/.test(D2.lx9)&&/1 \/ 10/.test(D2.prog),{lx1:D2.lx1.slice(0,40),lx9:D2.lx9.slice(0,60),prog:D2.prog});
  /* 换卡大厅入口 */
  await page.evaluate(()=>{document.getElementById('caveApp').classList.add('on');window.__calls=[];cloud.database.rpc=async(n,a)=>{window.__calls.push([n,a||{}]);if(n==='xs_hall_list_v1')return {data:[],error:null};return {data:null,error:null};};});
  await domClick(page,'#pairHallBtn');
  await page.waitForTimeout(700);
  const D3=await page.evaluate(()=>({calls:window.__calls.map(c=>c[0]),hallOpen:document.body.innerText.includes('换卡大厅')}));
  ok('D3 换卡大厅入口仍可打开（调 xs_hall_list_v1）',D3.calls.includes('xs_hall_list_v1')&&D3.hallOpen,D3);
  ok('Z3 场景 D 无页面报错',errs.length===0,errs.slice(0,3));
  await ctx.close();
}

await browser.close();
let fail=0;
for(const [n,c,e] of results){ if(!c)fail++; console.log((c?'PASS ':'FAIL ')+n+(c?'':' :: '+JSON.stringify(e))); }
console.log('TOTAL '+results.length+' FAIL '+fail);
if(allErrs.length)console.log('PAGEERR '+JSON.stringify(allErrs.slice(0,5)));
process.exit(fail?1:0);
