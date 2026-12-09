import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage();
const errors=[];
page.on('pageerror',e=>errors.push('PAGEERROR: '+e.message));
page.on('console',m=>{if(m.type()==='error')errors.push('CONSOLE: '+m.text())});

/* 测试1：老存档含旧 key → 应迁移到新 key */
await page.goto(URL);await page.waitForTimeout(800);
await page.evaluate(()=>{localStorage.setItem('xs_cards_v4',JSON.stringify({lv:3,exp:10,got:{'actor:钱程':2,'duo:钱程·隋意':1,'actor:薄皓文':3,'duo:孙弢·薄皓文':1,'master:裘英俊·薄皓文':1,'actor:岳云鹏':5},blacklist:['actor:钱程'],draws:20}))});
await page.reload();await page.waitForTimeout(1200);

const t=await page.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('xs_cards_v4'));
  const find=n=>ALL.find(c=>c.name===n);
  const qc=find('钱城'),bw=find('薄浩文'),zw=find('赵伟洲·杨少华'),qcs=find('钱城·隋意');
  const cov=c=>coverImg(c);
  return {
    migrated:s.got, bl:s.blacklist, ver:s.__keyver,
    oldLeft:Object.keys(s.got).filter(k=>/钱程|薄皓文/.test(k)),
    act:ACTORS.length, total:TOTAL,
    qiancheng:!!qc, qianchengRare:qc&&qc.rare, qianchengGot:s.got['actor:钱城'],
    duoQcs:qcs&&qcs.rare, qcsGot:s.got['duo:钱城·隋意'],
    bo:bw&&bw.name, boRare:bw&&bw.rare, boGot:s.got['actor:薄浩文'],
    zwRare:zw&&zw.rare, zwGot:s.got['duo:赵伟洲·杨少华']||0,
    blMigrated:isBlacked(qc),
    photos:{k:!!cov(find('康云飞')),w:!!cov(find('王雨珩')),x:!!cov(find('杨晓彤')),l:!!cov(find('李春熠')),c:!!cov(find('传奇也如风')),p:!!cov(find('皮克斯')),g:!!cov(find('郭永佳')),f:!!cov(find('封飞宇')),s:!!cov(find('孙薪蕊')),cg:!!cov(find('常贵田')),cy:!!cov(find('陈涌泉')),m:!!cov(find('马驰·康云飞')),h:!!cov(find('朱绍文天桥献艺')),zz:!!cov(find('机智的鸡翅')),yx:!!cov(find('羽修')),jb:!!cov(find('煎饼果子'))},
    newCards:[find('金紫勋'),find('关英'),find('刘超凡'),find('杜翊豪')].map(c=>c?c.rare:'MISS'),
    rareChanges:{lipeng:find('李鹏').rare,dou:find('窦晨光').rare,chen:find('程柯深').rare,li:find('李春熠').rare,dabing:find('大兵').rare},
    zhaoRuNian:find('如此家长')?'spring':'MISS',
    spring2021:SPRING.filter(x=>x[0]==='2021').map(x=>x[1]),
    zbx:find('张伯鑫').data[4], gj:find('郭威').data[4], gj2:find('郭鹤鸣').data[5].slice(0,20),
    yjm:find('杨进明').data[5].slice(0,12), gj94:find('葛九四').data[5].slice(0,20),
    sunT:find('孙弢').data[5].slice(0,18), mbr:find('马博瑞').data[4],
    masterLjj:MASTERS.filter(m=>m[0]==='刘俊杰').map(m=>m[1]),
    masterZb:MASTERS.find(m=>m[0]==='张斌'&&m[1]==='张峰岩')?.data||MASTERS.filter(m=>m[0]==='张斌').length
  };
});
console.log(JSON.stringify(t,null,1));
console.log('ERRORS:',errors.length?errors:'none');
await browser.close();
