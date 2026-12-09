import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const errs=[];

// 1) 新数据与稀有度
{
  const page=await browser.newPage();
  page.on('pageerror',e=>errs.push('data:'+e.message));
  await page.goto(URL);await page.waitForTimeout(350);
  const r=await page.evaluate(()=>{
    const n=['身骑白马','孙天','孙雪宁','张镨迩','梁明宇','孟鹤堂','周九良','秦霄贤','杨九郎','闫鹤祥','陶阳','史爱东','徐德亮'];
    const got={};n.forEach(x=>{const a=ACTORS.find(y=>y[0]===x);got[x]=a?a[2]:'缺失'});
    const inWomen=['孙雪宁','张镨迩'].every(x=>WOMEN.includes(x));
    const pair=PAIRS.some(p=>p[0]==='孙天'&&p[1]==='孙雪宁')&&PAIRS.some(p=>p[0]==='张镨迩'&&p[1]==='梁明宇');
    const dyR=['孟鹤堂','周九良','秦霄贤','杨九郎','闫鹤祥','陶阳','史爱东','徐德亮'].filter(n=>{const a=ACTORS.find(x=>x[0]===n);return a&&a[2]==='R'});
    return {got,inWomen,pair,dyR,actors:ACTORS.length,h:ALL.filter(c=>c.rare==='H').length};
  });
  console.log('数据:',JSON.stringify(r));
  const expect=['孙天','孙雪宁','张镨迩','梁明宇','孟鹤堂','周九良','秦霄贤','杨九郎','闫鹤祥','陶阳','史爱东','徐德亮'];
  if(r.got['身骑白马']!=='X') console.log('FAIL 身骑白马');
  if(expect.some(n=>r.got[n]!=='SR')) console.log('FAIL 新卡/评级');
  if(!r.inWomen||!r.pair) console.log('FAIL 女性池/搭档');
  if(r.dyR.length) console.log('FAIL 德云社仍有R:',r.dyR.join(','));
  if(r.h!==11) console.log('FAIL H数量',r.h);
  await page.close();
}

// 2) 万象归春：预置全H存档
{
  const ctx=await browser.newContext();
  await ctx.addInitScript(()=>{
    if(localStorage.getItem('_seed2'))return;
    localStorage.setItem('_seed2','1');
    const s=JSON.parse(localStorage.getItem('xs_cards_v4')||'{}');
    s.got=s.got||{};
    ['赵伟洲·枯木逢春','杨少华·杨光时代','马三立·逗你玩','侯宝林·夜行记','刘宝瑞·官场斗','马志明·大保镖','郭德纲·你要高雅','常宝堃·小蘑菇','苏文茂·文章会','马季·宇宙牌香烟','孟鹤堂·盘它'].forEach(n=>s.got['actor:'+n]=1);
    s.man=0;s.packs=s.packs||{};s.packs.golden=0;
    localStorage.setItem('xs_cards_v4',JSON.stringify(s));
  });
  const page=await ctx.newPage();
  page.on('pageerror',e=>errs.push('wx:'+e.message));
  await page.goto(URL);await page.waitForTimeout(1600);
  const r=await page.evaluate(()=>({
    on:document.getElementById('wxDialog').classList.contains('on'),
    title:document.querySelector('.wxTitle')?.textContent,
    names:document.querySelectorAll('#wxNames span').length,
    man:save.man,golden:save.packs.golden,wx:save.wx,
    stored:!!JSON.parse(localStorage.getItem('xs_cards_v4')).wx
  }));
  console.log('万象归春:',JSON.stringify(r));
  if(!r.on||r.title!=='万象归春'||r.names!==11||r.man!==8888||r.golden!==3||!r.wx||!r.stored) console.log('FAIL 万象归春');
  await page.evaluate(()=>document.getElementById('wxOk').click());
  const closed=await page.evaluate(()=>!document.getElementById('wxDialog').classList.contains('on'));
  if(!closed) console.log('FAIL 弹窗关闭');
  await page.reload();await page.waitForTimeout(1400);
  const again=await page.evaluate(()=>document.getElementById('wxDialog').classList.contains('on'));
  if(again) console.log('FAIL 重复触发');
  await ctx.close();
}

// 3) 老存档安全：新卡插入不影响已收藏卡 key
{
  const ctx=await browser.newContext();
  await ctx.addInitScript(()=>{
    if(localStorage.getItem('_seed3'))return;
    localStorage.setItem('_seed3','1');
    localStorage.setItem('xs_cards_v4',JSON.stringify({got:{'actor:马三立':3,'duo:马三立·侯宝林':2,'actor-500':1},draws:7}));
  });
  const page=await ctx.newPage();
  page.on('pageerror',e=>errs.push('old:'+e.message));
  await page.goto(URL);await page.waitForTimeout(500);
  const r=await page.evaluate(()=>({a:save.got['actor:马三立'],d:save.got['duo:马三立·侯宝林'],idx:save.got['actor:孙天']||0}));
  console.log('老存档:',JSON.stringify(r));
  if(r.a!==3||r.d!==2||r.idx!==0) console.log('FAIL 老存档');
  await ctx.close();
}

console.log('JS错误:',errs.length?errs.join(';'):'无');
await browser.close();
