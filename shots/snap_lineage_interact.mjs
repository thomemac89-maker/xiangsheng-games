import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const page=await b.newPage({viewport:{width:1200,height:820}});
const errs=[];
page.on('pageerror',e=>errs.push(String(e)));
await page.goto('http://localhost:8791/lineage.html');
await page.waitForTimeout(3000);

// 1) 图层开关：关掉师承，看连线减少
const before=await page.evaluate(()=>document.querySelectorAll('#links path').length);
await page.click('.layer[data-rel="shicheng"]');
await page.waitForTimeout(200);
const afterOff=await page.evaluate(()=>document.querySelectorAll('#links path').length);
await page.click('.layer[data-rel="shicheng"]');
await page.waitForTimeout(200);
const afterOn=await page.evaluate(()=>document.querySelectorAll('#links path').length);
console.log('LAYER',before,afterOff,afterOn);

// 2) 缩放按钮
const s0=await page.evaluate(()=>scale);
await page.click('#zin');await page.click('#zin');
const s1=await page.evaluate(()=>scale);
await page.click('#zfit');
const s2=await page.evaluate(()=>scale);
console.log('ZOOM',s0.toFixed(3),s1.toFixed(3),s2.toFixed(3));

// 3) 点开详情
await page.evaluate(()=>openDetail('actor:朱绍文'));
await page.waitForTimeout(300);
const detail=await page.evaluate(()=>({
  open:document.getElementById('detailMask').classList.contains('on'),
  hasName:document.getElementById('detailBody').textContent.includes('朱绍文'),
  voteBtns:document.querySelectorAll('#detailBody [data-vote]').length
}));
console.log('DETAIL',JSON.stringify(detail));

// 4) 添加关系弹层 + 选卡（只列抽到的卡）
await page.evaluate(()=>{document.getElementById('detailMask').classList.remove('on')});
await page.click('#addBtn');
await page.waitForTimeout(200);
await page.click('#pickChildBtn');
await page.waitForTimeout(300);
const pick=await page.evaluate(()=>({
  open:document.getElementById('pickMask').classList.contains('on'),
  cards:document.querySelectorAll('#pickGrid .pick').length,
  locked:document.querySelectorAll('#pickGrid .pick.locked').length
}));
console.log('PICK',JSON.stringify(pick));

// 5) 云端写入测试：用 RPC 加一条 pending 关系（选一张已存在的卡做 child，模拟网友共建）
const addRes=await page.evaluate(async()=>{
  const {data,error}=await cloud.database.rpc('xs_lin_add',{p_parent:'actor:朱绍文',p_child:'actor:马三立',p_rel:'shicheng',p_owner:'test-device-xyz',p_note:'自动测试'});
  return {data,error:error?String(error):null};
});
console.log('ADD',JSON.stringify(addRes));

// 6) 投票：两个设备各认可一次 → 自动 fixed
if(addRes.data&&addRes.data.ok){
  const id=addRes.data.id;
  const v1=await page.evaluate(async(id)=>{const {data}=await cloud.database.rpc('xs_lin_vote',{p_id:id,p_device:'dev-A',p_agree:true});return data},id);
  const v2=await page.evaluate(async(id)=>{const {data}=await cloud.database.rpc('xs_lin_vote',{p_id:id,p_device:'dev-B',p_agree:true});return data},id);
  const v3=await page.evaluate(async(id)=>{const {data}=await cloud.database.rpc('xs_lin_vote',{p_id:id,p_device:'dev-B',p_agree:true});return data},id); // 重复投票应被拒
  console.log('VOTE',JSON.stringify(v1),JSON.stringify(v2),JSON.stringify(v3));
  // 清理测试数据
  await page.evaluate(async(id)=>{await cloud.database.from('xs_lineage').delete().eq('id',id)},id);
  console.log('CLEANED test edge',id);
}
console.log('ERRS',errs.length,errs.slice(0,5));
await b.close();
