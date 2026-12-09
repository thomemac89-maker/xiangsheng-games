import {createRequire} from 'module';
const rq=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=rq('playwright-core');
const BASE='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
let pass=0,fail=0;
const t=(name,ok,info)=>{if(ok){pass++;console.log('✓',name)}else{fail++;console.log('✗',name,info||'')}};
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844}});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(BASE);await p.waitForTimeout(2500);

// 1. 卡包自选列表
await p.evaluate(()=>{$('buyCardBtn').click()});
await p.waitForTimeout(200);
const r1=await p.evaluate(()=>{
  const cards=[...document.querySelectorAll('#buyCardList .shopCard')];
  return {
    open:$('buyCardSheet').classList.contains('on'),
    count:cards.length,
    names:cards.map(c=>c.querySelector('.sname')?.textContent||''),
    prices:cards.map(c=>c.querySelector('.sprice')?.textContent||''),
    hasShiny:cards.some(c=>/闪卡特典/.test(c.querySelector('.sname')?.textContent||'')),
    hasGolden:cards.some(c=>/黄金卡包/.test(c.querySelector('.sname')?.textContent||'')),
    hasTen:cards.some(c=>/十连/.test(c.querySelector('.sname')?.textContent||'')),
    noSearch:!document.querySelector('#buyCardSearch'),
    buyBtnText:cards[0]?.querySelector('.buyBtn')?.textContent
  };
});
t('2.1 面板打开',r1.open,JSON.stringify(r1));
t('2.2 列出13种普通卡包',r1.count===13,'count='+r1.count+' '+JSON.stringify(r1.names));
t('2.3 闪卡包不外售',!r1.hasShiny);
t('2.4 黄金包不外售',!r1.hasGolden);
t('2.5 含十连包',r1.hasTen);
t('2.6 搜索框已移除',r1.noSearch);
t('2.7 价格显示（高价）',r1.prices.some(x=>/蔓 300|蔓 1080/.test(x)),JSON.stringify(r1.prices));

// 2. 无限量购买 + 高价扣蔓 + 进卡包
const r2=await p.evaluate(()=>{
  save.man=100000;renderSelectPacks();
  const before=save.man;
  const beforePacks=(save.packs.classic||0);
  const cards=[...document.querySelectorAll('#buyCardList .shopCard')];
  const classic=cards.find(c=>/经典人物包/.test(c.querySelector('.sname')?.textContent||''));
  classic.querySelector('.buyBtn').click(); // 买1包 300蔓
  const after1={man:save.man,packs:save.packs.classic||0};
  classic.querySelector('.b10').click(); // 再买10包 3000蔓
  const after2={man:save.man,packs:save.packs.classic||0};
  return {before,expect1:before-300,after1,expect2:before-300-3000,after2,beforePacks};
});
t('2.8 买1包扣300蔓',r2.after1.man===r2.expect1,JSON.stringify(r2));
t('2.9 买1包进卡包+1',r2.after1.packs===r2.beforePacks+1,JSON.stringify(r2));
t('2.10 ×10买扣3000蔓',r2.after2.man===r2.expect2,JSON.stringify(r2));
t('2.11 ×10买进卡包+10',r2.after2.packs===r2.beforePacks+11,JSON.stringify(r2));

// 3. 反复购买不限量（买3次都成功）
const r3=await p.evaluate(()=>{
  const before=save.packs.classic||0;
  const cards=[...document.querySelectorAll('#buyCardList .shopCard')];
  const classic=cards.find(c=>/经典人物包/.test(c.querySelector('.sname')?.textContent||''));
  for(let i=0;i<3;i++)classic.querySelector('.buyBtn').click();
  return {before,after:save.packs.classic||0};
});
t('2.12 可无限量重复购买',r3.after===r3.before+3,JSON.stringify(r3));

// 4. 蔓不足时按钮禁用
const r4=await p.evaluate(()=>{
  save.man=0;renderSelectPacks();
  const cards=[...document.querySelectorAll('#buyCardList .shopCard')];
  return cards.every(c=>c.querySelector('.buyBtn').disabled&&c.querySelector('.b10').disabled);
});
t('2.13 蔓不足按钮禁用',r4);

t('2.14 无JS错误',errs.length===0,errs.join(';'));
await b.close();
console.log('\n结果:',pass+'/'+(pass+fail));
process.exit(fail?1:0);
