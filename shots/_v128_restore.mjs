/* v12.8 找回玩家存档：按截图 1402/1422 稀有度分布重建存档并写入云库
   图鉴口径：总 1422 = ALL(1425) − 2 SH（未融铸不占位）− 1 ki 隐藏卡 */
import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');

/* 截图稀有度分布 */
const HER={SH:0,SX:1,H:10,ZR:1,X:16,UR:24,SSR:178,SR:404,R:372,N:396};
const TARGET=1402;
const CODE='HF1402K9M4';

const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage();
p.on('dialog',async d=>{try{await d.accept()}catch(_){}});
await p.goto('http://127.0.0.1:4190/index.html',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(2500);
await p.evaluate(()=>{const m=document.getElementById('annMask');if(m&&m.style.display!=='none')document.getElementById('annOk').click();const d=document.getElementById('mask');if(d&&!d.classList.contains('hidden'))document.getElementById('okBtn').click()});

const info=await p.evaluate(()=>({
  total:ALL.length,
  byRare:Object.fromEntries(['SH','SX','H','ZR','X','UR','SSR','SR','R','N'].map(rr=>[rr,ALL.filter(c=>c.rare===rr).map(c=>({key:c.key,name:c.name}))])),
  kiKey:(typeof EXCL_KEYS!=='undefined'&&EXCL_KEYS[0])||null,
  authorKey:AUTHOR_CARD?AUTHOR_CARD.key:null,
  codexN:codexAll().length
}));
console.log('全卡:',info.total,'· 图鉴口径:',info.codexN,'（截图 1422）· kiKey:',info.kiKey);

/* 构建 got：SH/ki 不给；SX 只留 扒马褂(孔云龙版)；其余按缺口从列表末尾排除 */
const built=await p.evaluate(env=>{
  const {byRare,kiKey,authorKey}=env.info;const HER=env.HER;
  const got={};const excluded=[];const gaps={};
  for(const rr in HER){
    const list=byRare[rr];const gap=list.length-HER[rr];gaps[rr]=gap;
    if(gap<0)return {err:rr+' 缺口为负'};
    let ex;
    if(rr==='SX'){
      /* 只保留 扒马褂(孔云龙版) */
      ex=new Set(list.filter(c=>!(c.name.includes('扒马褂')&&c.name.includes('孔云龙'))).map(c=>c.key));
    }else{
      ex=new Set(list.slice(list.length-gap).map(c=>c.key));
    }
    /* ki 隐藏卡强制排除 */
    const kiHere=list.find(c=>c.key===kiKey);
    if(kiHere&&!ex.has(kiHere.key)&&ex.size>0){const last=[...ex].pop();ex.delete(last);ex.add(kiHere.key)}
    for(const c of list){
      if(ex.has(c.key)){excluded.push(rr+' 缺:'+c.name);continue}
      got[c.key]=1;
    }
  }
  return {got,excluded,gaps,n:Object.keys(got).length};
},{info,HER});
if(built.err){console.log('❌',built.err);process.exit(1)}
console.log('构建 got:',built.n,'张（目标 '+TARGET+'）· 缺口',JSON.stringify(built.gaps));
built.excluded.forEach(x=>console.log('  - '+x));
if(built.n!==TARGET){console.log('❌ 数量不匹配');process.exit(1)}

/* 复核稀有度分布 */
const check=await p.evaluate(got=>{
  const cnt={};
  Object.keys(got).forEach(k=>{const c=ALL.find(x=>x.key===k);if(c)cnt[c.rare]=(cnt[c.rare]||0)+1});
  const codex=codexAll().length;
  return {cnt,codex};
},built.got);
console.log('复核分布:',JSON.stringify(check.cnt),'· 图鉴进度 '+built.n+'/'+check.codex);
let bad=false;
for(const rr in HER){if((check.cnt[rr]||0)!==HER[rr]){bad=true;console.log('❌ '+rr+': '+check.cnt[rr]+' vs 截图 '+HER[rr])}}
if(bad)process.exit(1);

/* 写入云库（码 = 她的存档码，开启自动备份） */
const put=await p.evaluate(async env=>{
  const {got,CODE}=env;
  save.got=got;
  save.seen=Object.assign({},got);
  save.draws=30000;
  save.man=20000;
  save.chu=8;
  save.lv=8000;save.exp=20000000;
  save.cloud={on:true,code:CODE};
  save._t=Date.now();
  try{CODEX_ALL=codexAll()}catch(e){}
  const {error}=await cloud.database.rpc('xs_save_put',{p_code:CODE,p_data:JSON.parse(JSON.stringify(save))});
  return error?{err:error.message||String(error)}:{ok:true};
},{got:built.got,CODE});if(put.err){console.log('❌ 上传失败:',put.err);process.exit(1)}
console.log('\n✅ 存档已写入云库 · 码:',CODE);

/* 模拟她本人「找回存档」验证 */
const back=await p.evaluate(async CODE=>{
  const {data,error}=await cloud.database.rpc('xs_save_get',{p_code:CODE});
  if(error)return{err:String(error.message||error)};
  if(!data)return{err:'存档为空'};
  const cnt={};let n=0;
  Object.keys(data.got||{}).forEach(k=>{const c=ALL.find(x=>x.key===k);n++;if(c)cnt[c.rare]=(cnt[c.rare]||0)+1});
  return {n,cnt,draws:data.draws,man:data.man,chu:data.chu,cloud:data.cloud,
    sx:Object.keys(data.got).filter(k=>k.startsWith('sx:')).map(k=>(ALL.find(x=>x.key===k)||{}).name),
    sh:Object.keys(data.got).filter(k=>{const c=ALL.find(x=>x.key===k);return c&&c.rare==='SH'}).length,
    ki:!!data.got[(typeof EXCL_KEYS!=='undefined'&&EXCL_KEYS[0])||'__none__']};
},CODE);
if(back.err){console.log('❌ 验证失败:',back.err);process.exit(1)}
console.log('找回验证: '+back.n+' 张 · 分布 '+JSON.stringify(back.cnt));
console.log('  draws='+back.draws+' man='+back.man+' chu='+back.chu+' cloud='+JSON.stringify(back.cloud));
console.log('  SX: '+back.sx.join(',')+' · SH: '+back.sh+' · ki隐藏卡: '+(back.ki?'有':'无'));
await b.close();
console.log('\n===== 完成 =====');
