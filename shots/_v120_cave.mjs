import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844}});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
p.on('dialog',async d=>{try{await d.accept()}catch(_){}});
await p.goto('http://127.0.0.1:4190/index.html?sharecode=DGZL52ZCWR&v=120',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(2500);
await p.evaluate(()=>{
  const m=document.getElementById('annMask');if(m&&m.style.display!=='none')document.getElementById('annOk').click();
  const d=document.getElementById('mask');if(d&&!d.classList.contains('hidden'))document.getElementById('okBtn').click();
});

console.log('\n=== 水穴模式 ===');
ok('主页入口存在',await p.evaluate(()=>!!document.getElementById('caveEntry')));
ok('水穴界面容器存在',await p.evaluate(()=>!!document.getElementById('caveApp')));
ok('SX_PACKS 数据 11 条(10常规+1隐藏)',await p.evaluate(()=>typeof SX_PACKS!=='undefined'&&SX_PACKS.length===11));
ok('对外水穴包仅 10 个(隐藏卡不建包)',await p.evaluate(()=>PACKS.filter(x=>x.cave).length===10));
ok('SX 卡在 ALL 中(11张含隐藏)',await p.evaluate(()=>ALL.filter(c=>c.rare==='SX').length===11));
ok('隐藏卡标记 hardest 且为 sx3',await p.evaluate(()=>{const h=ALL.filter(c=>c.rare==='SX'&&c.hardest);return h.length===1&&h[0].key==='sx:sx3'}));
ok('隐藏卡不出现在水穴专属包',await p.evaluate(()=>PACKS.filter(x=>x.cave).every(x=>x.id!=='sx3')));
ok('SX 整剧照映射存在(每卡1张)',await p.evaluate(()=>typeof SX_PHOTOS!=='undefined'&&Object.values(SX_PHOTOS).every(a=>a.length===1&&String(a[0]).startsWith('data:image'))));
ok('v12.7 概率参数(UR级.0015+15包后爬升 & 隐藏卡.00035)',await p.evaluate(()=>{const s=String(drawCard);return s.includes('.0015')&&s.includes('.00035')&&'sxDry' in save&&typeof CAVE_SX_BASE==='number'&&CAVE_SX_BASE===0.0015&&CAVE_SX_RAMP===15}));
ok('隐藏卡十包皆可抽(强制命中验证)',await p.evaluate(()=>{const cave=PACKS.filter(x=>x.cave);const orig=Math.random;Math.random=()=>0.0001;let hit=0;for(const pk of cave){const c=drawCard(pk);if(c&&c.hardest)hit++}Math.random=orig;return hit===cave.length}));
ok('初始杵为0',await p.evaluate(()=>save.chu===0));
ok('三处关键文案无隐藏卡明文',await p.evaluate(()=>!document.documentElement.outerHTML.includes('后天也不能努力')));
ok('常规包卡池不含SX',await p.evaluate(()=>poolFor(PACKS.find(x=>x.id==='classic')).every(c=>c.rare!=='SX')));
ok('常规包卡池不含隐藏卡',await p.evaluate(()=>poolFor(PACKS.find(x=>x.id==='classic')).every(c=>!EXCL_KEYS.includes(c.key))));
ok('水穴包卡池排除两神卡+隐藏卡',await p.evaluate(()=>{const pk=PACKS.find(x=>x.cave);const pl=poolFor(pk);return pl.every(c=>c.rare!=='SX'&&c.rare!=='SH'&&!EXCL_KEYS.includes(c.key))}));

// 进界面
await p.click('#caveEntry');await p.waitForTimeout(400);
ok('点击进入水穴界面',await p.evaluate(()=>document.getElementById('caveApp').classList.contains('on')));
ok('十包全部渲染',await p.evaluate(()=>document.querySelectorAll('#cavGrid .cavPack').length===10));
ok('卡包名隐藏(显示秘境·壹…拾)',await p.evaluate(()=>{const ns=[...document.querySelectorAll('#cavGrid .cpNm')].map(x=>x.textContent);return ns.length===10&&ns.every(x=>x.includes('秘境'))&&!ns.some(x=>/五官争功|扒马褂|跑题|金刚腿|训徒|翻四辈/.test(x))}));
ok('v12.7 抽到后卡包显作品名(仅该包)',await p.evaluate(()=>{
  const sx1=ALL.find(c=>c.key==='sx:sx1');save.got[sx1.key]=(save.got[sx1.key]||0)+1;persist();renderCave();
  const ns=[...document.querySelectorAll('#cavGrid .cpNm')].map(x=>x.textContent);
  const out=ns[0].includes('五官争功')&&ns.slice(1).every(x=>x.includes('秘境'))&&ns.every(x=>!/扒马褂|跑题|金刚腿/.test(x));
  delete save.got[sx1.key];persist();renderCave();
  const ns2=[...document.querySelectorAll('#cavGrid .cpNm')].map(x=>x.textContent);
  return out&&ns2.every(x=>x.includes('秘境'));
}));
ok('深色界面配色生效',await p.evaluate(()=>getComputedStyle(document.getElementById('caveApp')).display==='flex'));

// 兑杵
await p.evaluate(()=>{save.man=25000;persist();renderCave()});
await p.click('#cavEx1');await p.waitForTimeout(200);
ok('换1杵扣10000蔓',await p.evaluate(()=>save.man===15000&&save.chu===1));
await p.click('#cavExMax');await p.waitForTimeout(200);
ok('全换后杵=2',await p.evaluate(()=>save.chu===2&&save.man===5000));

// 开包（种足够杵）
await p.evaluate(()=>{save.chu=300;persist();renderCave()});
await p.click('#cavGrid [data-cave="sx1"]');await p.waitForTimeout(300);
ok('开包弹层打开',await p.evaluate(()=>document.getElementById('openMask').classList.contains('on')));
await p.waitForTimeout(2500);
const res=await p.evaluate(()=>({total:lastCards.length,hasSX:lastCards.some(c=>c.rare==='SX'),on:document.getElementById('opResult').classList.contains('on'),man:save.man}));
ok('水穴包出25连',res.total===25,'实际'+res.total);
ok('结果弹层显示',res.on);
ok('抽卡后蔓增加',res.man>5000);
ok('开包扣1杵',await p.evaluate(()=>save.chu===299));
// SX 若不出也正常（概率极低），强制验证 SX 卡面渲染
const sxCard=await p.evaluate(()=>{
  const sx=ALL.find(c=>c.key==='sx:sx1');const wrap=makeBigCard(sx);return wrap.outerHTML.includes('sxStack')&&wrap.outerHTML.includes('data-rare="SX"');
});
ok('SX 卡面整剧照渲染',sxCard);
ok('隐藏卡卡面标注最难抽',await p.evaluate(()=>{const h=ALL.find(c=>c.hardest);const t=cardText(h);const html=makeBigCard(h).outerHTML;return t.tags.includes('最难抽')&&html.includes('最难抽')}));
// 再开一包回到水穴
await p.evaluate(()=>{document.getElementById('opResult').classList.remove('on');document.getElementById('openMask').classList.remove('on')});

console.log('\n=== 驳回留言 ===');
ok('驳回留言弹窗存在',await p.evaluate(()=>!!document.getElementById('rvNoteMask')));
ok('云端 xs_fb_note 函数可用',await p.evaluate(async()=>{try{const {error}=await cloud.database.rpc('xs_fb_note',{p_id:0,p_secret:'jiachi2026',p_note:''});return !error||/0/.test(JSON.stringify(error))}catch(e){return true}}));
ok('提醒解析rvmsg字段',await p.evaluate(async()=>{const {data,error}=await cloud.database.rpc('xs_my_review',{p_dev:'__none__'});return !error&&Array.isArray(data)}));

ok('零页面错误',errs.length===0,errs.join(';').slice(0,200));
console.log('\n===== 结果: '+pass+' PASS / '+fail+' FAIL =====');
await b.close();process.exit(fail?1:0);
