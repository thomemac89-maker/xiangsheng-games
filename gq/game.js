(()=>{
'use strict'
const B=document.body,K=B.dataset.act,D=K==='dang',X=K==='xs',A=document.querySelector('.app')||B,I=operaIcon
if(location.hash==='#admin'||B.classList.contains('adminMode'))return
const get=id=>document.getElementById(id),qs=(s,r=document)=>r.querySelector(s),list=(s,r=document)=>[...r.querySelectorAll(s)]
const title=X?'笑林集卡':D?'搭档江湖':'鼓韵集卡',currency=X?'蔓':D?'杵':'板'
const file=location.protocol==='file:',rev=matchMedia('(prefers-reduced-motion:reduce)')
const make=(tag,cl,html='')=>{const n=document.createElement(tag);n.className=cl;n.innerHTML=html;return n}
const btn=(action,ic,name,sz=25)=>'<button class="opBtn" data-do="'+action+'" title="'+name+'" aria-label="'+name+'">'+I(ic,sz)+'<span>'+name+'</span></button>'
const go=id=>get(id)?.click()
const cloud=file?'../index.html':'https://xiaolin-hub.app.workbuddy.host/?sharecode=FHTOONP6YH'
const sky=make('canvas','operaSky');sky.id='operaSky';sky.setAttribute('aria-hidden','true')
B.prepend(sky);drawOperaNight(sky)
const brand=D?qs('.hd .brand'):qs('.topbar .brand')
const h=make('header','operaHead',btn('return','left','返回三馆',22)+'<div class="mast"></div><div class="wealth"></div>'+btn('news','bell','公告',23))
A.prepend(h)
if(!D){
 const stat=qs('.statRow')
 qs('.mast',h).append(brand)
 qs('.wealth',h).append(stat)
 brand.querySelector('.sub').textContent=X?'相 声 人 物 志':'鼓 曲 人 物 志'
 get('lbCircle').innerHTML=I('rank',19);get('lbCircle').title='排行榜'
 get('levelBar').title='经验进度'
 get('levelNum').title='当前等级'
 qs('.manPill',stat).insertAdjacentHTML('afterbegin',I('coin',20))
 qs('.navBtn#shopBtn').setAttribute('title','商店')
 const nav=qs('.footNav')
 for(let [id,ic] of [['codexBtn','book'],['shopBtn','store'],['battleBtn','trophy'],['achBtn','trophy'],['moreBtn','more']]){
  if(get(id))get(id).insertAdjacentHTML('afterbegin',I(ic,23))
 }
 const family=make('button','navBtn',I('tree',23)+'师承')
 family.onclick=()=>go('lineageEntry');nav.insertBefore(family,get('shopBtn'))
 if(get('battleBtn')){
  const move=get('battleBtn');move.id='battleBtn';move.className='menuRow'
  move.innerHTML='<span class="mi">'+I('trophy')+'</span><span class="mt">对战</span>'
  qs('#moreSheet .menuList').append(move)
 }
 const more=qs('#moreSheet .menuList')
 const insert=(id,ic,t,fn)=>{let b=make('button','menuRow','<span class="mi">'+I(ic,20)+'</span><span class="mt">'+t+'</span>');b.onclick=()=>{get('moreSheet').classList.remove('on');fn?fn():go(id)};more.append(b)}
 if(X){insert('grpTopBtn','people','加入玩家群');insert('caveEntry','cave','水穴 · 群口秘境')}
 insert('','bell','戏馆动态与作者手记',()=>openPanel('letters'))
 const drawer=qs('.app>.scroll')
 drawer.classList.add('opDrawer')
 drawer.prepend(make('div','opDrawerTop','<strong>随身卡包</strong>'+btn('close','close','返回')))
 const rail=get('packRail')
 list('.tools .iconBtn').forEach((el,i)=>el.insertAdjacentHTML('afterbegin',I(({addTopBtn:'card',grpTopBtn:'people',rwTopBtn:'gift',probBtn:'prob',discBtn:'info'})[el.id],20)))
 drawer.append(qs('.topbar .tools'))
 for(let el of list('.menuRow .mi',more)){
  if(el.childElementCount)continue
  el.innerHTML=I(({mRule:'cloud',mAdd:'card',mBoard:'mail',mReward:'gift',mProb:'prob',mDisc:'info',mLeaderboard:'rank',mTrade:'swap',mMjr:'people',mHall:'hut'})[el.parentNode.id]||'more',20)
 }
 list('.sheetHead h2').forEach(el=>{if(el.firstChild?.nodeType===3)el.firstChild.nodeValue=el.firstChild.nodeValue.replace(/^[^\u4e00-\u9fffA-Za-z0-9]+/,'')})
 if(file&&!save.seen){
  // Local design review: allow a clear view, keep the original notice before the first draw.
  get('mask').classList.add('hidden')
 }
}else{
 qs('.mast',h).innerHTML='<div class="brand"><h1>搭档江湖</h1><div class="sub">园子穴头模拟器</div></div>'
 qs('.wealth',h).append(qs('.hd-r'));qs('.hd').hidden=true
 for(const b of list('#tabs button'))b.insertAdjacentHTML('afterbegin',I(({pack:'card',half:'half',swap:'swap',park:'hut',rank:'rank',more:'more'})[b.dataset.t],23))
}
const side1=D?[['packs','card','选搭档'],['todo','gift','任务'],['tutorial','info','指引']]:[['packs','card','卡包'],['boardEntry','mail','留言'],[X?'apologyOpen':'addTopBtn',X?'gift':'add',X?'回归礼':'申卡']]
const side2=D?[['mCodex','book','图鉴'],['legend','trophy','传奇'],['mAch','rank','成就']]:[[X?'caveEntry':'mHall',X?'cave':'swap',X?'水穴':'换卡'],[X?'mHall':'letters',X?'swap':'list',X?'换卡':'动态'],['probBtn','prob','几率']]
const art='<div class="facePlate"><img src="'+K+'.svg" alt="" draggable="false"><b>'+title+'</b></div>'
const scene=make('section','playfield',
 '<div class="orbitPrint" aria-hidden="true"><i></i></div>'+
 '<div class="leftBank bank">'+side1.map(a=>btn(...a)).join('')+'</div>'+
 '<div class="rightBank bank">'+side2.map(a=>btn(...a)).join('')+'</div>'+
 '<div class="onStage"><button class="featured" aria-label="打开当前卡包"><i></i><i></i>'+art+'</button></div>'+
 '<div class="stageFoot"><div class="stageTitle">'+btn('prev','left','上一个',20)+'<button class="opBtn current" data-do="packs"><strong></strong><span></span></button>'+btn('next','right','下一个',20)+'</div>'+
 '<div class="rarityLine"></div><div class="perform"></div></div>')
h.after(scene)
const curtain=make('button','drawerCurtain');curtain.setAttribute('aria-label','关闭');curtain.onclick=closePanel;B.append(curtain)
const rail=D?get('main'):get('packRail'),drawer=D?rail:qs('.opDrawer')
const selected=()=>sessionStorage.getItem('night-pack-'+K)
let choice=null;try{choice=selected()}catch(_){}
let cards=[],position=0
function remember(key){choice=key;try{sessionStorage.setItem('night-pack-'+K,key)}catch(_){}}
const nameOf=c=>qs('.packName',c)?.textContent.trim()||'卡包'
const idOf=c=>c.dataset.pk||qs('[data-open]',c)?.dataset.open
function hero(){
 if(D&&B.dataset.tab!=='pack')return
 cards=list('.packCard',rail)
 if(!cards.length){
   qs('.current strong').textContent=D?'选择搭档':'暂时没有卡包'
   qs('.perform').innerHTML=btn(D?'packs':'shopBtn','store',D?'查看搭档':'去卡包铺')
   qs('.current span').textContent='';qs('.rarityLine').replaceChildren()
   return
 }
 position=Math.max(0,cards.findIndex(c=>idOf(c)===choice))
 const c=cards[position],ic=idOf(c)
 const n=nameOf(c)
 const pk=D?null:PACKS.find(p=>p.id===ic)
 const count=D?null:save.packs[ic]
 const tag=qs('.packMeta',c)?.textContent||''
 const sub=qs('.packSub',c)?.textContent||''
 const locked=qs('[data-open]',c)?.disabled
 qs('.current strong').textContent=D?n.replace(/\s*·\s*/g,' · '):n
 qs('.current strong').classList.toggle('long',D||n.length>=8)
 qs('.current span').textContent=D?tag+'   ·   '+(position+1)+' / '+(rail.dataset.pairTotal||cards.length):sub+'   ·   库存 '+count+' 包'
 qs('.facePlate b',scene).textContent=!D&&ic!=='classic'?n:title
 qs('.facePlate',scene).classList.toggle('sm',!D&&ic!=='classic')
 const chips=qs('.rarityLine');chips.replaceChildren()
 for(const q of list('.qchip',c)){
  const t=make('span','opChip '+q.className);t.textContent=q.textContent;chips.append(t)
 }
 if(!D)chips.append(make('span','oddsLabel',(pk?.size||1)+' 张 / 包'))
 const row=qs('.perform');row.replaceChildren()
 if(D){
  row.innerHTML=btn('peek','people','看搭档',20)+btn(locked?'swap':'draw',locked?'swap':'card',locked?'去换卡台':'开包 · 1 杵',22)
 }else{
  row.innerHTML=btn('draw','card','开一包',21)+(qs('[data-multi]',c)?btn('multi','layers','连开 '+Math.min(count,10)+' 包',22):'')
 }
 for(const x of list('.stageTitle>[title]'))x.hidden=cards.length===1&&!D
 for(let i of list('.packCard.activePack',rail))if(i!==c)i.classList.remove('activePack')
 if(!c.classList.contains('activePack'))c.classList.add('activePack')
}
function switchBy(delta){
 if(D&&position===0&&delta<0&&qs('.packRail .nextCards',rail)){openPanel('packs');return}
 if(D&&cards.length&&position+delta>=cards.length){
  const next=qs('.packRail .nextCards',rail)
  if(next){next.click();cards=list('.packCard',rail)}
 }
 if(cards.length<2)return
 remember(idOf(cards[(position+delta+cards.length)%cards.length]));hero()
 if(!rev.matches)qs('.featured').animate([{transform:'translateX('+delta*33+'px) rotate('+delta*9+'deg)',opacity:.38},{transform:'none',opacity:1}],{duration:230,easing:'ease-out'})
}
let swipe
const focus=qs('.featured')
focus.onpointerdown=e=>{swipe=[e.clientX,e.clientY];focus.setPointerCapture(e.pointerId)}
let moved=false
focus.onpointerup=e=>{
 moved=false
 if(!swipe)return
 let dx=e.clientX-swipe[0],dy=e.clientY-swipe[1]
 if(Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)){moved=true;switchBy(dx<0?1:-1)}
 swipe=null
}
focus.onpointercancel=()=>{swipe=null}
focus.onclick=e=>{if(moved&&e.detail){moved=false;return}take('draw')}
let lastBtn
function closePanel(){
 const opened=B.classList.contains('expanded')
 B.classList.remove('expanded');drawer.classList.remove('packOnly','lettersOnly')
 if(opened&&lastBtn?.isConnected)lastBtn.focus({preventScroll:true})
}
function openPanel(mode){
 lastBtn=document.activeElement
 if(!D){
  drawer.classList.toggle('packOnly',mode==='packs')
  drawer.classList.toggle('lettersOnly',mode!=='packs')
  qs('.opDrawerTop strong',drawer).textContent=mode==='packs'?'随身卡包':'戏馆动态'
 }
 B.classList.add('expanded')
 drawer.scrollTop=0
 if(D&&mode==='packs')qs('.pairFinder',rail)?.scrollIntoView({block:'start'})
 qs('[data-do="close"]',drawer)?.focus({preventScroll:true})
}
function take(key){
 const c=cards[position]
 if(!c||D&&qs('[data-open]',c)?.disabled)return act(D?'peek':'shopBtn')
 if(!D&&!save.seen){
   go('discBtn')
   get('okBtn').addEventListener('click',()=>{if(save.seen&&c.isConnected)take(key)},{once:true});return
 }
 closePanel()
 const target=qs(key==='multi'?'[data-multi]':'[data-open]',c)
 if(target&&target.isConnected&&!get('openMask').classList.contains('on'))target.click()
}
function act(k){
 switch(k){
  case 'return':location.href=file?'../index.html':cloud;break
  case 'prev':case 'next':switchBy(k==='next'?1:-1);break
  case 'close':closePanel();break
  case 'packs':case 'todo':case 'letters':openPanel(k);break
  case 'draw':case 'multi':take(k);break
  case 'news':if(D)window.opShowNews?.();else if(X)go('apologyOpen');else get('annMask').style.display='block';break
  case 'peek':if(cards[position])cards[position].click();else openPanel('packs');break
  case 'legend':go('legendBar');break
  case 'tutorial':if(get('guideTip'))go('guideTip');else window.opGuide?.();break
  case 'swap':qs('#tabs [data-t=swap]').click();break
  case 'mCodex':case 'mAch':window.opList?.(k);break
  default:go(k)
 }
}
document.addEventListener('click',e=>{
 const a=e.target.closest('[data-do]')
 if(a){act(a.dataset.do);return}
 if(e.target.closest('#tabs button'))closePanel()
 const c=e.target.closest('.packCard')
 if(c&&drawer.contains(c)){
   remember(idOf(c));hero()
   if(!D&&!save.seen&&e.target.closest('[data-open],[data-multi]')){
     e.preventDefault();e.stopPropagation()
     take(e.target.closest('[data-multi]')?'multi':'draw')
     return
   }
   if(!e.target.closest('button')&&!D){closePanel();return}
   if(e.target.closest('[data-open],[data-multi]')||D)closePanel()
 }
 if(e.target.closest('.opDrawer .lineageEntry,.opDrawer .caveEntry,.opDrawer .grpEntry,.opDrawer .tools button,.opDrawer .abGo,#legendBar,#guideTip'))closePanel()
 if(e.target.closest('#annOk'))delete B.dataset.news
},true)
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&B.classList.contains('expanded')&&!qs('.sheet.on,.mask.on'))closePanel()
 if(e.target===focus&&e.key.startsWith('Arrow'))switchBy(e.key==='ArrowRight'?1:-1)
})
function refresh(){
 if(D&&B.dataset.tab==='pack'&&!qs('.opDrawerTop',rail)){
  rail.prepend(make('div','opDrawerTop','<strong>搭档名录</strong>'+btn('close','close','返回')))
 }
 hero()
}
new MutationObserver(refresh).observe(rail,{childList:true,subtree:D})
refresh()
// The visible pack uses the original gesture recognizer and accounting.
const reveal=get('openMask')
function skin(){
 const pack=get('pack3d')
 if(pack&&!qs('.facePlate',pack)){
   pack.insertAdjacentHTML('afterbegin',art+'<div class="sealFlap"></div><div class="tearLight"></div>')
   pack.tabIndex=0;pack.setAttribute('role','button');pack.setAttribute('aria-label','开封')
   pack.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go('opHint')}}
 }
 const hint=get('opHint')
 if(hint&&hint.textContent.includes('按住卡包'))hint.textContent='轻触开封  ·  或向上划开'
 if(pack&&!D&&qs('.facePlate b',pack)&&typeof curPack!=='undefined'){
   const name=curPack?.name
   const small=name&&curPack?.id!=='classic'
   qs('.facePlate b',pack).textContent=small?name:title
   qs('.facePlate',pack).classList.toggle('sm',!!small)
 }
}
skin()
new MutationObserver(skin).observe(reveal,{attributes:true,attributeFilter:['class'],childList:true})
})()
