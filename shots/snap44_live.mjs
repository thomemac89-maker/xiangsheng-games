import { createRequire } from 'module';
const require2 = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require2('playwright-core');
const BASE = 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const R = []; const t=(n,ok,x='')=>R.push([ok?'PASS':'FAIL',n,x]);
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await (await browser.newContext({viewport:{width:390,height:844}})).newPage();
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(BASE);await page.waitForTimeout(3500);
t('0 无JS错误',errors.length===0,errors.slice(0,2).join(';'));

// 数据：三连/五连/十连包
const pk=await page.evaluate(()=>PACKS.filter(p=>['triple','quint','ten'].includes(p.id)).map(p=>({id:p.id,size:p.size})));
t('1 三/五/十连包定义',pk.length===3&&pk.find(x=>x.id==='triple').size===3&&pk.find(x=>x.id==='quint').size===5&&pk.find(x=>x.id==='ten').size===10,JSON.stringify(pk));

// 十连包一次开：startOpen 走批量分支，curCount=1 时 total=10
const ten=await page.evaluate(()=>{
  save.packs.ten=(save.packs.ten||0)+1;persistNow();
  startOpen('ten',1);
  return {staged:stagedMode,count:curCount,total:(curPack.size||1)*curCount};
});
t('2 十连包一次开10张',ten.staged===false&&ten.total===10,JSON.stringify(ten));
await page.evaluate(()=>{$('openMask').classList.remove('on')});

// 点名购卡
const buy=await page.evaluate(()=>{
  save.man=99999;persistNow();
  $('buyCardBtn').click();
  $('buyCardSearch').value='郭德纲';$('buyCardSearch').dispatchEvent(new Event('input'));
  const n=document.querySelectorAll('#buyCardList .shopCard').length;
  const before=save.got['actor:郭德纲']||0;
  const row=[...document.querySelectorAll('#buyCardList .shopCard')].find(el=>el.textContent.includes('郭德纲'));
  return {n,found:!!row,before};
});
t('3 点名购卡列表',buy.n>0&&buy.found,JSON.stringify(buy));
if(buy.found){
  const bought=await page.evaluate(()=>{
    const row=[...document.querySelectorAll('#buyCardList .shopCard')].find(el=>el.textContent.includes('郭德纲'));
    const before=save.man;row.querySelector('.buyBtn').click();
    return {got:save.got['actor:郭德纲'],spent:before-save.man};
  });
  t('4 买卡入册扣蔓',bought.got>=1&&bought.spent>0,JSON.stringify(bought));
}
await page.evaluate(()=>{$('buyCardSheet').classList.remove('on')});

// New 特效：模拟首抽 vs 重复
const fresh=await page.evaluate(()=>{
  const c=ALL.find(x=>x.key==='actor:朱绍文');
  delete c._fresh;const a=cardFaceHtml(c).includes('newTag');
  c._fresh=true;const b=cardFaceHtml(c).includes('newTag');
  c._fresh=false;const d=cardFaceHtml(c).includes('newTag');
  return {noFresh:a,yesFresh:b,repeat:d};
});
t('5 首抽New/重复无New',!fresh.noFresh&&fresh.yesFresh&&!fresh.repeat,JSON.stringify(fresh));

// 申卡多类型 UI
const add=await page.evaluate(()=>{
  $('addBtn').click();
  return {chips:document.querySelectorAll('#addTypeChips .fchip').length,types:[...document.querySelectorAll('#addTypeChips .fchip')].map(x=>x.textContent)};
});
t('6 申卡7类型',add.chips===7&&add.types.includes('搭档')&&add.types.includes('作品'),JSON.stringify(add.types));
await page.evaluate(()=>{$('addSheet').classList.remove('on')});

// 审核台流程：pending 无编辑按钮；pass 有；驳回无
await page.goto(BASE+'#admin');await page.reload();await page.waitForTimeout(2500);
await page.fill('#aKey','jiachi2026');await page.click('#aKeyBtn');await page.waitForTimeout(3000);
const ad=await page.evaluate(()=>{
  const rows=[...document.querySelectorAll('#aCloudList .aitem')];
  const pend=rows.find(r=>r.querySelector('[data-a="pass"]'));
  const pass=rows.find(r=>r.textContent.includes('已通过'));
  return {
    pendHasEdit:!!(pend&&pend.querySelector('[data-a="edit"]')),
    passHasEdit:!!(pass&&pass.querySelector('[data-a="edit"]')),
    pendLabel:pend?pend.textContent.slice(0,40):'none',
    total:rows.length
  };
});
t('7 待审无编辑入口',!ad.pendHasEdit,JSON.stringify(ad));
t('8 已通过有修改发布',ad.passHasEdit,JSON.stringify(ad));

// 编辑器预览
const ed=await page.evaluate(()=>{
  const pass=[...document.querySelectorAll('#aCloudList .aitem')].find(r=>r.querySelector('[data-a="edit"]'));
  if(!pass)return {no:true};
  pass.querySelector('[data-a="edit"]').click();
  return {preview:!!document.getElementById('ovPreview'),text:document.getElementById('ovPreview')?document.getElementById('ovPreview').textContent.slice(0,50):''};
});
t('9 编辑器预览',ed.preview&&ed.text.length>2,JSON.stringify(ed));

t('Z 全程无JS错误',errors.length===0,errors.slice(0,3).join(';'));
console.log(R.map(x=>x.join(' | ')).join('\n'));
console.log(R.some(x=>x[0]==='FAIL')?'\n*** FAIL ***':'\nALL GREEN');
await browser.close();
process.exit(R.some(x=>x[0]==='FAIL')?1:0);
