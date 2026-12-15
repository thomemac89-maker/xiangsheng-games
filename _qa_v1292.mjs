import { chromium } from 'playwright';
import fs from 'fs';
const OUT='shots_v1292'; fs.mkdirSync(OUT,{recursive:true});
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
/* 1. 未抽完水穴：单景抽到即消失、裂穴未显示/不可开、旧对台下线 */
{
  const seed={seen:true,man:0,chu:5,packs:{classic:5},got:{'sx:sx1':1,'pair:dp6':1},half:{dp6:'a'},lv:1,exp:0,draws:0,ach:{},author10:false};
  const {ctx,page,errs}=await open(seed);
  await page.evaluate(()=>document.getElementById('caveEntry').click());
  await page.waitForTimeout(400);
  const a=await page.evaluate(()=>({
    cleared:caveCleared(),
    packs:[...document.querySelectorAll('#cavGrid .cavPack')].map(x=>({nm:x.querySelector('.cpNm').textContent,open:x.querySelector('[data-cave]')?.dataset.cave})),
    wrap:getComputedStyle(document.getElementById('pairSecWrap')).display,
    gridHtml:document.getElementById('pairGrid').innerHTML,
    pairList:PAIR_LIST.map(p=>p.id+':'+p.a+'·'+p.b),
    hasOld:!!ALL.find(c=>c.key==='pair:dp6'),
    hasNew:!!ALL.find(c=>c.key==='pair:lx1'),
    btnTxt:document.getElementById('pairBoardBtn').textContent,
    explain:document.getElementById('caveApp').innerText
  }));
  ok('A1 抽到的水穴秘境消失，剩 9 包',a.cleared===false&&a.packs.length===9&&!a.packs.some(p=>p.open==='sx1'),a.packs);
  ok('A2 水穴未抽完裂穴区块隐藏且名单未渲染',a.wrap==='none'&&a.gridHtml===''&&!a.explain.includes('马志明·谢天顺'),{wrap:a.wrap,html:a.gridHtml.slice(0,80)});
  ok('A3 旧对台下线、新裂穴十对就位',a.hasOld===false&&a.hasNew===true&&JSON.stringify(a.pairList)===JSON.stringify(['lx1:马志明·谢天顺','lx2:裘英俊·高峰','lx3:牛群·冯巩','lx4:奇志·大兵','lx5:卢鑫·玉浩','lx6:赵伟洲·杨少华','lx7:杨议·杨进明','lx8:张康·贾旭明','lx9:马军·盛伟','lx10:于宝林·冯宝华']),a.pairList);
  ok('A4 换卡台按钮已改裂穴文案',/裂 穴 换 卡 台/.test(a.btnTxt),a.btnTxt);
  /* 未解锁时强行调用 pairOpen 应被拦下 */
  const blocked=await page.evaluate(()=>{pairOpen('lx1');return {open:document.getElementById('openMask').classList.contains('on'),toast:document.getElementById('toast').textContent};});
  ok('A5 未抽完水穴不能开裂穴包',blocked.open===false&&/水穴十景抽尽后/.test(blocked.toast),blocked);
  await page.screenshot({path:OUT+'/cave_locked.png'});
  ok('A6 场景无报错',errs.length===0,errs);
  await ctx.close();
}
/* 2. 水穴十景抽尽：水穴包区隐藏、裂穴秘境显示 10 池 */
{
  const seed={seen:true,man:0,chu:5,packs:{classic:5},got:SX_GOT,lv:1,exp:0,draws:0,ach:{},author10:false};
  const {ctx,page,errs}=await open(seed);
  await page.evaluate(()=>document.getElementById('caveEntry').click());
  await page.waitForTimeout(400);
  const a=await page.evaluate(()=>({
    cleared:caveCleared(),
    gridDisp:getComputedStyle(document.getElementById('cavGrid')).display,
    secDisp:getComputedStyle(document.getElementById('cavSecTitle')).display,
    wrapDisp:getComputedStyle(document.getElementById('pairSecWrap')).display,
    pools:[...document.querySelectorAll('#pairGrid .dpPool')].map(x=>({no:x.querySelector('.dpNo').textContent,open:x.querySelector('[data-open]')?.dataset.open||null,word:x.querySelector('.dpWord').textContent})),
    p0:pairHalfPackP(0),p14:pairHalfPackP(14),p15:pairHalfPackP(15),p30:pairHalfPackP(30),
    e0:1-Math.pow(1-CAVE_SX_BASE,25),e15:1-Math.pow(1-(CAVE_SX_BASE+CAVE_SX_STEP),25),e30:1-Math.pow(1-CAVE_SX_CAP,25),
    hid:PAIR_LIST.some(p=>p.hidden),
    hasSx3:!!ALL.find(c=>c.key==='sx:sx3')
  }));
  ok('B1 水穴十景抽尽后水穴卡包区消失',a.cleared===true&&a.gridDisp==='none'&&a.secDisp==='none',{g:a.gridDisp,s:a.secDisp});
  ok('B2 裂穴秘境显示且十个池整齐',a.wrapDisp!=='none'&&a.pools.length===10&&a.pools.every((p,i)=>p.open==='lx'+(i+1)&&p.no==='裂穴 · '+['壹','贰','叁','肆','伍','陆','柒','捌','玖','拾'][i]),a.pools);
  ok('B3 半卡概率与水穴群口 SX 同档',Math.abs(a.p0-a.e0)<1e-9&&Math.abs(a.p15-a.e15)<1e-9&&Math.abs(a.p30-a.e30)<1e-9&&a.p0>0.035&&a.p0<0.038&&a.p14<a.p15,a);
  ok('B4 裂穴无隐藏档（设定十对）',a.hid===false&&a.hasSx3===true,a.hid);
  await page.screenshot({path:OUT+'/cave_unlocked.png'});
  const domTxt=await page.evaluate(()=>document.getElementById('pairSecWrap').innerText);
  ok('B5 裂穴说明与换卡台文案就位',/裂 穴 秘 境/.test(domTxt)&&/裂穴换卡台/.test(domTxt.replace(/\s/g,'')),domTxt);
  ok('B6 场景无报错',errs.length===0,errs);
  await ctx.close();
}
/* 3. 已持半卡：只能换另一半才能得整卡（换卡台 mock） */
{
  const seed={seen:true,man:0,chu:5,packs:{classic:5},got:SX_GOT,half:{lx2:'a',lx4:'b'},pairUsed:{lx2:'a',lx4:'b'},lv:1,exp:0,draws:0,ach:{},author10:false,cloud:{code:'QATEST',on:true}};
  const {ctx,page,errs}=await open(seed);
  await page.evaluate(()=>{
    window.__calls=[];
    cloud.database.rpc=async(name,args)=>{
      window.__calls.push([name,args||{}]);
      if(name==='xs_pair_board_v1')return {data:[
        {id:105,dp:'lx2',half:'a',nick:'自己',tok:'OWN111',at:new Date().toISOString()},
        {id:104,dp:'lx2',half:'b',nick:'测试甲',tok:'AAA222',at:new Date().toISOString()},
        {id:103,dp:'lx3',half:'a',nick:'测试丙',tok:'CCC333',at:new Date().toISOString()},
        {id:102,dp:'dp6',half:'a',nick:'旧对台残留',tok:'OLD999',at:new Date().toISOString()}
      ],error:null};
      if(name==='xs_pair_offer_v1')return {data:{ok:false,reason:'测试不挂单'},error:null};
      if(name==='xs_pair_join_v1')return {data:{ok:true,dp:args&&args.p_tok==='AAA222'?'lx2':'lx2',partner_nick:'测试甲'},error:null};
      if(name==='xs_save_put')return {data:{code:'QATEST'},error:null};
      return {data:null,error:null};
    };
  });
  await page.evaluate(()=>document.getElementById('caveEntry').click());
  await page.waitForTimeout(400);
  const grid=await page.evaluate(()=>{
    const cells=[...document.querySelectorAll('#pairGrid .dpPool')];
    const c2=cells[1],c4=cells[3];
    return {c2word:c2.querySelector('.dpWord').textContent,c2merge:!!c2.querySelector('[data-merge="lx2"]'),c2open:!!c2.querySelector('[data-open="lx2"]'),c4word:c4.querySelector('.dpWord').textContent,c4merge:!!c4.querySelector('[data-merge="lx4"]')};
  });
  ok('C1 已得半卡的池不再开包，只给去换卡',grid.c2merge===true&&grid.c2open===false&&grid.c2word==='一影在手'&&grid.c4merge===true,grid);
  await page.click('#pairBoardBtn'); await page.waitForTimeout(600);
  const bd=await page.evaluate(()=>({t:document.getElementById('dpT').textContent,tip:document.getElementById('pbTip').textContent,rows:[...document.querySelectorAll('.pbRow')].map(r=>({t:r.innerText.replace(/\n/g,' '),dis:r.querySelector('button').disabled,bt:r.querySelector('button').textContent}))}));
  ok('C2 裂穴换卡台列挂单、过滤旧对台残留',/裂 穴 换 卡 台/.test(bd.t)&&bd.rows.length===3&&bd.rows.some(r=>/测试甲/.test(r.t)&&r.dis===false&&r.bt==='换')&&!bd.rows.some(r=>/旧对台残留/.test(r.t))&&bd.rows.some(r=>/同一半/.test(r.bt)&&r.dis===true)&&bd.rows.some(r=>/缺半卡/.test(r.bt)&&r.dis===true),bd);
  await page.screenshot({path:OUT+'/lx_board.png'});
  /* 点测试甲的「换」 */
  const idx=await page.evaluate(()=>[...document.querySelectorAll('.pbRow')].findIndex(r=>r.innerText.includes('测试甲')));
  await page.locator('.pbRow').nth(idx).locator('button').click();
  await page.waitForTimeout(700);
  const after=await page.evaluate(()=>({
    got:save.got['pair:lx2']||0,half:save.half&&save.half.lx2||null,rm:save.halfRm&&save.halfRm.lx2||0,
    t:document.getElementById('dpT').textContent,body:document.getElementById('dpBody').innerText,
    fullName:ALL.find(c=>c.key==='pair:lx2').name,
    img:document.querySelector('#dpStage img')?.getAttribute('src')||'',
    calls:window.__calls.filter(c=>c[0]==='xs_pair_join_v1').map(c=>c[1].p_tok)
  }));
  ok('C3 换到另一半合成整卡并入图鉴',after.got===1&&after.half===null&&after.rm===1&&/裂 穴 已 成/.test(after.t)&&/测试甲/.test(after.body)&&after.fullName==='裘英俊·高峰'&&after.img.length>10&&after.calls[0]==='AAA222',after);
  await page.screenshot({path:OUT+'/lx_board_done.png'});
  ok('C4 场景无报错',errs.length===0,errs);
  await ctx.close();
}
await browser.close();
let fail=0;
for(const [n,c,e] of results){ if(!c)fail++; console.log((c?'PASS ':'FAIL ')+n+(c?'':' :: '+JSON.stringify(e))); }
console.log('TOTAL '+results.length+' FAIL '+fail);
if(fail)process.exit(1);
