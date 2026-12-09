import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};
const DEV='__RVNOTE_v120';
const NOTE='照片与资料不符，请补充出处后重新提交';
const b=await chromium.launch({channel:'msedge',headless:true});

// id 由外部 SQL 探针提供（环境变量），探针已插入 pending + dev
const id=parseInt(process.env.RV_ID||'0',10);
ok('探针反馈 id 有效',id>0,'id='+id);

// 作者审查台：进 #admin → 填密钥 → 找到该条 → 点驳回 → 弹窗填留言 → 确认
const actx=await b.newContext({viewport:{width:1280,height:900}});
const ap=await actx.newPage();
const errs=[];ap.on('pageerror',e=>errs.push(String(e).slice(0,160)));
ap.on('dialog',async d=>{try{await d.accept()}catch(_){}});
await ap.goto('http://127.0.0.1:4190/index.html?v=rv1#admin',{waitUntil:'load',timeout:30000});
await ap.waitForTimeout(2000);
await ap.evaluate(()=>{document.getElementById('aKey').value='jiachi2026';document.getElementById('aKeyBtn').click()});
await ap.waitForTimeout(2600);
const loaded=await ap.evaluate(rid=>({rows:(typeof lastCloudRows!=='undefined'&&lastCloudRows)?lastCloudRows.length:-1,has:typeof lastCloudRows!=='undefined'&&lastCloudRows.some(r=>r.id===rid)}),id);
ok('审查台加载反馈',loaded.has,'rows='+JSON.stringify(loaded));
// 点该条驳回按钮
const clicked=await ap.evaluate(rid=>{
  const items=[...document.querySelectorAll('.aitem')];
  const el=items.find(x=>x.textContent.includes('#'+rid+''));
  if(!el)return 'no item';
  const btn=el.querySelector('[data-a="rej"]');
  if(!btn)return 'no rej btn';
  btn.click();
  return null;
},id);
ok('点击驳回弹出留言框',!clicked,clicked||'');
await ap.waitForTimeout(400);
ok('留言弹窗可见',await ap.evaluate(()=>document.getElementById('rvNoteMask').classList.contains('on')));
await ap.evaluate(n=>{document.getElementById('rvNoteInput').value=n;document.getElementById('rvNoteSend').click()},NOTE);
await ap.waitForTimeout(2200);
ok('驳回后留言弹窗关闭',await ap.evaluate(()=>!document.getElementById('rvNoteMask').classList.contains('on')));
// 云端验证：rvmsg 写入 + 状态 rej
const cloudState=await ap.evaluate(async id=>{
  // 用 xs_my_review 需要 dev——但 dev 是探针的，这里直接读 xs_feedback（anon 只能读 pass，rej 读不到）
  // 用 rpc xs_list 需密钥，可读全部
  const {data,error}=await cloud.database.rpc('xs_list',{p_secret:'jiachi2026'});
  if(error)return {err:JSON.stringify(error).slice(0,120)};
  const row=(data||[]).find(r=>r.id===id);
  return row?{status:row.status,rvmsg:row.payload&&row.payload.rvmsg}:{notfound:true};
},id);
ok('云端状态驳回+留言写入',cloudState.status==='rej'&&cloudState.rvmsg===NOTE,JSON.stringify(cloudState));
ok('审查台零报错',errs.length===0,errs.join(';').slice(0,200));
await actx.close();

// 玩家重新进游戏：应弹驳回提醒 + 作者留言
const pctx=await b.newContext({viewport:{width:390,height:844}});
await pctx.addInitScript(d=>localStorage.setItem('lin_dev_id',d.dev),{dev:DEV});
const pp=await pctx.newPage();
const perrs=[];pp.on('pageerror',e=>perrs.push(String(e).slice(0,160)));
pp.on('dialog',async d=>{try{await d.accept()}catch(_){}});
await pp.goto('http://127.0.0.1:4190/index.html?v=rv2',{waitUntil:'load',timeout:30000});
await pp.waitForTimeout(3500);
const notice=await pp.evaluate(()=>{const el=document.getElementById('reviewNotice');return {on:el&&el.classList.contains('on'),text:el?el.textContent.slice(0,300):''}});
ok('玩家收到驳回提醒',notice.on,JSON.stringify(notice));
ok('提醒显示驳回徽章',/驳回/.test(notice.text),notice.text);
ok('提醒显示作者留言',/作者留言/.test(notice.text)&&notice.text.includes(NOTE.slice(0,8)),notice.text);
ok('玩家页零报错',perrs.length===0,perrs.join(';').slice(0,200));
await pctx.close();

console.log('\n===== 结果: '+pass+' PASS / '+fail+' FAIL =====');
await b.close();process.exit(fail?1:0);
