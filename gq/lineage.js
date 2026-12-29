(()=>{
'use strict'
const b=document.body,g=id=>document.getElementById(id),I=operaIcon,x=b.dataset.act==='xs'
const top=b.querySelector('.topbar'),seg=g('viewSeg'),back=g('backBtn')
back.innerHTML=I('left',21);back.title='返回游戏';back.setAttribute('aria-label',back.title);top.prepend(back)
top.querySelector('.brand').innerHTML='<div class="tt">师承总谱</div><span class="linSeal">'+(x?'相声':'鼓曲')+'</span>'
seg.insertAdjacentHTML('afterbegin','<button id="seekMode" data-v="seek">寻脉</button>')
const tools=document.createElement('div')
tools.className='linTools';tools.hidden=true
for(const [id,s] of [['helpBtn','总谱玩法'],['tidyBtn','整理谱系'],['linApplyBtn','我要申卡'],['authBtn','作者模式']]){
 const el=g(id);if(!el)continue
 el.classList.remove('hideSm');el.textContent=s;tools.append(el)
}
g('addBtn').innerHTML=I('add',18)+'添人'
top.insertAdjacentHTML('beforeend','<button class="tb" id="findActor" aria-label="搜索人物">'+I('search',21)+'<span>找人</span></button><button class="tb" id="openTools" aria-label="谱系工具">'+I('more',20)+'</button>')
top.append(tools)
g('openTools').onclick=()=>tools.hidden=!tools.hidden
document.addEventListener('click',e=>{if(!e.target.closest('#openTools'))tools.hidden=true})
b.insertAdjacentHTML('beforeend','<main id="atlas"><section class="paths" aria-label="选择门派"></section><div id="branches"></div></main><dialog id="linFinder"><header>'+I('search',21)+'<input id="linQuery" type="search" placeholder="输入姓名，查找谱中人" aria-label="按姓名查找"><button id="linExit" aria-label="关闭">'+I('close',19)+'</button></header><section id="matches"></section></dialog>')
const atlas=g('atlas'),roots=atlas.querySelector('.paths'),chart=g('branches'),finder=g('linFinder'),input=g('linQuery')
let key=null,history=[],pool=[],shown=24,limit=32
const el=(tag,cls,name)=>{const n=document.createElement(tag);n.className=cls;if(name!=null)n.textContent=name;return n}
const action=(cls,text,fn)=>{const n=el('button',cls,text);n.onclick=fn;return n}
const rel=k=>({shicheng:'师承',fuzi:'父子',tiaomen:'跳门'})[TREE.par[k]?.rel]||'同门'
const gen=k=>TREE.gen[k]&&TREE.reach?.[k]?'第 '+TREE.gen[k]+' 代':'辈分待考'
const label=k=>(APEX_OF[k]?.men||menOf(k)||'')+(TREE.pend.has(k)?' · 待定':'')
const children=k=>TREE.kids[k]||[]
function start(){
 const a=APEX_KEY.find(k=>children(k).length)
 return x?(a||APEX_KEY[0]):(children('actor:刘宝全').length?'actor:刘宝全':a||APEX_KEY[0])
}
const memo='opera-map-'+b.dataset.act
function saveMode(v){try{localStorage.setItem(memo,v)}catch{}}
window.opNative=m=>{saveMode(m);b.classList.toggle('linText',['text','hq'].includes(m))}
function seek(k,add=true){
 if(key!==k&&key&&add)history.push(key)
 if(history.length>60)history.shift()
 key=k;shown=24;b.classList.add('atlasMode');b.classList.remove('linText')
 saveMode('seek');draw();atlas.scrollTop=0
}
function draw(){
 if(!b.classList.contains('atlasMode'))return
 if(!key)key=start()
 seg.querySelectorAll('button').forEach(t=>t.classList.toggle('on',t.dataset.v==='seek'))
 const chain=traceUp(key),first=chain[0],active=APEX_KEY.includes(first)?first:key
 roots.replaceChildren()
 for(const a of APEX){
  const t=action('house'+(active===a.key?' on':''),x?a.men:a.men+' · '+nmOf(a.key),()=>seek(a.key))
  roots.append(t)
  if(active===a.key)requestAnimationFrame(()=>roots.scrollLeft=t.offsetLeft-(roots.clientWidth-t.offsetWidth)/2)
 }
 const p=TREE.par[key]?.parent_key,branch=el('section','kin'),next=children(key),m=APEX_OF[key]
 chart.replaceChildren(branch)
 const up=el('div','upKin')
 if(history.length){const back=action('previous','',()=>seek(history.pop(),false));back.innerHTML=I('left',16)+'上一步';up.append(back)}
 if(p)up.append(action('elder',rel(key)+' · '+nmOf(p),()=>seek(p)))
 else up.append(el('span','headKin',m?m.men+'  ·  源头':'上溯待考'))
 branch.append(up)
 const face=action('kinFace','',()=>openDetail(key)),name=nmOf(key)
 face.setAttribute('aria-label','查看'+name+'的人物资料')
 face.append(el('small','kinHint',label(key)||'谱中人物'),el('strong',name.length>4?'long':'',name),el('span','kinGen',gen(key)))
 branch.append(face)
 const links=el('div','kinLinks')
 links.append(action('bio','人物小传',()=>openDetail(key)))
 links.append(action('trace',p?'溯源到顶':'补充关系',()=>p?showTrace(key):openAddFor(key)))
 branch.append(links)
 const head=el('h2','kinTitle',next.length?'下传  ·  '+next.length+' 人':'暂无下传记录')
 chart.append(head)
 if(!next.length){chart.append(action('suggest','补录师承',()=>openAddFor(key)));return}
 const row=el('div','kinRow')
 row.style.setProperty('--kinCount',next.length)
 for(const child of next.slice(0,shown)){
  const n=action('kinChild','',()=>seek(child))
  const sub=children(child).length
  n.append(el('i','',nmOf(child).slice(0,1)),el('strong','',nmOf(child)),el('span','',(TREE.pend.has(child)?'待定 · ':'')+(rel(child)==='师承'?'':rel(child)+' · ')+(sub?'下传 '+sub+' 人':gen(child))))
  row.append(n)
 }
 chart.append(row)
 if(next.length>shown)chart.append(action('suggest','更多人物  ＋',()=>{shown+=24;draw()}))
}
function matches(){
 const q=input.value.trim(),box=g('matches');box.replaceChildren()
 const found=pool.filter(k=>nmOf(k).includes(q))
 if(q)found.sort((a,b)=>nmOf(b).startsWith(q)-nmOf(a).startsWith(q)||nmOf(a).length-nmOf(b).length)
 if(!found.length){box.append(el('p','','暂未查到这个名字'));return}
 for(const k of found.slice(0,limit)){
  const n=action('person',nmOf(k),()=>{finder.close();seek(k)})
  n.append(el('small','',[label(k),gen(k)].filter(Boolean).join(' · ')));box.append(n)
 }
 if(limit<found.length)box.append(action('suggest','查看更多',()=>{limit+=32;matches()}))
}
g('findActor').onclick=()=>{input.value='';limit=32;matches();finder.showModal();input.focus()}
g('linExit').onclick=()=>finder.close()
input.oninput=()=>{limit=32;matches()}
input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)g('matches').querySelector('button')?.click()}
g('seekMode').onclick=()=>seek(key||start(),false)
window.opAtlasRefresh=()=>{
 pool=[...new Set([...APEX_KEY,...Object.keys(TREE.kids),...Object.keys(TREE.par),...TREE.hq])].filter(k=>k&&typeof k==='string')
 draw()
}
let last
try{last=localStorage.getItem(memo)}catch{}
window.opAtlasRefresh()
if(['tree','simple','canvas','hq','text'].includes(last)||location.hash==='#admin'||_AUTH_SITE)setViewMode(last||VIEW_MODE)
})()
