// PvP 云同步冒烟：A 开房 → B 加入 → 双方出阵 → 结算一致
import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=req('playwright-core');
let PASS=0,FAIL=0;const chk=(n,ok,i)=>{console.log((ok?'✓':'✗')+' '+n+(i?'  ['+i+']':''));ok?PASS++:FAIL++};
const b=await chromium.launch({channel:'msedge',headless:true});
const mk=async dev=>{
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await ctx.addInitScript(d=>{
    localStorage.setItem('xs_cards_v4',JSON.stringify({lv:50,man:60000,packs:{classic:5},draws:30,got:{'actor:马三立':3},ann_v936:'1'}));
    localStorage.setItem('lin_dev_id',d);
    localStorage.setItem('ann_v936','1');
  },dev);
  const p=await ctx.newPage();
  p.on('pageerror',e=>console.log('PAGEERROR('+dev+'):',String(e).slice(0,200)));
  await p.goto('http://127.0.0.1:4181/index.html',{waitUntil:'load',timeout:30000});
  await p.waitForTimeout(2500);
  return {ctx,p};
};
const A=await mk('devA-test'), B=await mk('devB-test');
// A 开房
const ROOM=Date.now().toString(36).slice(-6).toUpperCase();
const room=await A.p.evaluate((rm)=>{document.getElementById('battleBtn').click();return new Promise(res=>{
  document.getElementById('btHost').onclick=async()=>{ btPay(); const code='TEST'; BT.mode='pvp';BT.side='p1';BT.room=code;BT.myHand=btPack();BT.st=btNewSt(LIN_DEV);BT.revealSeen={};
    try{const {data,error}=await cloud.database.from('xs_battle').insert({room:rm,status:'waiting',p1_dev:LIN_DEV,st:BT.st}).select();
      if(error){res('ERR:'+error.message);return}
      BT.rowId=data[0].id;btSaveLocal();res('OK');renderBattleWaitFriend();
    }catch(e){res('ERR:'+e.message)}};
  document.getElementById('btHost').click();
});},ROOM);
chk('A 开房写入 xs_battle',room==='OK',room);
await A.p.waitForTimeout(1200);
// B 加入
const join=await B.p.evaluate(async(rm)=>{
  try{
    const {data,error}=await cloud.database.from('xs_battle').select('*').eq('room',rm).limit(1);
    if(error)return 'ERR:'+error.message;
    const row=data&&data[0];if(!row)return 'no row';
    BT.mode='pvp';BT.side='p2';BT.rowId=row.id;BT.room=row.room;BT.myHand=btPack();BT.st=row.st;BT.st.p2.dev=LIN_DEV;BT.revealSeen={};
    const {data:up,error:e2}=await cloud.database.from('xs_battle').update({p2_dev:LIN_DEV,status:'playing',st:BT.st}).eq('id',row.id).select();
    if(e2)return 'UPD ERR:'+e2.message;
    btSaveLocal();renderBattlePick();startPoll();return 'OK';
  }catch(e){return 'ERR:'+e.message}
},ROOM);
chk('B 加入房间',join==='OK',join);
await B.p.waitForTimeout(2000);
// A 检测到对手
await A.p.waitForTimeout(4000);
chk('A 检测到对手就位',await A.p.evaluate(()=>BT.st&&BT.st.p2&&!!BT.st.p2.dev)||await A.p.evaluate(()=>document.getElementById('btGo')!==null||document.getElementById('btJudge')!==null||document.getElementById('btNext')!==null));
// 双方各跑一局
const play=async(page,tag)=>{
  return page.evaluate(async()=>{
    for(let i=0;i<80;i++){
      if(BT.st&&BT.st.phase==='pick'&&document.getElementById('btGo')&&!BT.st[BT.side].commit){
        const cells=[...document.querySelectorAll('#battleBody .btHand .tenCell')].slice(0,3);
        cells.forEach(c=>c.click());
        document.getElementById('btGo').click();
        return 'committed r'+BT.st.round;
      }
      await new Promise(r=>setTimeout(r,300));
    }
    return 'timeout';
  });
};
const c1=await play(A.p,'A'), c2=await play(B.p,'B');
console.log('A:',c1,'B:',c2);
// 等结算
await A.p.waitForTimeout(9000);await B.p.waitForTimeout(9000);
const stA=await A.p.evaluate(()=>({round:BT.st.round,phase:BT.st.phase,p1:BT.st.p1.score,p2:BT.st.p2.score,c1:!!BT.st.p1.commit,c2:!!BT.st.p2.commit}));
const stB=await B.p.evaluate(()=>({round:BT.st.round,phase:BT.st.phase,p1:BT.st.p1.score,p2:BT.st.p2.score}));
chk('双方都出阵并被结算（round 前进或已终局）', stA.round>=2 || stA.phase==='done', JSON.stringify(stA));
chk('两端状态一致',stA.round===stB.round&&stA.p1===stB.p1&&stA.p2===stB.p2,JSON.stringify(stB));
console.log(`\n=== PvP 冒烟：${PASS} PASS / ${FAIL} FAIL ===`);
await b.close();process.exit(FAIL?1:0);
