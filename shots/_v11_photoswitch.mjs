import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=req('playwright-core');
const BASE=process.env.BASE||'http://127.0.0.1:4186/index.html';
let PASS=0,FAIL=0;const ok=(n,v,i)=>{console.log((v?'✓':'✗')+' '+n+(i?'  ['+i+']':''));v?PASS++:FAIL++};

/* 两张明显不同的 1x1 图（dataURI），模拟相册两张照片 */
const P1='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';
const P2='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
await p.goto(BASE,{waitUntil:'load',timeout:45000});
await p.waitForTimeout(2600);
await p.evaluate(()=>{localStorage.setItem('ann_v1100','1');const a=document.getElementById('annMask');if(a)a.style.display='none';const ok=document.getElementById('okBtn');if(ok)ok.click();const mk=document.getElementById('mask');if(mk)mk.classList.add('hidden')});
await p.waitForTimeout(400);

/* 找一张 SSR+ 有照片的卡，注入两张不同照片的相册 */
const setup=await p.evaluate(([P1,P2])=>{
  const c=ALL.find(x=>['SSR','UR','SH'].includes(x.rare)&&cardText(x).img);
  if(!c)return {found:false};
  window.__tc=c;
  OVR_ALBUM[c.key]=[P1,P2];
  OVR_FULL[c.key]=true;
  DETAIL_CTX=[c];DETAIL_IDX=0;renderDetail();
  document.getElementById('detailSheet').classList.add('on');
  return {found:true,name:c.name,rare:c.rare,key:c.key};
},[P1,P2]);
ok('找到 SSR+ 有照片的测试卡', setup.found, setup.name+'/'+setup.rare);
await p.waitForTimeout(3000);/* 等 WebGL 光栅增强完成 */

/* 初始：.p-holo 存在 + 置顶照片 st0 + __holo.photoSrc 指向 st0 的 src */
const init=await p.evaluate(()=>{
  const face=document.querySelector('#detailSheet .card-face')||document.querySelector('.card-face');
  const art=face&&face.querySelector('.card-art');
  if(!art)return {art:false};
  const hol=art.querySelector('.p-holo');
  const stack=art.querySelector('.artStack');
  const imgs=stack?[...stack.querySelectorAll('img')]:[];
  const st0=imgs.find(im=>im.classList.contains('st0'))||imgs[0];
  return {art:true,holo:!!hol,hasClass:art.classList.contains('has-holo'),
    n:imgs.length,st0src:(st0&&st0.getAttribute('src')||''),
    photoSrc:(art.__holo&&art.__holo.photoSrc||''),
    match:!!(art.__holo&&st0&&art.__holo.photoSrc===st0.getAttribute('src'))};
});
ok('光栅已增强（.p-holo 存在）', init.holo, 'hasClass='+init.hasClass);
ok('相册注入 2 张照片', init.n===2, 'n='+init.n);
ok('初始 photoSrc 指纹 = 置顶 st0 照片', init.match, 'st0='+init.st0src+' vs '+init.photoSrc);

/* 模拟滑动换照片：把 st0 落到第二张 img 上（等同 bindArtSwipe 的 apply()） */
const before=await p.evaluate(()=>{
  const art=document.querySelector('#detailSheet .card-face .card-art')||document.querySelector('.card-face .card-art');
  const imgs=[...art.querySelectorAll('.artStack img')];
  const oldTop=imgs.findIndex(im=>im.classList.contains('st0'));
  const newTop=(oldTop+1)%imgs.length;
  imgs.forEach((im,i)=>{const rel=(i-newTop+imgs.length)%imgs.length;im.className='st'+Math.min(rel,3)});
  const st0=imgs[newTop];
  return {oldTop,newTop,newSrc:st0.getAttribute('src')};
});
await p.waitForTimeout(900);/* 等 mo3 的 180ms debounce + buildLayers */

const after=await p.evaluate(()=>{
  const art=document.querySelector('#detailSheet .card-face .card-art')||document.querySelector('.card-face .card-art');
  const imgs=[...art.querySelectorAll('.artStack img')];
  const st0=imgs.find(im=>im.classList.contains('st0'));
  return {photoSrc:(art.__holo&&art.__holo.photoSrc||''),
    st0src:(st0&&st0.getAttribute('src')||''),
    match:!!(art.__holo&&st0&&art.__holo.photoSrc===st0.getAttribute('src'))};
});
ok('滑动换照片后 photoSrc 指纹更新到新置顶图', after.match, 'after='+after.photoSrc+' st0='+after.st0src);
ok('换图前后指纹确实不同', init.photoSrc!==after.photoSrc, init.photoSrc+' → '+after.photoSrc);
ok('全程零报错', errs.length===0, errs.join('|').slice(0,160));

console.log('滑动换照片光栅验证：'+PASS+' 通过 / '+FAIL+' 失败');
await b.close();process.exit(FAIL?1:0);
