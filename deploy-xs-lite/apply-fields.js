/* v12.23 申卡结构化扩展：团体分行填写，师承直接选卡池人物。 */
(function(){
  const rels=[['shicheng','师承'],['fuzi','父亲'],['daila','代拉师弟'],['tiaomen','跳门'],['qingmen','清门'],['haiqing','海青'],['bukao','不可考']];
  function inject(orgId,prefix){
    const org=document.getElementById(orgId);if(!org||document.getElementById(prefix+'Orgs'))return;
    org.insertAdjacentHTML('afterend',
      '<div class="apxBox" id="'+prefix+'Extras" style="margin:8px 0;padding:10px;border:1px solid #cdbb9c;border-radius:10px;background:#fffaf0">'+
      '<label style="font-size:11px;color:#7a6a50">所属相声团体（可分开写，每行一个）</label>'+
      '<textarea id="'+prefix+'Orgs" rows="2" placeholder="德云社&#10;北京市曲艺团" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid #cdbb9c;border-radius:8px;background:#fffdf6;font:13px var(--kai)"></textarea>'+
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px"><label style="font-size:11px;color:#7a6a50;font-weight:700">师承 / 关系（发布后仍进入待审）</label><button type="button" id="'+prefix+'RelAdd" style="border:0;background:#8b3a24;color:#fff;border-radius:7px;padding:5px 9px;font:12px var(--kai)">＋ 添加关系</button></div>'+
      '<div id="'+prefix+'Rels"></div><datalist id="'+prefix+'People"></datalist>'+
      '<div style="font-size:10px;color:#8a7a5a;line-height:1.6;margin-top:5px">关系中的“上一代”请直接选卡池人物；提交不会立即定格，需投票或作者确认。</div></div>');
    const box=document.getElementById(prefix+'Rels');
    function people(){const dl=document.getElementById(prefix+'People');dl.innerHTML=(window.ALL||[]).filter(c=>c.type==='actor').map(c=>'<option value="'+String(c.name).replace(/"/g,'&quot;')+'"></option>').join('')}
    function addRow(data){
      const row=document.createElement('div');row.className='apx-rel-row';row.style.cssText='display:grid;grid-template-columns:92px 1fr 28px;gap:5px;margin-top:6px;align-items:center';
      row.innerHTML='<select class="apx-rel" style="min-width:0;padding:7px 4px;border:1px solid #cdbb9c;border-radius:7px;background:#fffdf6;font:12px var(--kai)">'+rels.map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'</select>'+
      '<input class="apx-person" list="'+prefix+'People" placeholder="搜索并选择卡池人物" style="min-width:0;padding:7px;border:1px solid #cdbb9c;border-radius:7px;background:#fffdf6;font:12px var(--kai)">'+
      '<button type="button" class="apx-del" style="border:0;background:none;color:#b33;font-size:17px">×</button>';
      if(data){row.querySelector('.apx-rel').value=data.rel;row.querySelector('.apx-person').value=data.name||''}
      row.querySelector('.apx-del').onclick=()=>row.remove();box.appendChild(row);row.querySelector('.apx-person').addEventListener('focus',people,{once:true});
    }
    document.getElementById(prefix+'RelAdd').onclick=()=>addRow();
    addRow();
  }
  function reset(prefix){const box=document.getElementById(prefix+'Rels');if(box)box.innerHTML='';const org=document.getElementById(prefix+'Orgs');if(org)org.value='';const btn=document.getElementById(prefix+'RelAdd');if(btn)btn.click()}
  function collect(prefix){
    const orgs=String((document.getElementById(prefix+'Orgs')||{}).value||'').split(/[\n，,;；]+/).map(s=>s.trim()).filter(Boolean);
    const lineage=[...document.querySelectorAll('#'+prefix+'Rels .apx-rel-row')].map(row=>{
      const rel=row.querySelector('.apx-rel').value,name=String(row.querySelector('.apx-person').value||'').trim();
      const card=(window.ALL||[]).find(c=>c.type==='actor'&&c.name===name);
      return card?{rel,parent_key:card.key,parent_name:name}:null;
    }).filter(Boolean);
    return {orgs,lineage};
  }
  window.resetApplyExtras=reset;window.collectApplyExtras=collect;
  function boot(){inject('addOrg','add');inject('apOrg','ap')}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
