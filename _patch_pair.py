# -*- coding: utf-8 -*-
import io
p='shots/index.html'
s=io.open(p,encoding='utf-8').read()

a=s.index('function renderPairGrid(){')
b=s.index('/* 取影弹层 */',a)
new_block='''function pairHalfEligible(dpId){
  if(save.half&&save.half[dpId])return false;
  if(save.got&&save.got['pair:'+dpId]>0)return false;
  if(save.halfRm&&save.halfRm[dpId])return false;
  return true;
}
function pairPackOf(pp){
  const n=PAIR_LIST.filter(x=>!x.hidden).indexOf(pp);
  return {id:'pairpack_'+pp.id,pairId:pp.id,name:'秘藏 · '+(PAIR_CN[n]||'对台'),sub:'搭档包 · 25 张',
    seal:'搭',c1:pp.c1,c2:pp.c2,cave:true,tier:2,size:1};
}
function hidePairBanner(){const b=$('pairHalfBanner');if(b){b.style.display='none';b.innerHTML=''}}
function renderPairGrid(){
  const grid=$('pairGrid');if(!grid)return;grid.innerHTML='';
  PAIR_LIST.forEach((pp,i)=>{
    if(pp.hidden)return;
    const half=save.half&&save.half[pp.id];
    const full=save.got&&save.got['pair:'+pp.id];
    const div=document.createElement('div');div.className='dpPool';
    div.style.setProperty('--c1',pp.c1);div.style.setProperty('--c2',pp.c2);
    let inner='<div class="dpNo">秘藏 · '+PAIR_CN[i]+'</div>';
    if(full>0){
      inner+='<div class="dpWord">对台已成</div><div class="dpMeta">已成 '+full+' 张</div>'+
        '<div class="dpPreview"><img src="'+(pairFullImg(pp)||pairHalfImg(pp,'a'))+'" style="width:100%;height:100%;object-fit:cover" alt=""></div>'+
        '<div class="dpSeal">已 合 璧</div>';
    }else if(half){
      inner+='<div class="dpWord">一影在手</div><div class="dpMeta">另一半只能找人搭对</div>'+
        '<div class="dpPreview">'+pairHalfHtml(pp,half,'半')+'</div>'+
        '<button class="dpBtn" data-merge="'+pp.id+'">搭 对</button>';
    }else{
      inner+='<div class="dpWord">一包二十五张</div><div class="dpMeta">1 杵开一包 · 有缘得一影</div>'+
        '<button class="dpBtn" data-open="'+pp.id+'"'+(save.chu<CAVE_COST?' disabled':'')+'>'+
        (save.chu<CAVE_COST?'杵不足':'开包 · 1杵 / 25张')+'</button>';
    }
    div.innerHTML=inner;
    grid.appendChild(div);
  });
  grid.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>pairOpen(b.dataset.open));
  grid.querySelectorAll('[data-merge]').forEach(b=>b.onclick=()=>pairMergePanel(b.dataset.merge));
}
/* 开包：不先扣杵，撕开结算时才扣（中途叉掉不损失）；一包 25 张，半卡由 doReveal 掷 */
function pairOpen(dpId){
  const pp=PAIR_LIST.find(x=>x.id===dpId);if(!pp)return;
  if(!pairHalfEligible(dpId)){
    toast((save.half&&save.half[dpId])?'已有一影，另一半只能找人搭对':'这一对已合璧');
    return;
  }
  if(save.chu<CAVE_COST){toast('杵不足，先去蔓市换杵');return}
  const p=pairPackOf(pp);
  curPack=p;setPackSkin(p);PackTear.reset();
  $('packSeal').textContent=p.seal;
  $('opResult').classList.remove('on');$('opResultTitle').textContent='';$('gainMan').textContent='';
  $('bigCardWrap').style.display='';$('tenGrid').style.display='none';$('tenGrid').innerHTML='';$('seeAll').style.display='none';
  $('pack3d').style.animation='';stagedMode=false;curCount=1;curOpen=null;
  hidePairBanner();
  $('opHint').style.display='block';$('opHint').textContent='按住卡包 · 向上撕开';
  $('opAgain').textContent='再开一包';
  $('caveApp').classList.remove('on');
  $('openMask').classList.add('on');
  reveal(true);
}
'''
s=s[:a]+new_block+s[b:]

# pairShowHalf 文案：改成抽搭档口径
old="""  $('dpT').textContent=isHidden?'对 台 · 藏':'取 一 影';
  $('dpSub').textContent=isHidden?'这一池底下还有一层':'此池已闭';"""
new="""  $('dpT').textContent=isHidden?'对 台 · 藏':'取 一 影';
  $('dpSub').textContent=isHidden?'这一包底下还有一层':'一包终得一影 · 另一半只能找人搭对';"""
assert old in s
s=s.replace(old,new,1)

io.open(p,'w',encoding='utf-8',newline='\n').write(s)
print('ok pair block')
