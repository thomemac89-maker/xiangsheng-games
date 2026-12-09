# -*- coding: utf-8 -*-
"""v9.40 谱系总谱：用金字塔树替换旧的无限画布渲染层（渲染 / 连线 / 节点 / 视图 / 整理）"""
import io, sys, re

P = 'lineage.html'
s = io.open(P, encoding='utf-8').read()

def cut(start_marker, end_marker, new):
    global s
    i = s.index(start_marker)
    j = s.index(end_marker, i)
    s = s[:i] + new + s[j:]

NEW_RENDER = r'''/* ---------- 渲染：总谱（三门金字塔） ---------- */
const pathEls={};
function visibleEdges(){return EDGES.filter(e=>LAYERS[e.rel]!==false&&(SHOW_PENDING||e.status==='confirmed')&&!HIDDEN.has(e.id))}
function render(){
  if(VIEW_MODE==='text'){renderText();return}
  if(VIEW_MODE==='hq'){renderHQ();return}
  const keys=visibleKeys();
  renderEdges();renderNodes(keys);drawLayers();
  const n=Object.keys(TREE.par).filter(k=>TREE.reach[k]).length;
  $('tipbar').innerHTML=innerWidth<=600
    ? `<b>长按</b>一个人 → ⛓ 溯源 直通塔尖 · 双指缩放看全貌 · 共 ${n} 人入谱`
    : `三门金字塔 · 朱门 ${countMen('朱门')} / 沈门 ${countMen('沈门')} / 阿门 ${countMen('阿门')} · <b>长按</b>卡片可「⛓ 溯源到塔尖」`;
}
function countMen(men){return Object.keys(TREE.gen).filter(k=>TREE.reach[k]&&menOf(k)===men).length}
function menOf(k){
  let cur=k,guard=0;
  while(cur&&guard++<40){const p=TREE.par[cur];if(!p)break;if(APEX_KEY.indexOf(p.parent_key)>=0||APEX_OF[p.parent_key])return MEN_OF[p.parent_key]||'';cur=p.parent_key}
  if(TREE.reach[k]){
    let c=k,g=0;while(c&&g++<40){const p=TREE.par[c];if(!p){return ''}if(APEX_OF[c])return MEN_OF[c];c=p.parent_key}
  }
  return '';
}
function renderEdges(){
  const g=$('edgesG');g.innerHTML='';
  Object.keys(pathEls).forEach(k=>delete pathEls[k]);
  Object.keys(TREE.par).forEach(k=>{
    const e=TREE.par[k];
    if(!TREE.reach[k]||!TREE.reach[e.parent_key])return;  /* 待考支系不上主图 */
    if(e.parent_key===LIN_PSEUDO)return;
    if(LAYERS[e.rel]===false)return;
    if(!SHOW_PENDING&&e.status!=='confirmed')return;
    const a=posOf(e.parent_key),b=posOf(k);
    const d=pathOf(a,b);
    const men=menOf(k)||'朱门';
    const col=(APEX.find(x=>x.men===men)||APEX[0]).color;
    const glow=document.createElementNS('http://www.w3.org/2000/svg','path');
    glow.setAttribute('d',d);glow.setAttribute('class','edge-glow');glow.setAttribute('stroke',col);g.appendChild(glow);
    const line=document.createElementNS('http://www.w3.org/2000/svg','path');
    line.setAttribute('d',d);line.setAttribute('class','edge-line'+(e.status==='pending'?' pending':'')+(e.rel==='fuzi'?' fuzi':''));
    line.setAttribute('stroke',col);line.style.color=col;g.appendChild(line);
    const hit=document.createElementNS('http://www.w3.org/2000/svg','path');
    hit.setAttribute('d',d);hit.setAttribute('class','edge-hit');hit.dataset.child=k;g.appendChild(hit);
    pathEls[k]={hit,line,glow};
    hit.addEventListener('click',ev=>{ev.stopPropagation();openEdge(e.id)});
    let pt=null,ptMove=null;
    const cancel=()=>{if(pt){clearTimeout(pt);pt=null}if(ptMove){removeEventListener('pointermove',ptMove);ptMove=null}};
    hit.addEventListener('pointerdown',ev=>{
      ev.stopPropagation();pt=setTimeout(()=>openEdge(e.id),560);
      const sx=ev.clientX,sy=ev.clientY;
      ptMove=mv=>{if(Math.abs(mv.clientX-sx)+Math.abs(mv.clientY-sy)>8)cancel()};
      addEventListener('pointermove',ptMove);
    });
    hit.addEventListener('pointerup',cancel);hit.addEventListener('pointerleave',cancel);
    hit.addEventListener('mouseenter',()=>{line.classList.add('hover');glow.style.opacity='.3'});
    hit.addEventListener('mouseleave',()=>{line.classList.remove('hover');glow.style.opacity='.13'});
  });
}
function redrawPaths(){
  Object.keys(TREE.par).forEach(k=>{
    const x=pathEls[k];if(!x)return;
    const e=TREE.par[k],d=pathOf(posOf(e.parent_key),posOf(k));
    x.hit.setAttribute('d',d);x.line.setAttribute('d',d);x.glow.setAttribute('d',d);
    x.hit.dataset.child=k;
  });
}
function renderNodes(keys){
  const box=$('nodes');box.innerHTML='';
  const apexSet={};APEX_KEY.forEach(k=>apexSet[k]=1);
  keys.forEach(key=>{
    const p=posOf(key),c=CARD(key),img=cardImg(c),rare=c?c.rare:'N',name=nmOf(key);
    const isApex=!!apexSet[key];
    const gen=TREE.gen[key]||1;
    const men=isApex?(APEX_OF[key]||{}).men:(menOf(key)||'');
    const daila=EDGES.filter(e=>e.child_key===key&&e.rel==='daila'&&!HIDDEN.has(e.id));
    const hasPend=TREE.pend.has(key);
    const el=document.createElement('div');
    el.className='node'+(isApex?' root':'')+(hasPend?' pendnode':'');
    el.style.left=p.x+'px';el.style.top=p.y+'px';
    if(isApex){el.style.setProperty('--ec',(APEX_OF[key]||{}).color||'#e8c982')}
    else{el.style.setProperty('--ec',rcColor(rare))}
    el.dataset.key=key;el.dataset.gen=gen;
    el.innerHTML=`<div class="genTag">第${gen}代${men?' · '+men:''}</div>
      <div class="card">${img?`<img src="${img}" alt="" draggable="false">`:`<div class="ph">${name[0]||'？'}</div>`}
      <div class="shade"></div><span class="badge" style="background:${rcColor(rare)}">${rcLabel(rare)}</span>
      ${daila.length?'<span class="dailaTag" title="代拉人：'+esc(daila.map(e=>nmOf(e.parent_key)).join('、'))+'">代</span>':''}
      ${hasPend?'<span class="pend">待定</span>':''}<div class="nm">${name}</div></div>
      <span class="anchor t" data-side="t"></span><span class="anchor b" data-side="b"></span>`;
    el.addEventListener('pointerdown',ev=>nodeDown(key,el,ev));
    el.querySelectorAll('.anchor').forEach(a=>{
      a.addEventListener('pointerdown',ev=>{ev.stopPropagation();startLink(key,ev)});
    });
    box.appendChild(el);
  });
  if(!keys.length)$('nodes').innerHTML='<div style="position:absolute;left:0;top:80px;width:320px;font:13px var(--song);color:#8fa3ba">谱系空着呐 · 点右上「＋ 添一位」把第一位接进来</div>';
}
'''

cut('/* ---------- 渲染 ---------- */', 'function nodeEl(key)', NEW_RENDER)

# tidyAll → 总谱重排
NEW_TIDY = r'''$('tidyBtn').onclick=()=>{buildTree();render();fit();toast('已按三门金字塔重排：一人一父，永不打结')};
function tidyAll(silent){buildTree();if(VIEW_MODE!=='text'&&VIEW_MODE!=='hq'){render();fit()}}
'''
cut("$('tidyBtn').onclick=()=>tidyAll(false);", '/* ---------- 通用 ---------- */', NEW_TIDY)

io.open(P, 'w', encoding='utf-8').write(s)
print('patched ok', len(s))
