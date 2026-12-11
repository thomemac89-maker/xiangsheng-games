import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
let pass=0,fail=0;
const ok=(n,c,extra)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' · '+n+(c?'':'  → '+JSON.stringify(extra)))};

const b=await chromium.launch({channel:'msedge',headless:true});
const p=await (await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})).newPage();
await p.goto('http://127.0.0.1:4222/index.html?sharecode=DGZL52ZCWR',{waitUntil:'load',timeout:120000});
await p.waitForTimeout(6000);
const dev=await p.evaluate(()=>rcDev());
console.log('dev =',dev);

// 选一张冷门卡，避免干扰真实热度
const r=await p.evaluate(()=>{
  const c=ALL.filter(x=>x.ph&&x.key.startsWith('actor:')).slice(-1)[0]||ALL[0];
  showDetail(c);
  const row=document.querySelector('#detailBody .dtReact');
  const ks=[...row.querySelectorAll('.rc')].map(x=>x.dataset.k);
  const html=row.innerHTML;
  return {key:c.key,ks,hasRotate:html.includes('rotate(180'),hasBad:html.includes('rcBad'),barW:Math.round(row.getBoundingClientRect().width)};
});
ok('表态条只有赞与心（两项，顺序 like→love）',r.ks.length===2&&r.ks[0]==='like'&&r.ks[1]==='love',r.ks);
ok('DOM 中无 data-k="bad" 按钮',!r.ks.includes('bad'),r.ks);
ok('无踩图标（rotate 180 下拇指）',r.hasRotate===false,r.hasRotate);
ok('无 rcBad 样式类残留',r.hasBad===false,r.hasBad);
ok('两按钮条宽度收窄至 208px 量级',r.barW>=190&&r.barW<=215,r.barW);

// 竞争用例：打开后立刻点，不等快照返回
await p.evaluate(()=>{Object.keys(RC_CACHE).forEach(k=>delete RC_CACHE[k]);document.querySelector('#detailBody .dtReact .rcLike').click()});
await p.waitForTimeout(2200);
const after=await p.evaluate(k=>RC_CACHE[k]?JSON.parse(JSON.stringify(RC_CACHE[k])):null,r.key);
ok('打开即点「赞」：晚到快照不再覆盖，mine=like',after&&after.mine==='like',after);
const onUI=await p.evaluate(()=>document.querySelector('#detailBody .dtReact .rcLike').classList.contains('on'));
ok('赞按钮保持高亮',onUI===true,onUI);
const hint=await p.evaluate(()=>{const h=document.querySelector('#detailBody .dtRcHint');return h?h.textContent:''});
ok('提示文案正确',hint.indexOf('已表态')===0,hint);

// 取消
await p.evaluate(()=>{document.querySelector('#detailBody .dtReact .rcLike').click()});
await p.waitForTimeout(1600);
const c2=await p.evaluate(k=>RC_CACHE[k]?RC_CACHE[k].mine:'X',r.key);
ok('再点一次撤销，mine 回到空',c2==='',c2);

// 心
await p.evaluate(()=>{document.querySelector('#detailBody .dtReact .rcLove').click()});
await p.waitForTimeout(1600);
const c3=await p.evaluate(k=>RC_CACHE[k]?RC_CACHE[k].mine:'X',r.key);
ok('点「心」写入成功',c3==='love',c3);

// 后端必须拒绝 bad
const deny=await p.evaluate(async k=>{try{const {error}=await cloud.database.rpc('xs_react_v1',{p_key:k,p_kind:'bad',p_dev:rcDev()});return error?String(error.message||error):'ACCEPTED'}catch(e){return 'THROW'}},r.key);
ok('服务端拒绝 kind=bad',deny!=='ACCEPTED',deny);

await p.screenshot({path:'tests/_v1289_detail.png'});
await p.evaluate(async k=>{await cloud.database.rpc('xs_react_v1',{p_key:k,p_kind:'',p_dev:rcDev()})},r.key);
await b.close();
console.log('\n结果: PASS='+pass+' FAIL='+fail);
console.log('测试卡:',r.key);
