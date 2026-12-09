import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html';
let ok=0,fail=0;
function assert(n,c,d){if(c){ok++;console.log('✓',n)}else{fail++;console.log('✗',n,d||'')}}
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:390,height:844}});
const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.goto(URL);await page.waitForTimeout(1400);
await page.evaluate(()=>{const m=document.getElementById('mask');if(m)m.classList.add('hidden')});
// 删除卡面类型存在 + 必填校验
const hasDel=await page.evaluate(()=>FIX_TYPES.some(t=>t[0]==='del'));
assert('勘误类型含「删除卡面」',hasDel);
await page.evaluate(()=>{save.got['actor:马三立']=1;persistNow()});
await page.evaluate(()=>{openFix(ALL.find(c=>c.key==='actor:马三立'))});
await page.waitForTimeout(250);
await page.evaluate(()=>{[...document.querySelectorAll('#fixTypes .fchip')].find(x=>x.textContent==='删除卡面').click()});
await page.click('#fixSubmit');await page.waitForTimeout(200);
assert('删除卡面空理由被拦',await page.evaluate(()=>!document.getElementById('fixSheet').classList.contains('on')===false));
// 填理由提交（云端直投）
await page.fill('#fixMsg','测试删除理由：该人物查无此人，介绍纯属虚构，请求下架这张卡面。');
await page.click('#fixSubmit');await page.waitForTimeout(1800);
const submitted=await page.evaluate(async()=>{const {data}=await cloud.database.rpc('xs_list',{p_secret:'jiachi2026'});return data&&data.slice(0,8).map(r=>({id:r.id,ty:r.payload&&r.payload.ty,target:r.target,status:r.status}))});
const delRow=(submitted||[]).find(r=>r.ty==='del');
assert('删除卡面申请已云端提交',!!delRow,JSON.stringify(submitted&&submitted.map(r=>r.ty)));
if(delRow)await page.evaluate(async id=>{await cloud.database.rpc('xs_review',{p_id:id,p_secret:'jiachi2026',p_status:'rej'})},delRow.id);
// duo 卡照片
const duoImg=await page.evaluate(()=>cardText(ALL.find(c=>c.key==='duo:赵魁然·杜健')).img);
assert('duo 卡支持照片（赵魁然·杜健）',/data:image/.test(duoImg||''),duoImg);
// 决策落地抽查
const dec=await page.evaluate(()=>({yq:ACTORS.find(a=>a[0]==='于谦')[2],wb:ACTORS.find(a=>a[0]==='吴斌')[2],yw:ACTORS.find(a=>a[0]==='杨威')[2],j9:ACTORS.find(a=>a[0]==='乔九')[4],jml:!!ACTORS.find(a=>a[0]==='纪鸣亮'),db:ACTORS.filter(a=>a[0]==='杜建').length,szb:!PAIRS.some(p=>p[0]==='隋志彬')}));
assert('于谦UR/吴斌SR/杨威SR/乔九改社/纪鸣亮新增/杜建合并/隋崔搭档删除',dec.yq==='UR'&&dec.wb==='SR'&&dec.yw==='SR'&&dec.j9.includes('葫芦')&&dec.jml&&dec.db===0&&dec.szb,JSON.stringify(dec));
console.log('JS错误:',errs.length?errs.join(';'):'无');
assert('无JS错误',errs.length===0);
console.log(`结果: ${ok} 过 / ${fail} 败`);
await browser.close();process.exit(fail?1:0);
