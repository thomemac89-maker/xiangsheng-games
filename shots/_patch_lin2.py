# -*- coding: utf-8 -*-
import io
P='lineage.html'
s=io.open(P,encoding='utf-8').read()

start="/* ---------- v9.38 视图三模式：画布 / 精简 / 文字 ---------- */"
end="/* ---------- 拖拽：节点 / 画布 / 拉线 ---------- */"
i=s.index(start); j=s.index(end,i)

NEW = r'''/* ---------- v9.40 视图：总谱 / 精简 / 文字 / 海清 ---------- */
let VIEW_MODE='canvas';
try{VIEW_MODE=localStorage.getItem('lin_view')||'canvas'}catch(e){}
if(!['canvas','simple','text','hq'].includes(VIEW_MODE))VIEW_MODE='canvas';
function setViewMode(m){
  VIEW_MODE=m;try{localStorage.setItem('lin_view',m)}catch(e){}
  document.querySelectorAll('#viewSeg button').forEach(b=>b.classList.toggle('on',b.dataset.v===m));
  const tv=$('textView');
  if(m==='text'||m==='hq'){
    tv.classList.add('on');$('viewport').style.display='none';$('tipbar').style.display='none';
  }else{
    tv.classList.remove('on');$('viewport').style.display='';$('tipbar').style.display='';
    $('nodes').classList.toggle('simple',m==='simple');
    $('svg').classList.toggle('simple',m==='simple');
  }
  render();
  if(m==='text'||m==='hq'){try{fit()}catch(e){}}
}
document.querySelectorAll('#viewSeg button').forEach(b=>b.onclick=()=>setViewMode(b.dataset.v));

/* 一个人的关系文字：师承（顶门立户的那一条）+ 代拉人 + 另一条父系 */
function relTextOf(k){
  const parts=[];
  const pe=TREE.par[k];
  if(pe)parts.push((pe.rel==='fuzi'?'父亲':'师承')+`：<b>${esc(nmOf(pe.parent_key))}</b>${pe.status==='pending'?' <span class="pd">待定</span>':''}`);
  EDGES.filter(e=>e.child_key===k&&e.rel==='daila'&&!HIDDEN.has(e.id)).forEach(e=>{
    parts.push(`<b>${esc(nmOf(e.parent_key))}</b>（代拉师弟）`);
  });
  EDGES.filter(e=>e.child_key===k&&e.rel==='fuzi'&&!HIDDEN.has(e.id)&&(!pe||pe.parent_key!==e.parent_key)).forEach(e=>{
    parts.push(`父：${esc(nmOf(e.parent_key))}`);
  });
  if(EDGES.some(e=>e.child_key===k&&e.parent_key===LIN_PSEUDO&&!HIDDEN.has(e.id)))parts.push('海清 · 无师承');
  return parts.length?parts.join('　·　'):'<span style="color:#5c6f88">谱系待考</span>';
}
function keysInMen(men){
  return Object.keys(TREE.gen).filter(k=>TREE.reach[k]&&menOf(k)===men);
}
function tvRowHtml(k){
  const c=CARD(k),rare=c?c.rare:'N';
  const gen=TREE.gen[k]||1;
  return `<div class="tvRow" data-key="${esc(k)}"><span class="tvGen">${gen}</span><span class="tvNm">${esc(nmOf(k))}</span><span class="tvBadge" style="background:${rcColor(rare)}">${rcLabel(rare)}</span><span class="tvRel">${relTextOf(k)}</span></div>`;
}
/* 文字模式：三门 · 按代分章，一条一人 —— 像翻一本真正的相声家谱 */
function renderText(){
  const tv=$('textView');
  const q=(window._tvQ||'').trim();
  let html=`<input class="tvSearch" id="tvSearch" placeholder="搜索人名 / 师承…" value="${esc(window._tvQ||'')}">`;
  let shown=0;
  APEX.forEach(a=>{
    const inMen=keysInMen(a.men);
    if(!inMen.length)return;
    const byGen={};inMen.forEach(k=>{(byGen[TREE.gen[k]]=byGen[TREE.gen[k]]||[]).push(k)});
    html+=`<div class="tvMen"><span class="sw" style="background:${a.color}"></span><b>${a.men}</b><small>塔尖 ${esc(nmOf(a.key))} · ${a.sub} · 入谱 ${inMen.length} 人</small></div>`;
    Object.keys(byGen).map(Number).sort((x,y)=>x-y).forEach(g=>{
      const arr=byGen[g].filter(k=>!q||nmOf(k).includes(q)||relTextOf(k).includes(q));
      if(!arr.length)return;
      shown+=arr.length;
      arr.sort((x,y)=>String(nmOf(x)).localeCompare(String(nmOf(y)),'zh'));
      html+=`<div class="tvGen"><div class="tvGenT">第 ${g} 代<small>${arr.length} 人</small></div>`+arr.map(tvRowHtml).join('')+`</div>`;
    });
  });
  if(!shown)html+=`<div class="tvEmpty">没有匹配的人${TREE.hq.length?`<br><br>另有 ${TREE.hq.length} 位师承未接通，见「海清 · 待考」页`:''}</div>`;
  else if(TREE.hq.length)html+=`<div class="tvFoot">另有 <b>${TREE.hq.length}</b> 位师承未接通 · <button class="tvJump" id="tvToHQ">去「海清 · 待考」补师承 →</button></div>`;
  tv.innerHTML=html;
  tv.querySelectorAll('.tvRow').forEach(r=>r.onclick=()=>openDetail(r.dataset.key));
  const jb=$('tvToHQ');if(jb)jb.onclick=()=>setViewMode('hq');
  bindTvSearch();
}
/* 海清 · 待考：单独一页，永不混进金字塔 */
function renderHQ(){
  const tv=$('textView');
  const q=(window._tvQ||'').trim();
  const hq=TREE.hq.slice().sort((a,b)=>String(nmOf(a)).localeCompare(String(nmOf(b)),'zh'));
  const rootless=hq.filter(k=>!TREE.par[k]);
  const broken=hq.filter(k=>TREE.par[k]);
  const hqTag=k=>EDGES.some(e=>e.child_key===k&&e.parent_key===LIN_PSEUDO&&!HIDDEN.has(e.id));
  const row=k=>`<div class="hqRow"><div class="hqMain" data-key="${esc(k)}"><b>${esc(nmOf(k))}</b>
      <span class="hqNote">${hqTag(k)?'自报海清 · 无师承':(TREE.par[k]?`父系：${esc(nmOf(TREE.par[k].parent_key))} · 上溯未接通`:'未接任何关系')}</span></div>
      <button class="hqBtn" data-add="${esc(k)}">补师承</button></div>`;
  let html=`<input class="tvSearch" id="tvSearch" placeholder="搜索待考人名…" value="${esc(window._tvQ||'')}">`;
  html+=`<div class="hqIntro">这两类人<b>不进总谱</b>：<b>海清</b>＝自认无师承；<b>待考</b>＝史料本身没定论或还没人接上。<br>
    给他们补一条「师承」，满 <b>3 人认可</b> 后自动归入三门金字塔——<b>不瞎编，免得惹名誉权的麻烦</b>。</div>`;
  const b1=rootless.filter(k=>!q||nmOf(k).includes(q));
  const b2=broken.filter(k=>!q||nmOf(k).includes(q));
  html+=`<div class="tvGen"><div class="tvGenT">完全没有上代线索<small>${b1.length} 人</small></div>${b1.map(row).join('')||'<div class="tvEmpty">无</div>'}</div>`;
  html+=`<div class="tvGen"><div class="tvGenT">有父系但上溯未接通<small>${b2.length} 人</small></div>${b2.map(row).join('')||'<div class="tvEmpty">无</div>'}</div>`;
  html+=`<div class="tvFoot">总谱已收 ${Object.keys(TREE.gen).filter(k=>TREE.reach[k]).length} 人 · <button class="tvJump" id="tvToTotal">← 回三门总谱</button></div>`;
  tv.innerHTML=html;
  tv.querySelectorAll('.hqMain').forEach(r=>r.onclick=()=>openDetail(r.dataset.key));
  tv.querySelectorAll('.hqBtn').forEach(b=>b.onclick=ev=>{ev.stopPropagation();openAddFor(b.dataset.add)});
  const jb=$('tvToTotal');if(jb)jb.onclick=()=>setViewMode('canvas');
  bindTvSearch();
}
function bindTvSearch(){
  const si=$('tvSearch');
  if(!si)return;
  si.oninput=()=>{window._tvQ=si.value;render();const s2=$('tvSearch');if(s2){s2.focus();s2.setSelectionRange(s2.value.length,s2.value.length)}};
  if(document.activeElement===si){si.focus();si.setSelectionRange(si.value.length,si.value.length)}
}
/* 从「海清/待考」直接补师承：预填这一位，只需挑上一代 */
function openAddFor(k){
  $('addMask').classList.add('on');
  $('addRel').value='shicheng';
  $('addChild').value=nmOf(k);window._linChildKey=k;window._linSkipOwn=1;
  $('addParent').value='';window._linParentKey=null;$('addNote').value='';
  setTimeout(()=>toast('给「'+nmOf(k)+'」挑一位上一代，提交后满 3 票入谱'),200);
}

'''
s=s[:i]+NEW+s[j:]
io.open(P,'w',encoding='utf-8').write(s)
print('ok',len(s))
