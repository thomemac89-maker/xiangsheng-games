import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='http://127.0.0.1:8931/index.html';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage();
const errors=[];
page.on('pageerror',e=>errors.push('PAGEERROR: '+e.message));
/* 写入老存档（旧 key），reload 验证迁移 */
await page.goto(URL);await page.waitForTimeout(500);
await page.evaluate(()=>{localStorage.setItem('xs_cards_v4',JSON.stringify({lv:5,exp:99,got:{'actor:钱程':2,'duo:钱程·隋意':1,'actor:薄皓文':3,'duo:孙弢·薄皓文':1,'master:裘英俊·薄皓文':1,'actor:岳云鹏':5},blacklist:['actor:钱程'],draws:42,shop:{id:'x'},seen:true}));
/* 防止 pagehide persistNow 用内存默认档覆盖测试写入 */
const orig=localStorage.setItem.bind(localStorage);localStorage.setItem=(k,v)=>{if(k==='xs_cards_v4')return;orig(k,v)};});
await page.reload();await page.waitForTimeout(1500);
const t=await page.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('xs_cards_v4'));
  const qc=ALL.find(c=>c.name==='钱城'),bw=ALL.find(c=>c.name==='薄浩文');
  return {
    lv:s.lv, draws:s.draws, seen:s.seen, ver:s.__keyver,
    got:s.got, bl:s.blacklist,
    oldLeft:Object.keys(s.got).filter(k=>/钱程|薄皓文/.test(k)),
    blMigrated:isBlacked(qc),
    gj94:ALL.find(c=>c.name==='葛九四').data[5].slice(0,24),
    g94Region:ALL.find(c=>c.name==='葛九四').data[3],
    qcsDesc:PAIRS.find(p=>p[0]==='钱城'&&p[1]==='隋意')[2].slice(0,18),
  };
});
console.log(JSON.stringify(t,null,1));
console.log('ERRORS:',errors.length?errors:'none');
await browser.close();
