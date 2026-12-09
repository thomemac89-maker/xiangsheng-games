import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};
const OFFICIAL='https://xiangsheng-cards.app.workbuddy.host';
const TEST='https://xiangsheng-battle-test.app.workbuddy.host';

console.log('== A. 正式服公开谱系：玩家侧零入口 ==');
{
  const b=await chromium.launch({channel:'msedge',headless:true});
  const ctx=await b.newContext({viewport:{width:390,height:844}});
  const p=await ctx.newPage();
  await p.goto(OFFICIAL+'/lineage.html',{waitUntil:'load',timeout:45000});
  await p.waitForTimeout(3500);
  const a=await p.evaluate(()=>{
    const el=document.getElementById('authBtn');
    return {
      authBtn:el?getComputedStyle(el).display:'gone',
      flag:(()=>{try{return sessionStorage.getItem('lin_auth_on')}catch(e){return 'err'}})()
    };
  });
  ok('正式服谱系 🗝 隐藏/移除',a.authBtn==='none'||a.authBtn==='gone',JSON.stringify(a));
  ok('无解锁标记',a.flag===null,'flag='+a.flag);
  await b.close();
}

console.log('== B. 审查站（正式服#admin）：口令 + 谱系定谱 完整链路 ==');
{
  const b=await chromium.launch({channel:'msedge',headless:true});
  const ctx=await b.newContext({viewport:{width:1280,height:900}});
  const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,150)));
  await p.goto(OFFICIAL+'/index.html?sharecode=DGZL52ZCWR#admin',{waitUntil:'load',timeout:45000});
  await p.waitForSelector('#aKey',{timeout:20000});
  await p.waitForTimeout(800);
  await p.evaluate(()=>{document.getElementById('aKey').value='wrong'});
  await p.click('#aKeyBtn');
  await p.waitForTimeout(500);
  const gateStill=await p.evaluate(()=>!document.getElementById('aGate').classList.contains('ahidden'));
  ok('错误密钥进不去',gateStill);
  await p.evaluate(()=>{document.getElementById('aKey').value='jiachi2026'});
  await p.click('#aKeyBtn');
  try{
    await p.waitForFunction(()=>document.getElementById('aGate').classList.contains('ahidden'),null,{timeout:8000});
  }catch(_){
    await p.evaluate(()=>{document.getElementById('aKey').value='jiachi2026'});
    await p.click('#aKeyBtn');
    await p.waitForFunction(()=>document.getElementById('aGate').classList.contains('ahidden'),null,{timeout:15000});
  }
  const hasBtn=await p.evaluate(()=>!!document.getElementById('aTreeBtn'));
  ok('审核台进入 + 谱系定谱按钮在',hasBtn);
  await p.click('#aTreeBtn');
  try{
    await p.waitForFunction(()=>document.getElementById('treeWrap').style.display==='block',null,{timeout:8000});
  }catch(_){
    await p.click('#aTreeBtn');
    await p.waitForFunction(()=>document.getElementById('treeWrap').style.display==='block',null,{timeout:15000});
  }
  await p.waitForTimeout(4500);
  const src=await p.evaluate(()=>(document.getElementById('treeFrame').src||'').includes('lineage.html'));
  ok('谱系定谱弹层打开且加载 lineage',src);
  const fr=p.frames().find(f=>/lineage\.html/.test(f.url()));
  if(!fr){fail++;console.log('  ❌ 未找到 lineage iframe')}
  else{
    await fr.waitForSelector('#authBtn',{timeout:15000});
    const fa=await fr.evaluate(()=>({btn:(()=>{const el=document.getElementById('authBtn');return el?(el.textContent+'|'+getComputedStyle(el).display):'gone'})()}));
    ok('iframe 内免口令进入作者模式（按钮=作者·开 可见）',/作者·开/.test(fa.btn)&&fa.btn.split('|')[1]!=='none',JSON.stringify(fa));
  }
  await p.click('#treeBack');
  await p.waitForTimeout(400);
  const closed=await p.evaluate(()=>({
    off:document.getElementById('treeWrap').style.display==='none',
    flag:(()=>{try{return sessionStorage.getItem('lin_auth_on')}catch(e){return 'err'}})(),
    blank:document.getElementById('treeFrame').src.includes('about:blank')
  }));
  ok('关闭后弹层收起+标记清除',closed.off&&closed.flag===null&&closed.blank,JSON.stringify(closed));
  ok('审核台零页面报错',errs.length===0,errs.join(' | ').slice(0,200));
  await b.close();
}

console.log('== C. 正式服公开页面（无 #admin）：纯游戏无审核台 UI ==');
{
  const b=await chromium.launch({channel:'msedge',headless:true});
  const p=await b.newPage({viewport:{width:390,height:844}});
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,150)));
  await p.goto(OFFICIAL+'/index.html?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:45000});
  await p.waitForTimeout(3500);
  const s=await p.evaluate(()=>({
    adminMode:document.body.classList.contains('adminMode'),
    adminRootVis:(()=>{const a=document.getElementById('adminRoot');return a?getComputedStyle(a).display:'gone'})()
  }));
  ok('无 adminMode、审核台不可见',!s.adminMode&&(s.adminRootVis==='none'||s.adminRootVis==='gone'),JSON.stringify(s));
  ok('游戏本体正常运行',errs.length===0,errs.join(' | ').slice(0,200));
  await b.close();
}

console.log('== D. 体验服：恢复纯游戏默认打开 + 🗝 口令通道 ==');
{
  const b=await chromium.launch({channel:'msedge',headless:true});
  const p=await b.newPage({viewport:{width:390,height:844}});
  await p.goto(TEST+'/index.html?sharecode=F7WX7CXHM5',{waitUntil:'load',timeout:45000});
  await p.waitForTimeout(3500);
  const s=await p.evaluate(()=>({
    adminMode:document.body.classList.contains('adminMode'),
    aKey:(()=>{const a=document.getElementById('aGate');return a?getComputedStyle(a).display:'gone'})()
  }));
  ok('体验服打开默认是游戏（非审核台）',!s.adminMode,JSON.stringify(s));
  const p2=await b.newPage({viewport:{width:390,height:844}});
  await p2.goto(TEST+'/lineage.html?sharecode=F7WX7CXHM5',{waitUntil:'load',timeout:45000});
  await p2.waitForTimeout(3500);
  const t=await p2.evaluate(()=>{
    const el=document.getElementById('authBtn');
    return {btn:el?getComputedStyle(el).display:'gone'};
  });
  ok('体验服谱系 🗝 可见',t.btn!=='none'&&t.btn!=='gone',JSON.stringify(t));
  await b.close();
}

console.log('\n===== '+pass+' PASS / '+fail+' FAIL =====');
process.exit(fail?1:0);
