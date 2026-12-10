/** v12.71 验证：张三禄单列一档、朱绍文为相声传承之始（也无师父）、代拉同辈、图鉴性能不回退 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL=process.argv[2]||'http://127.0.0.1:4221/index.html?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;
const ok=(n,c,i)=>{console.log((c?'PASS ':'FAIL ')+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{try{localStorage.setItem('ann_v12490','1')}catch(e){}});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,300)));
await p.goto(URL,{waitUntil:'load',timeout:120000});
await p.waitForTimeout(9000);
await p.evaluate(()=>{
  try{dismissDisclaimer()}catch(e){}
  try{$('annMask').style.display='none'}catch(e){}
  document.querySelectorAll('.sheet.on,.mask.on').forEach(x=>x.classList.remove('on'));
});

const r=await p.evaluate(()=>{
  const idx=genIndex(),out={edges:LIN_EDGES.length};
  const d=k=>idx.depth[k];
  out.zsl=d('actor:张三禄');out.zsw=d('actor:朱绍文');out.dfs=d('actor:东方朔');
  out.ayt=d('actor:阿彦涛');out.sch=d('actor:沈春和');
  out.zslCard=!!ALL.find(x=>x.key==='actor:张三禄');
  out.zslDesc=((ALL.find(x=>x.key==='actor:张三禄')||{}).data||[])[5]||'';
  out.bucket={};
  ['actor:张三禄','actor:朱绍文','actor:东方朔','actor:阿彦涛','actor:沈春和'].forEach(k=>{
    const c=ALL.find(x=>x.key===k);
    out.bucket[k]=c?genBucketOf(c,idx):null;
  });
  const kid=LIN_EDGES.find(e=>e.parent_key==='actor:沈春和'&&e.rel!=='daila'&&e.rel!=='fuzi'&&e.rel!=='haiqing'&&e.parent_key!==LIN_PSEUDO);
  out.schKid=kid?{k:kid.child_key,d:d(kid.child_key)}:null;
  const labelOf=(k)=>{
    const c=ALL.find(x=>x.key===k);if(!c)return null;
    const cell=gridCellNode(c);const el=cell.querySelector('.clin');return el?el.textContent:null;
  };
  out.lblZsl=labelOf('actor:张三禄');
  out.lblDfs=labelOf('actor:东方朔');
  out.lblZsw=labelOf('actor:朱绍文');
  const slotHtml=(k)=>{
    const c=ALL.find(x=>x.key===k);if(!c)return null;
    const el=buildLinSlot(c);
    const rows=[...el.querySelectorAll('.linVal')].map(x=>x.innerText.replace(/\s+/g,' ').trim());
    return {first:rows[0]||'',rows:rows,all:el.innerText.replace(/\s+/g,' ').trim()};
  };
  out.slotZsl=slotHtml('actor:张三禄');
  out.slotZsw=slotHtml('actor:朱绍文');
  out.slotDfs=slotHtml('actor:东方朔');
  /* 祖师拦截：谁都不能填张三禄为师父 */
  out.blockZsl=linFakeMasterMsg('actor:张三禄','actor:朱绍文');
  out.blockZsl2=linFakeMasterMsg('actor:张三禄','actor:岳云鹏');
  return out;
});
ok('总谱已拉到', r.edges>1000, r.edges);
ok('张三禄不在任何一代（depth=null）', r.zsl===null||r.zsl===undefined, r.zsl);
ok('朱绍文＝第 1 代（depth 0）', r.zsw===0, r.zsw);
ok('阿彦涛与朱绍文同辈', r.ayt===0, r.ayt);
ok('沈春和与朱绍文同辈', r.sch===0, r.sch);
ok('沈春和后代为第 2 代', r.schKid&&r.schKid.d===1, r.schKid);
ok('张三禄卡在卡池里', r.zslCard===true, r.zslCard);
ok('张三禄卡简介已改口径', /单列一档/.test(r.zslDesc)&&!/开山鼻祖/.test(r.zslDesc), r.zslDesc.slice(0,60));
ok('张三禄落「单列一档」桶', r.bucket['actor:张三禄']&&r.bucket['actor:张三禄'].t==='张三禄 · 单列一档', r.bucket['actor:张三禄']);
ok('朱绍文落「第 1 代」桶', r.bucket['actor:朱绍文']&&r.bucket['actor:朱绍文'].t==='第 1 代', r.bucket['actor:朱绍文']);
ok('东方朔落「传说祖师」桶', r.bucket['actor:东方朔']&&r.bucket['actor:东方朔'].t==='传说祖师 · 无师承', r.bucket['actor:东方朔']);
ok('小标：张三禄 无 · 单列一档', r.lblZsl==='师承:无 · 单列一档', r.lblZsl);
ok('小标：东方朔 无 · 传说祖师', r.lblDfs==='师承:无 · 传说祖师', r.lblDfs);
ok('小标：朱绍文 无 · 开创者', r.lblZsw==='师承:无 · 开创者', r.lblZsw);
ok('详情：张三禄 无师承 + 单列一档 + 无师无徒', /无师承/.test(r.slotZsl.first)&&/单列一档/.test(r.slotZsl.first)&&/无师无徒/.test(r.slotZsl.first), r.slotZsl.first);
ok('详情：张三禄不再显示「海清」行', !r.slotZsl.rows.some(x=>x.includes('海清')), r.slotZsl.rows);
ok('详情：朱绍文 无师承 + 开创者', /无师承/.test(r.slotZsw.first)&&/开创者/.test(r.slotZsw.first), r.slotZsw.first);
ok('详情：朱绍文不显示张三禄为师父', !/张三禄/.test(r.slotZsw.all), r.slotZsw.all.slice(0,80));
ok('详情：朱绍文不再并列「不可考」', !r.slotZsw.rows.some(x=>x.includes('不可考')), r.slotZsw.rows);
ok('详情：东方朔 无师承 + 传说祖师', /无师承/.test(r.slotDfs.first)&&/传说祖师/.test(r.slotDfs.first), r.slotDfs.first);
ok('提交拦截：张三禄不能当师父（朱绍文也不行）', !!r.blockZsl, r.blockZsl);
ok('提交拦截：张三禄不能当师父（其他人）', !!r.blockZsl2, r.blockZsl2);

// ---- 图鉴渲染：行为 + 性能 ----
const g=await p.evaluate(()=>{
  const t=(fn)=>{const a=performance.now();fn();return +(performance.now()-a).toFixed(1)};
  const out={};
  ALL.slice(0,900).forEach(c=>{if(!save.got[c.key])save.got[c.key]=1});
  out.got=Object.keys(save.got).length;
  out.rare=t(()=>{curSortMode='rare';buildGrid()});
  out.py=t(()=>{curSortMode='py';buildGrid()});
  out.gen=t(()=>{curSortMode='gen';buildGrid()});
  out.cells0=document.querySelectorAll('#grid .cell').length;
  out.more=!!document.querySelector('#grid .moreCells');
  out.moreTxt=(document.querySelector('#grid .moreCells')||{}).textContent;
  gridMount(GRID_BATCH*2);
  out.cells1=document.querySelectorAll('#grid .cell').length;
  let guard=0;while(document.querySelector('#grid .moreCells')&&guard++<40)gridMount(GRID_BATCH*3);
  out.cellsAll=document.querySelectorAll('#grid .cell').length;
  out.moreGone=!document.querySelector('#grid .moreCells');
  curSearch='侯宝林';buildGrid();
  out.searchCells=document.querySelectorAll('#grid .cell').length;
  curSearch='';
  curSortMode='gen';buildGrid();
  const secs=genSections({},ALL.filter(c=>true));
  out.heads=secs.map(s=>s.gen);
  out.rareStat=$('rareStat').children.length;
  return out;
});
ok('900 张已拥有时「按稀有度」<300ms', g.rare<300, g.rare);
ok('900 张已拥有时「按拼音」<300ms', g.py<300, g.py);
ok('900 张已拥有时「按辈分」<300ms', g.gen<300, g.gen);
ok('首屏只挂一批（<= 125 格）', g.cells0<=125, g.cells0);
ok('出现「加载更多」', g.more&&/还有 \d+ 张/.test(g.moreTxt||''), g.moreTxt);
ok('点两次后格子增多', g.cells1>g.cells0, {a:g.cells0,b:g.cells1});
ok('加载到底后按钮消失', g.moreGone, {cells:g.cellsAll});
ok('搜索仍生效（侯宝林）', g.searchCells>0, g.searchCells);
ok('桶顺序：传说祖师→张三禄单列一档→第1代', g.heads[0]==='传说祖师 · 无师承'&&g.heads[1]==='张三禄 · 单列一档'&&g.heads[2]==='第 1 代', g.heads.slice(0,5));
ok('末桶是「未拥有」', g.heads[g.heads.length-1]==='未拥有', g.heads.slice(-3));
ok('稀有度统计仍在', g.rareStat>0, g.rareStat);
ok('无页面脚本错误', errs.length===0, errs.slice(0,3));
await b.close();
console.log('\n失败 '+fail);
process.exit(fail?1:0);
