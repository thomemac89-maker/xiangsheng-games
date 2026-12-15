import { chromium } from 'playwright';
import fs from 'fs';
const OUT='shots_v1294'; fs.mkdirSync(OUT,{recursive:true});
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
  page.on('pageerror',e=>{errs.push(String(e.message||e).slice(0,240)); allErrs.push(String(e.message||e).slice(0,240));});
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
/* 1. 水穴未抽完：隐藏款不暴露；裘英俊·高峰已移出常规九对 */
{
  const seed={seen:true,man:0,chu:5,packs:{classic:5},got:{},lv:1,exp:0,draws:0,ach:{},author10:false};
  const {ctx,page,errs}=await open(seed);
  await page.evaluate(()=>document.getElementById('caveEntry').click());
  await page.waitForTimeout(400);
  const a=await page.evaluate(()=>({
    pairList:PAIR_LIST.map(p=>({id:p.id,n:p.a+'·'+p.b,hid:!!p.hidden})),
    hid:PAIR_LIST.find(p=>p.hidden),
    explain:document.getElementById('caveApp').innerText,
    wrap:getComputedStyle(document.getElementById('pairSecWrap')).display
  }));
  const reg=a.pairList.filter(p=>!p.hid).map(p=>p.id+':'+p.n);
  ok('A1 常规九对就位（无裘英俊·高峰）',a.pairList.length===10&&a.pairList.filter(p=>p.hid).length===1&&JSON.stringify(reg)===JSON.stringify(['lx1:马志明·谢天顺','lx2:牛群·冯巩','lx3:奇志·大兵','lx4:卢鑫·玉浩','lx5:赵伟洲·杨少华','lx6:杨议·杨进明','lx7:张康·贾旭明','lx8:马军·盛伟','lx9:于宝林·冯宝华']),reg);
  ok('A2 隐藏款为裘英俊·高峰',a.hid&&a.hid.a==='裘英俊'&&a.hid.b==='高峰'&&a.hid.id==='lxH'&&a.hid.hidden===true,a.hid);
  ok('A3 未抽完水穴不显示裂穴也不泄名单',a.wrap==='none'&&!a.explain.includes('裘英俊')&&!a.explain.includes('马志明·谢天顺'),{wrap:a.wrap});
  ok('A4 场景无报错',errs.length===0,errs);
  await ctx.close();
}
/* 2. 水穴抽尽：九池 + 隐藏卡图/概率/说明 */
{
  const seed={seen:true,man:0,chu:5,packs:{classic:5},got:SX_GOT,lv:1,exp:0,draws:0,ach:{},author10:false};
  const {ctx,page,errs}=await open(seed);
  await page.evaluate(()=>document.getElementById('caveEntry').click());
  await page.waitForTimeout(400);
  const a=await page.evaluate(()=>{
    const hid=PAIR_LIST.find(p=>p.hidden);
    const hc=ALL.find(c=>c.key==='pair:lxH');
    const info=document.getElementById('caveApp').innerText;
    const hidRate=1-Math.pow(1-CAVE_HID_RATE,25);
    return {
      pools:[...document.querySelectorAll('#pairGrid .dpPool')].map(x=>({no:x.querySelector('.dpNo').textContent,open:x.querySelector('[data-open]')?.dataset.open||null,word:x.querySelector('.dpWord').textContent})),
      gridTxt:document.getElementById('pairGrid').innerText,
      hasHidPool:!!document.querySelector('#pairGrid [data-open="lxH"]'),
      hidCard:!!hc,hidHidden:hc&&hc.hidden,hideUntilOwned:hc&&hc.hideUntilOwned,
      full:pairFullImg(hid),halfA:pairHalfImg(hid,'a'),halfB:pairHalfImg(hid,'b'),
      hasConst:typeof PAIR_HID_IMG!=='undefined'&&PAIR_HID_IMG.startsWith('data:image/webp;base64,'),
      constLen:typeof PAIR_HID_IMG!=='undefined'?PAIR_HID_IMG.length:0,
      rate:hidRate,hidRateConst:PAIR_HID_RATE,
      info
    };
  });
  ok('B1 裂穴九池整齐且隐藏不占池',a.pools.length===9&&a.pools.every((p,i)=>p.open==='lx'+(i+1)&&p.no==='裂穴 · '+['壹','贰','叁','肆','伍','陆','柒','捌','玖'][i])&&!a.hasHidPool&&!a.gridTxt.includes('裘英俊')&&!a.gridTxt.includes('高峰'),a.pools);
  ok('B2 隐藏款整卡已入 ALL，图鉴未合璧前隐藏',a.hidCard&&a.hidHidden===true&&a.hideUntilOwned===true,{c:a.hidCard,h:a.hidHidden});
  ok('B3 隐藏款整卡用新合照：WebP 内嵌且不超过 32KB',a.hasConst&&a.full.startsWith('data:image/webp;base64,')&&a.constLen<44000,{len:a.constLen,head:a.full.slice(0,40)});
  ok('B4 隐藏款半卡仍用两人各自单人照',a.halfA.startsWith('data:')&&a.halfB.startsWith('data:')&&a.halfA!==a.halfB&&a.halfA!==a.full&&a.halfB!==a.full,{a:a.halfA.slice(0,30),b:a.halfB.slice(0,30)});
  ok('B5 隐藏爆率 0.87%/包（同群口隐藏卡）',Math.abs(a.rate-a.hidRateConst)<1e-12&&a.rate>0.0085&&a.rate<0.009,{r:a.rate});
  ok('B6 说明写明九对 + 隐藏 0.87%',/九对旧搭档/.test(a.info)&&/隐藏整卡/.test(a.info)&&/0\.87%/.test(a.info),a.info);
  await page.screenshot({path:OUT+'/cave_unlocked.png'});
  ok('B7 场景无报错',errs.length===0,errs);
  await ctx.close();
}
/* 3. 开任意裂穴包：Math.random=0 必中隐藏一影，得裘英俊（半卡），去换卡台换另一半合成 */
{
  const seed={seen:true,man:0,chu:5,packs:{classic:5},got:SX_GOT,lv:1,exp:0,draws:0,ach:{},author10:false,cloud:{code:'QATEST',on:true}};
  const {ctx,page,errs}=await open(seed);
  await page.evaluate(()=>{
    window.__calls=[];
    cloud.database.rpc=async(name,args)=>{
      window.__calls.push([name,args||{}]);
      if(name==='xs_pair_board_v1')return {data:[
        {id:205,dp:'lxH',half:'b',nick:'测试乙',tok:'HID666',at:new Date().toISOString()}
      ],error:null};
      if(name==='xs_pair_join_v1')return {data:{ok:true,dp:'lxH',partner_nick:'测试乙'},error:null};
      if(name==='xs_save_put')return {data:{code:'QATEST'},error:null};
      return {data:null,error:null};
    };
    Math.random=()=>0;
  });
  await page.evaluate(()=>document.getElementById('caveEntry').click());
  await page.waitForTimeout(400);
  await page.evaluate(()=>pairOpen('lx1'));
  await page.waitForTimeout(1600);
  const drop=await page.evaluate(()=>({
    half:save.half&&save.half.lxH||null,chu:save.chu,
    banner:document.getElementById('pairHalfBanner').innerText.replace(/\n/g,' '),
    bannerShow:getComputedStyle(document.getElementById('pairHalfBanner')).display,
    open:document.getElementById('openMask').classList.contains('on')
  }));
  ok('C1 任意裂穴包极低概率逢上隐藏一影（只出一半）',drop.half==='a'&&drop.chu===4&&/裘英俊/.test(drop.banner)&&/藏/.test(drop.banner)&&drop.bannerShow!=='none',drop);
  await page.screenshot({path:OUT+'/hidden_banner.png'});
  /* 强制随机也会抽到 H 变体卡/升级并弹窗，逐个关掉再继续 */
  for(let i=0;i<20;i++){
    const left=await page.evaluate(()=>{
      for(const id of ['hidOk','lvOk']){const b=document.getElementById(id);if(b&&b.offsetParent)b.click();}
      return ['hidDialog','lvDialog'].filter(id=>document.getElementById(id).classList.contains('on')).length;
    });
    if(!left)break;
    await page.waitForTimeout(180);
  }
  await page.waitForTimeout(250);
  await page.click('#phbGo'); await page.waitForTimeout(450);
  const halfPop=await page.evaluate(()=>({
    t:document.getElementById('dpT').textContent,sub:document.getElementById('dpSub').textContent,body:document.getElementById('dpBody').innerText.replace(/\n/g,' '),
    img:document.querySelector('#dpStage img')?.getAttribute('src')||''
  }));
  ok('C2 得隐藏一影弹层文案（未裂·藏，单人半卡照）',/未 裂 · 藏/.test(halfPop.t)&&/从没裂过穴/.test(halfPop.body)&&halfPop.img.startsWith('data:')&&halfPop.img!==await page.evaluate(()=>PAIR_HID_IMG),halfPop);
  await page.screenshot({path:OUT+'/hidden_half.png'});
  await page.click('#dpGoMerge'); await page.waitForTimeout(450);
  // 打开换卡台
  await page.evaluate(()=>pairBoardOpen());
  await page.waitForTimeout(600);
  const bd=await page.evaluate(()=>({t:document.getElementById('dpT').textContent,rows:[...document.querySelectorAll('.pbRow')].map(r=>({t:r.innerText.replace(/\n/g,' '),dis:r.querySelector('button').disabled,bt:r.querySelector('button').textContent}))}));
  ok('C3 隐藏挂单在换卡台显示「未裂·藏」且可换',/裂 穴 换 卡 台/.test(bd.t)&&bd.rows.length===1&&/未裂 · 藏/.test(bd.rows[0].t)&&/测试乙/.test(bd.rows[0].t)&&bd.rows[0].dis===false&&bd.rows[0].bt==='换',bd);
  await page.screenshot({path:OUT+'/hidden_board.png'});
  await page.locator('.pbRow button').click();
  await page.waitForTimeout(800);
  const done=await page.evaluate(()=>{
    const c=ALL.find(x=>x.key==='pair:lxH');
    return {
      got:save.got['pair:lxH']||0,half:save.half&&save.half.lxH||null,
      t:document.getElementById('dpT').textContent,
      img:document.querySelector('#dpStage img')?.getAttribute('src')||'',
      cover:coverImg(c)||'',
      txt:typeof cardText==='function'?cardText(c):null,
      gotKeys:Object.keys(save.got).filter(k=>k.startsWith('pair:'))
    };
  });
  ok('C4 凑齐两半合成隐藏整卡：用二人新合照入图鉴',done.got===1&&done.half===null&&/未 裂 已 成/.test(done.t)&&done.img===await page.evaluate(()=>PAIR_HID_IMG)&&done.cover===done.img&&done.txt&&/从未裂穴/.test(done.txt.tags.join(''))&&/从没裂过穴/.test(done.txt.desc),{got:done.got,t:done.t,img:done.img.slice(0,40),cover:done.cover.slice(0,40),tags:done.txt&&done.txt.tags});
  await page.screenshot({path:OUT+'/hidden_done.png'});
  ok('C5 场景无报错',errs.length===0,errs);
  await ctx.close();
}
await browser.close();
let fail=0;
for(const [n,c,e] of results){ if(!c)fail++; console.log((c?'PASS ':'FAIL ')+n+(c?'':' :: '+JSON.stringify(e))); }
console.log('TOTAL '+results.length+' FAIL '+fail);
if(fail)process.exit(1);
