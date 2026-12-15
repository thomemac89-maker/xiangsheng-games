# -*- coding: utf-8 -*-
import io
p = 'shots/index.html'
s = io.open(p, encoding='utf-8').read()

# 1) 开屏公告弹窗 → 停服致歉 / 云存档指引 / 回归补偿
a = s.index('  <div id="annMask"')
b = s.index('<script src="wbc-sdk.js"></script>', a)
new_ann = '''  <div id="annMask" class="apologyMask" style="display:none">
    <div class="apologyPanel">
      <div class="apologyHead">
        <div class="apologySeal">歉</div>
        <h2>致每一位来看笑林的朋友</h2>
        <div class="apologySub">停服说明 · 云存档指引 · 回归补偿</div>
      </div>
      <div class="apologyBody">
        <div class="apSec">
          <b>这几天发生了什么</b>
          <p>12 月 13 日起，原站点的云服务资源点数耗尽，云数据库被隔离，存档、换卡、榜单这些云端功能都停了。我们紧急重建了新站「笑林集卡」，把还能迁回的存档、卡池、换卡、师承等数据全部重新搭了起来。这几天让大家打不开、存不上、心里没底，特别特别抱歉。</p>
        </div>
        <div class="apSec">
          <b>先看云存档（重要）</b>
          <p>① <b>以前开过云存档</b>：点「去设置 / 找回云存档」输入原来的存档码找回即可，存档码不变，数据已经搬过来了。</p>
          <p>② <b>以前没开过云存档</b>：云端没有留下你的记录，旧号只能重新开始了，特别特别抱歉。</p>
          <p>③ <b>以后请一定开云存档</b>：起一个 4~12 位存档码，抽卡会自动上传，换手机、换微信也能找回。</p>
          <button class="apBtn ghost" id="apGoCloud">去设置 / 找回云存档</button>
        </div>
        <div class="apSec apGift">
          <b>一点心意，人人可领</b>
          <p>新站所有朋友——老玩家、重新开始的、新来的——都可领取：<b>8888 蔓</b> ＋ <b>满堂彩·十连包 ×20</b>（20 张十连抽卡包）。</p>
          <button class="apBtn gold" id="apClaim">领取补偿 · 8888 蔓 + 十连包 ×20</button>
          <div class="apClaimed" id="apClaimed">已领取 · 谢谢你还愿意回来</div>
        </div>
        <div class="apSec">
          <b>谢谢你们</b>
          <p>谢谢这段时间一直在等、在问、在帮着看问题的每一位，也谢谢还愿意继续支持的朋友。除了笑林集卡，鼓曲抽卡站和搭档江湖也都还在，欢迎常来玩。我们会把这儿继续好好做下去。</p>
        </div>
      </div>
      <button class="apBtn gold apCloseBtn" id="annOk">知道了，去抽卡</button>
    </div>
  </div>
'''
s = s[:a] + new_ann + s[b:]

# 2) 底部公告 JS → 补偿领取 + 首页常驻入口
old_start = s.index('/* v12.51 开屏弹窗互斥')
old_end = s.index('aInit();', old_start)
new_js = '''/* v12.90 停服致歉 · 云存档引导 · 回归补偿：每个版本自动弹一次，首页常驻入口可再打开 */
const ANN_KEY='ann_v1215';
const COMP_MAN=8888,COMP_TEN=20;
function compClaimed(){return !!(save.comp1215)}
function renderCompBtn(){
  const cl=$('apClaim'),cd=$('apClaimed'),bs=$('apBarSub');
  const done=compClaimed();
  if(cl){cl.style.display=done?'none':'';cl.disabled=done}
  if(cd)cd.style.display=done?'block':'none';
  if(bs)bs.textContent=done?'补偿已领取 · 云存档指引仍可查看':'云存档指引 · 人人可领 8888 蔓 + 十连包 ×20';
}
function markAnnRead(){try{localStorage.setItem(ANN_KEY,'1')}catch(e){}}
function openApology(){const m=$('annMask');if(m)m.style.display='block';renderCompBtn()}
function closeApology(){const m=$('annMask');if(m)m.style.display='none';markAnnRead()}
function claimComp(){
  if(compClaimed()){toast('补偿已经领过了');renderCompBtn();return}
  save.man=(save.man|0)+COMP_MAN;
  save.packs=save.packs||{};
  save.packs.ten=(save.packs.ten|0)+COMP_TEN;
  save.comp1215=true;
  save._t=Date.now();
  try{localStorage.setItem(SKEY,JSON.stringify(save))}catch(e){}
  try{persistNow()}catch(e){try{persist()}catch(_){}}
  try{renderLevel()}catch(e){}
  try{renderPacks()}catch(e){}
  try{if($('shopSheet')&&$('shopSheet').classList.contains('on'))renderShop()}catch(e){}
  markAnnRead();renderCompBtn();
  toast('补偿已到账：蔓 +8888 · 满堂彩十连包 ×20');
}
(function initApology(){
  if(location.hash==='#admin'){try{const b=$('apologyBar');if(b)b.style.display='none'}catch(e){}}
  let seen=false;try{seen=localStorage.getItem(ANN_KEY)==='1'}catch(e){}
  if(location.hash!=='#admin'&&!seen&&save.seen)openApology();
  if($('annOk'))$('annOk').onclick=()=>{closeApology();toast('欢迎回来，慢慢抽')};
  if($('apClaim'))$('apClaim').onclick=claimComp;
  if($('apologyOpen'))$('apologyOpen').onclick=openApology;
  if($('apGoCloud'))$('apGoCloud').onclick=()=>{
    closeApology();
    try{
      document.querySelectorAll('.sheet.on').forEach(x=>x.classList.remove('on'));
      const rs=$('ruleSheet');if(rs)rs.classList.add('on');
      setTimeout(()=>{try{const b=$('cloudSaveBox');if(b&&b.scrollIntoView)b.scrollIntoView({behavior:'smooth',block:'center'})}catch(e){}},120);
      try{renderCloudSave()}catch(e){}
      toast('在「云端存档」里开启或找回存档码');
    }catch(e){}
  };
  renderCompBtn();
})();
'''
s = s[:old_start] + new_js + s[old_end:]

io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('patched', len(s))
