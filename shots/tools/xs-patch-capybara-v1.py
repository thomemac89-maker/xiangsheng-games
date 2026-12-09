# -*- coding: utf-8 -*-
"""v12.51 张天奇 · 卡皮巴拉探头（专属特效外挂层）
按 pack-lab/SPEC-capybara-fx.md 施工：仅 actor:张天奇 生效，8888 蔓购买，
点击卡面触发一次 4s 探头动画，图鉴小图零开销。

自包含，可整体移除；主工程混淆重建后重跑本脚本即可恢复。
- 样式/脚本用 <style id="capy-css"> / <script id="capy-js"> 追加，不碰主工程 JS 逻辑。
- 扣款/提示经主 script 块内的 window.__XS_CAPY__ 桥接（同块混淆，符号表共享）。
- 素材 WebP 动画以 data URI 内联，file:// 下无跨源/canvas 污染。
- 写文件用 LF（CRLF 会弄坏与光栅卡共存的 GLSL）。
"""
import io, re, sys, os

_HERE = os.path.dirname(os.path.abspath(__file__))
URI = io.open(os.path.join(_HERE, 'capybara.b64'), encoding='utf-8').read().strip()
assert URI.startswith('data:image/webp;base64,'), 'capybara.b64 不是 WebP data URI'
assert '</script' not in URI.lower(), '素材里出现 </script，会截断内联脚本'

CSS = r'''
/* ===== v12.51 卡皮巴拉探头 · 专属特效（仅张天奇） =====
   .card-face 自带 position:absolute + overflow:hidden，卡皮巴拉沉到整张卡底边，
   下半截被卡沿裁掉，形成「探头搭在边缘」；z-index 高于名字栏（.cname 为 2）。 */
.capy-layer{position:absolute;left:0;right:0;bottom:-12%;z-index:6;pointer-events:none;
  display:flex;justify-content:center;opacity:0;transition:opacity .18s}
.capy-layer img{width:88%;max-width:320px;filter:drop-shadow(0 10px 16px rgba(0,0,0,.65))}
.capy-layer.show{opacity:1}
.capy-buy{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;max-width:300px;
  margin:8px auto 0;padding:10px 14px;border:1px solid #d8b972;border-radius:12px;
  background:linear-gradient(160deg,#3b2a12,#1b1207);color:#ffe6ad;
  font:700 12.5px var(--kai);letter-spacing:.5px;cursor:pointer;
  box-shadow:0 6px 18px -10px #000;transition:transform .15s}
.capy-buy:active{transform:scale(.97)}
.capy-buy.owned{background:linear-gradient(160deg,#2c3a28,#1a2418);color:#bfd0b8;border-color:#5a7050;box-shadow:none}
'''

JS = r'''<script id="capy-js">
/* ===== v12.51 卡皮巴拉探头（自包含，可整体移除） =====
   WebP 动画自带「升起→露脸→缩回」全过程，页面端只控制显隐，不叠加 translateY。 */
(function(){
'use strict';
var KEY='actor:张天奇', PRICE=8888, STORE='xs_capy_fx_v1';
var URI='__URI__';
var playing=false;

function owned(){
  try{var o=JSON.parse(localStorage.getItem(STORE)||'{}')||{};return !!o[KEY]}catch(e){return false}
}
function setOwned(){
  try{var o=JSON.parse(localStorage.getItem(STORE)||'{}')||{};o[KEY]=true;
    localStorage.setItem(STORE,JSON.stringify(o))}catch(e){}
}
function notify(m){
  var b=window.__XS_CAPY__;
  if(b&&b.toast)b.toast(m);else{try{alert(m)}catch(e){}}
}
function man(){
  var b=window.__XS_CAPY__;return (b&&b.man)?b.man():0;
}
function pay(){
  var b=window.__XS_CAPY__;
  if(b&&b.pay)return b.pay(PRICE);
  /* 降级：无桥接时（如未重建的测试服）直接改本机存档并重载，主工程重启后读到扣过的蔓 */
  try{
    var K='xs_cards_v4',o=JSON.parse(localStorage.getItem(K)||'{}')||{};
    if((o.man|0)<PRICE)return false;
    o.man=(o.man|0)-PRICE;localStorage.setItem(K,JSON.stringify(o));
    setOwned();setTimeout(function(){location.reload()},650);return true;
  }catch(e){return false}
}
/* 只认大卡 .card-face（详情/抽卡），图鉴 .cell 小图没有这层，天然零开销 */
function isTarget(face){
  var d=face.querySelector('[data-card]');
  if(d&&d.getAttribute('data-card')===KEY)return true;
  var n=face.querySelector('.cname');
  return !!(n&&n.textContent.replace(/\s/g,'')==='张天奇');
}
function ensureLayer(face){
  if(face.__capyLayer)return face.__capyLayer;
  var l=document.createElement('div');l.className='capy-layer';
  var im=document.createElement('img');im.src=URI;im.alt='';im.setAttribute('aria-hidden','true');
  l.appendChild(im);face.appendChild(l);
  face.__capyLayer=l;return l;
}
function play(face){
  if(!owned()){notify('需先花 '+PRICE+' 蔓购买「卡皮巴拉探头」专属特效');return}
  if(playing)return;playing=true;
  var l=ensureLayer(face);
  l.classList.remove('show');void l.offsetWidth;l.classList.add('show');
  setTimeout(function(){l.classList.remove('show');playing=false},4000);
}
function setText(el,t){if(el.textContent!==t)el.textContent=t}
function updateBuy(b){
  if(!b)return;
  if(owned()){
    if(!b.classList.contains('owned'))b.classList.add('owned');
    setText(b,'🐹 卡皮巴拉探头 · 已拥有');
  }else{
    if(b.classList.contains('owned'))b.classList.remove('owned');
    setText(b,'🐹 卡皮巴拉探头 · '+PRICE+' 蔓（当前 '+man()+' 蔓）');
  }
}
function syncBuy(){
  var host=document.getElementById('detailBody');
  if(!host)return;
  var old=host.querySelector('.capy-buy');
  /* 详情已关闭时不留按钮：否则 detailBody 里残留上一张卡（张天奇）的 DOM，
     下次搜别的卡但没点进详情时会看到「已拥有」按钮挂在一个看不见的弹层里。 */
  var sheet=document.getElementById('detailSheet');
  if(!sheet||!sheet.classList.contains('on')){if(old)old.remove();return}
  var f=host.querySelector('.card-face');
  if(!f||!isTarget(f)){if(old)old.remove();return}
  if(old){updateBuy(old);return}
  var b=document.createElement('button');b.className='capy-buy';b.type='button';
  b.onclick=function(e){
    e.stopPropagation();
    if(owned()){notify('已拥有「卡皮巴拉探头」专属特效');return}
    if(man()<PRICE){notify('蔓不够 · 还差 '+(PRICE-man())+' 蔓');return}
    if(!confirm('花 '+PRICE+' 蔓为「张天奇」购入「卡皮巴拉探头」专属特效？'))return;
    if(!pay(PRICE)){notify('扣款失败，请稍后再试');return}
    setOwned();updateBuy(b);notify('🐹 已购入「卡皮巴拉探头」· 点卡面即可召唤');
  };
  host.appendChild(b);updateBuy(b);
}
function scan(){
  var faces=document.querySelectorAll('.card-face');
  for(var i=0;i<faces.length;i++){
    if(isTarget(faces[i]))ensureLayer(faces[i]);
  }
  syncBuy();
}
/* 捕获阶段先拦一次：主工程 flip.onclick 会在冒泡阶段把卡翻到背面，
   正在播放的卡皮巴拉会被整张翻走（实测截图只剩「相」字卡背）。
   仅当「已购买 + 卡片在正面 + 点的不是按钮」时拦下这次点击改为播放；
   未购买或卡已翻到背面则放行，保留原本点卡面翻看卡背的能力。 */
document.addEventListener('click',function(e){
  var t=e.target;
  if(!t||!t.closest)return;
  if(t.closest('button,.capy-buy,.descMore'))return;
  var face=t.closest('.card-face');
  if(!face||!isTarget(face))return;
  if(!owned())return;
  var flip=face.closest('.dcard3d');
  if(flip&&flip.classList.contains('flipped'))return;
  e.stopPropagation();
  play(face);
  setTimeout(scan,80);
},true);
/* 冒泡阶段：事件委托，一次绑定，详情页反复重建 DOM 也不会丢。
   不用 MutationObserver —— 本层自己会改 textContent / append 节点，observer 会被自己的
   改动反复唤醒形成死循环，把主线程占死（p.evaluate 永不返回、真机页面卡死）。 */
document.addEventListener('click',function(e){
  var t=e.target;
  if(!t||!t.closest)return;
  /* 购买按钮由自身 onclick 处理；其它按钮与「全文」入口不触发探头 */
  if(t.closest('.capy-buy,button,.descMore'))return;
  var face=t.closest('.card-face');
  if(face&&isTarget(face))play(face);
  setTimeout(scan,80);   /* 点开详情后尽快补上购买按钮 */
},false);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',scan);
scan();
setInterval(scan,600);
})();
</script>
'''


def patch(path):
    s = io.open(path, encoding='utf-8', newline='').read()
    # 幂等：移除本层旧块（支持重打）
    s2 = re.sub(r'<style id="capy-css">.*?</style>\n?', '', s, flags=re.S)
    s2 = re.sub(r'<script id="capy-js">.*?</script>\n?', '', s2, flags=re.S)
    style = '<style id="capy-css">' + CSS + '</style>'
    js = JS.replace('__URI__', URI)
    i = s2.find('</style>')
    assert i > 0, '找不到首个 </style>: ' + path
    s2 = s2[:i + 8] + '\n' + style + s2[i + 8:]
    j = s2.rindex('</body>')
    assert j > 0, '找不到 </body>: ' + path
    s2 = s2[:j] + js + s2[j:]
    # 统一 LF（Windows 文本模式会把 \n 写成 \r\n，混进 GLSL 会坏）
    s2 = s2.replace('\r\n', '\n')
    io.open(path, 'w', encoding='utf-8', newline='').write(s2)
    print('OK:', path, len(s2) // 1024, 'KB')


_ROOT = os.environ.get('XS_ROOT', 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15')
_TARGETS = [
    os.path.join(_ROOT, 'deploy-xs', 'index.html'),
    os.path.join(_ROOT, 'deploy-xs', 'xiangsheng-single.html'),
    os.path.join(_ROOT, 'deploy-xs-test', 'index.html'),
    os.path.join(_ROOT, 'deploy-xs-test', 'xiangsheng-single.html'),
]
if len(sys.argv) > 1:
    _TARGETS = sys.argv[1:]
for _t in _TARGETS:
    if os.path.exists(_t):
        patch(_t)
    else:
        print('SKIP(不存在):', _t)
