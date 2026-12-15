import { chromium } from 'playwright';
import fs from 'fs';
const OUT='shots_v1291'; fs.mkdirSync(OUT,{recursive:true});
const URL='http://127.0.0.1:8814/index.html';
const browser=await chromium.launch();
const results=[]; let errsAll=[];
function ok(name,cond,extra){ results.push([name,!!cond,extra]); }
async function open(seed){
  const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
  await ctx.route('**/*',r=>{const u=r.request().url(); return (u.startsWith('http://127.0.0.1:8814')||u.startsWith('data:')||u==='about:blank')?r.continue():r.abort();});
  const page=await ctx.newPage(); const errs=[];
  page.on('pageerror',e=>errs.push(String(e.message||e).slice(0,240)));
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
/* 1. 作者手记隐藏/展开/记忆 */
{
  const seed={seen:true,man:0,chu:5,packs:{classic:5},got:{},lv:1,exp:0,draws:0,ach:{},author10:false};
  const {ctx,page,errs}=await open(seed);
  const a=await page.evaluate(()=>({on:document.getElementById('authorNote').classList.contains('on'),off:document.getElementById('authorNote').classList.contains('anOff'),txt:document.getElementById('anToggle').textContent,track:getComputedStyle(document.getElementById('anTrack')).display}));
  ok('E1 作者手记默认显示且按钮为隐藏',a.on&&!a.off&&a.txt==='隐藏'&&a.track!=='none',a);
  await page.click('#anToggle'); await page.waitForTimeout(200);
  const b=await page.evaluate(()=>({off:document.getElementById('authorNote').classList.contains('anOff'),txt:document.getElementById('anToggle').textContent,track:getComputedStyle(document.getElementById('anTrack')).display,ls:localStorage.getItem('xs_an_hide'),h:document.getElementById('authorNote').getBoundingClientRect().height}));
  ok('E2 点击后收起且记住偏好',b.off&&b.txt==='展开'&&b.track==='none'&&b.ls==='1'&&b.h<b.h+1,{...b});
  await page.screenshot({path:OUT+'/author_hidden.png'});
  await page.reload({waitUntil:'load'}); await page.waitForTimeout(900);
  const c=await page.evaluate(()=>({off:document.getElementById('authorNote').classList.contains('anOff'),txt:document.getElementById('anToggle').textContent}));
  ok('E3 刷新后保持隐藏',c.off&&c.txt==='展开',c);
  await page.click('#anToggle'); await page.waitForTimeout(200);
  const d=await page.evaluate(()=>({off:document.getElementById('authorNote').classList.contains('anOff'),txt:document.getElementById('anToggle').textContent,track:getComputedStyle(document.getElementById('anTrack')).display,ls:localStorage.getItem('xs_an_hide')}));
  ok('E4 再点展开恢复',!d.off&&d.txt==='隐藏'&&d.track!=='none'&&d.ls==='0',d);
  ok('E5 手记场景无报错',errs.length===0,errs);
  await ctx.close();
}
/* 2. 对台爆率 = 群口 SX */
{
  const seed={seen:true,man:0,chu:5,packs:{classic:5},got:{},lv:1,exp:0,draws:0,ach:{},author10:false};
  const {ctx,page,errs}=await open(seed);
  const p=await page.evaluate(()=>({p0:pairHalfPackP(0),p14:pairHalfPackP(14),p15:pairHalfPackP(15),p30:pairHalfPackP(30),hid:PAIR_HID_RATE,exp0:1-Math.pow(1-CAVE_SX_BASE,25),exp15:1-Math.pow(1-(CAVE_SX_BASE+CAVE_SX_STEP),25),expHid:1-Math.pow(1-CAVE_HID_RATE,25),cap:1-Math.pow(1-CAVE_SX_CAP,25)}));
  ok('F1 普通半卡=群口SX每包率(3.7%起)',Math.abs(p.p0-p.exp0)<1e-9&&p.p0>0.035&&p.p0<0.038&&Math.abs(p.p15-p.exp15)<1e-9&&p.p14<p.p15&&Math.abs(p.p30-p.cap)<1e-9,p);
  ok('F2 隐藏档半卡=群口H级每包率(约0.87%)',Math.abs(p.hid-p.expHid)<1e-9&&p.hid>0.008&&p.hid<0.0095,p);
  ok('F3 概率场景无报错',errs.length===0,errs);
  await ctx.close();
}
/* 3. 换卡台：列表/换/防自己/缺半卡（mock 云端不写生产数据） */
{
  const seed={seen:true,man:0,chu:5,packs:{classic:5},got:{},half:{dp2:'a'},pairUsed:{dp2:'a'},lv:1,exp:0,draws:0,ach:{},author10:false,cloud:{code:'QATEST',on:true}};
  const {ctx,page,errs}=await open(seed);
  await page.evaluate(()=>{
    window.__calls=[];
    cloud.database.rpc=async(name,args)=>{
      window.__calls.push([name,args||{}]);
      if(name==='xs_pair_board_v1')return {data:[
        {id:103,dp:'dp2',half:'a',nick:'自己',tok:'OWN111',at:new Date().toISOString()},
        {id:102,dp:'dp3',half:'a',nick:'测试乙',tok:'BBB333',at:new Date().toISOString()},
        {id:101,dp:'dp2',half:'b',nick:'测试甲',tok:'AAA222',at:new Date().toISOString()}
      ],error:null};
      if(name==='xs_pair_offer_v1')return {data:{ok:true,tok:'NEW777'},error:null};
      if(name==='xs_pair_join_v1')return {data:{ok:true,dp:'dp2',partner_nick:'测试甲'},error:null};
      if(name==='xs_save_put')return {data:{code:'QATEST'},error:null};
      return {data:null,error:null};
    };
  });
  await page.evaluate(()=>document.getElementById('caveEntry').click());
  await page.waitForTimeout(400);
  const grid=await page.evaluate(()=>({btn:!!document.getElementById('pairBoardBtn'), btnTxt:document.getElementById('pairBoardBtn').textContent, tip:document.getElementById('caveApp').innerText.includes('对台换卡台·全服半卡挂单')||document.getElementById('caveApp').innerText.includes('换卡台')}));
  ok('G1 水穴有换卡台入口按钮',grid.btn&&/对 台 换 卡 台/.test(grid.btnTxt)&&grid.tip,grid);
  await page.click('#pairBoardBtn'); await page.waitForTimeout(600);
  const bd=await page.evaluate(()=>({on:document.getElementById('dpMask').classList.contains('on'),t:document.getElementById('dpT').textContent,tip:document.getElementById('pbTip').textContent,rows:[...document.querySelectorAll('.pbRow')].map(r=>({t:r.innerText.replace(/\n/g,' '),dis:r.querySelector('button').disabled,bt:r.querySelector('button').textContent}))}));
  ok('G2 换卡台列出挂单并标注能否换',bd.on&&/换 卡 台/.test(bd.t)&&bd.rows.length===3&&bd.rows[2].dis===false&&bd.rows[2].bt==='换'&&bd.rows[0].dis===true&&bd.rows[0].bt==='同一半'&&bd.rows[1].dis===true&&bd.rows[1].bt==='缺半卡',bd);
  await page.screenshot({path:OUT+'/pair_board.png'});
  await page.locator('.pbRow').nth(2).locator('button').click();
  await page.waitForTimeout(700);
  const after=await page.evaluate(()=>({got:save.got['pair:dp2']||0,half:save.half&&save.half.dp2||null,rm:save.halfRm&&save.halfRm.dp2||0,t:document.getElementById('dpT').textContent,body:document.getElementById('dpBody').innerText,calls:window.__calls.filter(c=>c[0]==='xs_pair_join_v1').map(c=>c[1].p_tok)}));
  ok('G3 点换后合璧入图鉴并清半卡',after.got===1&&after.half===null&&after.rm===1&&/对 台 已 成/.test(after.t)&&/测试甲/.test(after.body)&&after.calls[0]==='AAA222',after);
  await page.screenshot({path:OUT+'/pair_board_done.png'});
  ok('G4 换卡台场景无报错',errs.length===0,errs);
  await ctx.close();
}
/* 4. 持有半卡 → 挂到换卡台：自动配到互补挂单 */
{
  const seed={seen:true,man:0,chu:5,packs:{classic:5},got:{},half:{dp2:'a'},pairUsed:{dp2:'a'},lv:1,exp:0,draws:0,ach:{},author10:false,cloud:{code:'QATEST',on:true}};
  const {ctx,page,errs}=await open(seed);
  await page.evaluate(()=>{
    window.__calls=[];
    cloud.database.rpc=async(name,args)=>{
      window.__calls.push([name,args||{}]);
      if(name==='xs_pair_board_v1')return {data:[{id:101,dp:'dp2',half:'b',nick:'测试甲',tok:'AAA222',at:new Date().toISOString()}],error:null};
      if(name==='xs_pair_offer_v1')return {data:{ok:true,tok:'NEW777'},error:null};
      if(name==='xs_pair_join_v1')return {data:{ok:true,dp:'dp2',partner_nick:'测试甲'},error:null};
      if(name==='xs_save_put')return {data:{code:'QATEST'},error:null};
      return {data:null,error:null};
    };
  });
  await page.evaluate(()=>document.getElementById('caveEntry').click());
  await page.waitForTimeout(300);
  await page.click('#pairGrid [data-merge="dp2"]'); await page.waitForTimeout(300);
  const mp=await page.evaluate(()=>({t:document.getElementById('dpT').textContent,acts:[...document.querySelectorAll('#dpActs button')].map(b=>b.textContent)}));
  ok('H1 去换卡面板含挂到换卡台',/去 换 卡/.test(mp.t)&&mp.acts.includes('挂到换卡台')&&mp.acts.includes('生口令')&&mp.acts.includes('用口令'),mp);
  await page.screenshot({path:OUT+'/pair_merge_panel.png'});
  await page.click('#dpOffer'); await page.waitForTimeout(1100);
  const done=await page.evaluate(()=>({got:save.got['pair:dp2']||0,half:save.half&&save.half.dp2||null,t:document.getElementById('dpT').textContent,calls:window.__calls.map(c=>c[0]),tok:window.__calls.filter(c=>c[0]==='xs_pair_offer_v1').map(c=>c[1].p_half)}));
  ok('H2 挂单后自动与互补挂单合璧',done.got===1&&done.half===null&&/对 台 已 成/.test(done.t)&&done.calls.includes('xs_pair_offer_v1')&&done.calls.includes('xs_pair_join_v1')&&done.tok[0]==='a',done);
  ok('H3 挂单场景无报错',errs.length===0,errs);
  await ctx.close();
}
await browser.close();
let fail=0;
for(const [n,c,e] of results){ if(!c)fail++; console.log((c?'PASS ':'FAIL ')+n+(c?'':' :: '+JSON.stringify(e))); }
console.log('TOTAL '+results.length+' FAIL '+fail);
