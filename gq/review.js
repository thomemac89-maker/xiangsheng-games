/* v13.00-ui 亮色宣纸鎏金审查站 */
/* v12.23 多人审查工作台：连续浏览、云端草稿、统一原子发布、账号权限。 */
(function(){
  const RPC_MAP={
    xs_list:'xs_list_v2',xs_ov_list:'xs_ov_list_v2',xs_ov_set:'xs_ov_set_v2',xs_ov_toggle:'xs_ov_toggle_v2',xs_ov_del:'xs_ov_del_v2',
    xs_review:'xs_review_v2',xs_fb_note:'xs_fb_note_v2',xs_lin_set:'xs_lin_set_v2',xs_lin_admin:'xs_lin_admin_v2'
  };
  let reviewer=null,authReady=null,rpcWrapped=false;
  async function session(){if(!cloud)throw new Error('云端未连接');const r=await cloud.auth.getSession();if(r.error)throw r.error;if(!r.data)throw new Error('请先登录审核账号');return r.data}
  window.adminRpc=async function(name,args){
    args=args||{};Object.keys(args).forEach(k=>{if(k==='p_secret')delete args[k]});
    await session();const r=await cloud.database.rpc(name,args);if(r&&r.error)throw r.error;return r&&r.data;
  };
  function wrapLegacy(){
    if(rpcWrapped||!cloud||!cloud.database)return;rpcWrapped=true;
    const raw=cloud.database.rpc.bind(cloud.database);
    cloud.database.rpc=function(name,args){
      if(!RPC_MAP[name])return raw(name,args);
      const copy=Object.assign({},args||{});delete copy.p_secret;
      return window.adminRpc(RPC_MAP[name],copy).then(data=>({data,error:null})).catch(error=>({data:null,error}));
    };
  }
  async function me(){
    const s=await session();const r=await cloud.database.rpc('xs_review_me_v2');if(r.error)throw r.error;
    /* RETURNS TABLE 的 RPC 返回数组，取首条 */
    reviewer=Array.isArray(r.data)?(r.data[0]||null):(r.data||null);return reviewer;
  }
  async function login(){
    const s=await session().catch(()=>null);
    if(s){const ok=await me().catch(()=>null);if(ok)return enter()}
    const back=new URL(location.href);['code','state','provider'].forEach(k=>back.searchParams.delete(k));
    const r=await cloud.auth.signInWithOAuth({provider:'workbuddy',redirectTo:back.toString()});
    if(r.error)throw r.error;location.assign(r.data.url);
  }
  async function callback(){
    const u=new URL(location.href);if(!u.searchParams.has('code')&&!u.searchParams.has('error'))return false;
    const provider=u.searchParams.get('provider');if(provider!=='workbuddy')return false;
    if(u.searchParams.has('error'))throw new Error('登录授权未完成，请重试');
    const r=await cloud.auth.handleWorkBuddyCallback();if(r.error)throw r.error;
    ['code','state','provider'].forEach(k=>u.searchParams.delete(k));history.replaceState(null,'',u.pathname+u.search+u.hash);
    return true;
  }
  function gate(msg){
    const g=document.getElementById('aGate');if(!g)return;
    g.classList.remove('ahidden');document.getElementById('aMain').classList.add('ahidden');
    g.innerHTML='<div class="acard rvLock">'+
      '<div class="rvMark">审</div>'+
      '<div class="rvKicker">鼓韵 · 审核工作台</div>'+
      '<h3 class="rvLockT">审 查 台</h3>'+
      '<p class="rvLockP">多人协作审核 · 修改先存草稿 · 统一发布<br>用 WorkBuddy 账号登录，仅登记在册的审核员可进入。</p>'+
      '<div id="aAuthMsg" class="rvAuthMsg">'+(msg||'请使用已授权的 WorkBuddy 审核账号登录。')+'</div>'+
      '<button class="abtn" id="aLoginBtn">使用 WorkBuddy 登录</button>'+
      '<button class="abtn agray" id="aGameBtn">返回游戏</button>'+
      '<div class="rvLockTip">页面不保存管理员密钥 · 每次发布由云端校验审核身份</div></div>';
    document.getElementById('aLoginBtn').onclick=()=>login().catch(e=>{document.getElementById('aAuthMsg').textContent=e.message||'登录失败'});
    document.getElementById('aGameBtn').onclick=()=>{location.hash='#game';location.reload()};
  }
  function enter(){
    document.getElementById('aGate').classList.add('ahidden');document.getElementById('aMain').classList.remove('ahidden');
    const sub=document.querySelector('#aMain > .asub');if(sub)sub.textContent='多人协作审核 · 改动自动存草稿 · 勾选后统一发布';
    if(!document.getElementById('reviewBar'))document.getElementById('aCloudList').insertAdjacentHTML('beforebegin',
      '<div id="reviewBar" class="acard rvBar">'+
      '<div class="rvMe"><span class="rvAv">审</span><b id="reviewWho">审核员</b><span id="reviewSaveStat">草稿已同步</span></div>'+
      '<div id="reviewTabs">'+
        '<button class="abtn asmall on" id="rvTabAdd">申卡</button>'+
        '<button class="abtn asmall" id="rvTabCorr">勘误</button>'+
        '<button class="abtn asmall" id="rvTabLin">师承</button>'+
        '<button class="abtn asmall" id="rvTabPhoto">照片</button>'+
        '<button class="abtn asmall" id="rvTabHold">待定</button>'+
        '<button class="abtn asmall" id="rvTabAct">共建</button>'+
        '<button class="abtn asmall" id="rvTabMem">成员</button>'+
      '</div>'+
      '<div id="rvAddBar"><button class="abtn asmall agray" id="reviewCheckAll">全选待审</button><button class="abtn asmall" id="reviewPublish">统一发布（0）</button><span class="anote" style="margin:0">申卡、勘误勾选后统一发布；师承与照片用卡上的立即发布</span></div>'+
      '<div id="rvSearchRow" class="rvSearchRow">'+
        '<input id="rvSearch" placeholder="搜索姓名 / 卡名 / 内容 / 编号">'+
        '<details class="rvFilters"><summary><span>筛选与排序</span><span class="rvSumR"><span class="anote" id="rvPageStat"></span></span></summary><div class="rvFilterBody">'+
        '<label class="rvDateLab">申请日期 <input id="rvDateFrom" type="date"> 至 <input id="rvDateTo" type="date"></label>'+
        '<label class="rvSortLab">排序 <select id="rvOrder"><option value="desc">最新提交优先</option><option value="asc">最早提交优先</option></select></label>'+
        '<button class="abtn asmall agray" id="rvSearchReset">重置筛选</button>'+
        '</div></details>'+
        '</div>'+
      '<div id="reviewConflict" class="anote" style="color:#b33;margin-top:6px"></div></div>');
    const rbEl=document.getElementById('reviewBar');const rbHost=rbEl&&rbEl.parentElement&&rbEl.parentElement.closest('.acard');if(rbHost&&rbHost.parentElement)rbHost.parentElement.insertBefore(rbEl,rbHost);
    if(reviewer)document.getElementById('reviewWho').textContent=(reviewer.display_name||reviewer.name||reviewer.owner_id||'审核员')+' · '+(reviewer.role==='owner'?'主审核':'审核员');
    const TABS=['add','corr','lin','photo','hold','act','mem'];
    /* v17 成员管理仅主审核可见/可用；普通审核员看不到「成员」页签 */
    {const mb=document.getElementById('rvTabMem');if(mb)mb.style.display=(reviewer&&reviewer.role==='owner')?'':'none'}
    const TAB_Q={add:'搜索申卡：姓名 / 团体 / 介绍 / 编号',corr:'搜索勘误：姓名 / 卡名 / 内容 / 编号',lin:'搜索待审师承：姓名 / 师父 / 佐证内容 / 关系',photo:'搜索照片：姓名 / 卡名 / 编号',hold:'搜索待定：姓名 / 卡名 / 内容 / 编号',act:'搜索共建动态：姓名 / 卡名 / 动作 / 设备',mem:'搜索成员：姓名 / 账号'};
    const setTab=t=>{state.tab=t;state.offset=0;state.selected.clear();state.compactOpen.clear();
      TABS.forEach(k=>{const el=document.getElementById('rvTab'+k.charAt(0).toUpperCase()+k.slice(1));if(el)el.className='abtn asmall'+(t===k?' on':'')});
      document.getElementById('rvAddBar').style.display=(t==='add'||t==='corr'?'flex':'none');/* v12.29 勘误也用统一发布 */
      /* v12.46 每个分类都有自己的搜索：师承也显示搜索行（原先被隐藏，师承只能逐条翻） */
      const row=document.getElementById('rvSearchRow');row.style.display='flex';
      const si=document.getElementById('rvSearch');if(si)si.placeholder=TAB_Q[t]||TAB_Q.add;
      const df=document.getElementById('rvDateFrom');
      if(df){const lab=df.closest('label');if(lab)lab.style.display=(t==='lin'||t==='act'||t==='mem'?'none':'flex')}
      loadPage(true)};
    TABS.forEach(k=>{const el=document.getElementById('rvTab'+k.charAt(0).toUpperCase()+k.slice(1));if(el)el.onclick=()=>setTab(k)});
    const applySearch=()=>{clearTimeout(state.qT);state.q=document.getElementById('rvSearch').value.trim();state.dateFrom=document.getElementById('rvDateFrom').value||'';state.dateTo=document.getElementById('rvDateTo').value||'';state.offset=0;loadPage(true)};
    document.getElementById('rvSearch').oninput=()=>{clearTimeout(state.qT);state.qT=setTimeout(applySearch,350)};
    document.getElementById('rvDateFrom').onchange=applySearch;
    document.getElementById('rvDateTo').onchange=applySearch;
    document.getElementById('rvSearchReset').onclick=()=>{document.getElementById('rvSearch').value='';document.getElementById('rvDateFrom').value='';document.getElementById('rvDateTo').value='';applySearch()};
    /* v12.107 排序切换：清空已加载行与勾选（翻页 offset 依赖已加载条数，方向变了必须重来） */
    const orderSel=document.getElementById('rvOrder');
    if(orderSel){orderSel.value=state.order;orderSel.onchange=()=>{
      state.order=orderSel.value==='asc'?'asc':'desc';state.offset=0;state.selected.clear();updatePublishCount();
      if(state.tab==='lin')loadLinPending();else loadPage(true);
    }};
    document.getElementById('reviewPublish').onclick=publishSelected;
    document.getElementById('reviewCheckAll').onclick=()=>{document.querySelectorAll('.rvCard[data-st="pending"]').forEach(c=>{const k=c.querySelector('.rv-check');if(!k)return;k.checked=true;state.selected.add(+c.dataset.id)});updatePublishCount()};
    if(!document.getElementById('rvPeople')){const dl=document.createElement('datalist');dl.id='rvPeople';dl.innerHTML=(window.ALL||[]).filter(c=>c.type==='actor').map(c=>'<option value="'+esc(c.name)+'"></option>').join('');document.body.appendChild(dl)}
    const chips=(id,arr,key)=>{const box=document.getElementById(id);if(!box)return;box.innerHTML=arr.map(([v,n])=>'<button class="aChip'+(aFilter[key]===v?' on':'')+'" data-k="'+v+'">'+n+'</button>').join('');box.querySelectorAll('button').forEach(b=>b.onclick=()=>{aFilter[key]=b.dataset.k;chips(id,arr,key);state.offset=0;loadPage(true)})};
    chips('aFSt',[['all','全部'],['pending','未审'],['pass','已通过'],['rej','已驳回']],'st');    /* 类型筛选已由顶部「申卡/勘误」分栏取代，隐藏旧的类型 chips 行 */
    const tyRow=document.getElementById('aFTy');if(tyRow&&tyRow.parentElement)tyRow.parentElement.style.display='none';
    document.getElementById('aFAdRow').style.display='none';
    const noteEl=document.getElementById('aCloudList')&&document.getElementById('aCloudList').nextElementSibling;
    if(noteEl&&String(noteEl.className).indexOf('anote')>=0)noteEl.textContent='上方切换「申卡 / 勘误 / 师承 / 照片 / 待定 / 共建 / 成员」。申卡、勘误：改好勾选，点「统一发布」一次生效；师承与照片：点卡上的「通过并立即发布」；共建：实时查看观众的师承确认、评级异议与照片上传。';
    document.getElementById('aTreeBtn').onclick=()=>{try{sessionStorage.setItem('lin_auth_on','1')}catch(e){};document.getElementById('treeFrame').src='lineage.html?embed=1&t='+Date.now();document.getElementById('treeWrap').style.display='block'};
    document.getElementById('treeBack').onclick=()=>{document.getElementById('treeWrap').style.display='none';document.getElementById('treeFrame').src='about:blank';try{sessionStorage.removeItem('lin_auth_on')}catch(e){}};
    /* v12.28 首屏不再全量拉「用户上传」：旧 aUpLoad 走 xs_list 一次拖回全部反馈+照片（几十 MB），
       把分页首屏堵死——这正是"云端加载慢、记录出不来"的根源。改为切到该分栏时才加载。 */
    const upTab=document.querySelector('.aTab[data-p="uploads"]');
    if(upTab){const prev=upTab.onclick;upTab.onclick=()=>{if(prev)prev();if(!window._aUpLoaded){window._aUpLoaded=true;aUpLoad()}}}
    wrapLegacy();aRender();aCloudLoad();aOvLoad();ovAnyInit();aAddInit();aPackInit();aPhotoInit();aUpInit();
    /* v12.48 别的页面改了师承 → 审查站师承栏自动重载待审与当前编辑对象 */
    if(!window._rvActTimer){window._rvActTimer=setInterval(function(){try{if(reviewer&&state.tab==='act'&&!document.hidden)loadActs()}catch(e){}},10000)}
    if(!window._rvMemTimer){window._rvMemTimer=setInterval(function(){try{if(reviewer&&reviewer.role==='owner'&&state.tab==='mem'&&!document.hidden&&!memBusy)loadMem()}catch(e){}},10000)}
    if(window.XS_LIN_SYNC&&!window._rvLinSync){
      window._rvLinSync=true;
      window.XS_LIN_SYNC.listen(function(p){
        if(p&&String(p.source||'').indexOf('review-')===0)return;
        if(state.tab!=='lin')return;
        loadLinPending();
        if(state.linKey)loadLin();
      });
    }
  }
  const state={rows:[],drafts:{},timers:{},selected:new Set(),busy:false,tab:'add',
    q:'',dateFrom:'',dateTo:'',offset:0,total:0,loading:false,reqSeq:0,pageSize:24,linKey:'',linOpen:{},compactOpen:new Set(),order:'desc'};
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const types={actor:'演员',duo:'搭档',master:'师徒',work:'作品',spring:'春晚',history:'事件',region:'地区'};
  const rels=[['shicheng','师承'],['fuzi','父亲'],['daila','代拉师弟'],['tiaomen','跳门'],['qingmen','清门'],['haiqing','海青'],['bukao','不可考']];
  const RARES=['N','R','SR','SSR','UR','ZR','H'];
  function findCard(p){
    const ALL=window.ALL||[];
    if(p&&p.t){const c=ALL.find(x=>x.key===p.t);if(c)return c}
    const nm=p&&(p.n||p.t);
    if(nm){return ALL.find(x=>x.name===nm&&x.type==='actor')||ALL.find(x=>x.name===nm)||null}
    return null;
  }
  function cardFields(c){
    if(!c)return null;
    const d=c.data||[];
    if(c.type==='actor')return {name:c.name,rare:c.rare,era:d[1]||'',region:d[3]||'',tags:d[4]||'',desc:d[5]||''};
    return {name:c.name,rare:c.rare,era:'',region:'',tags:'',desc:''};
  }
  function rareSel(fieldName,val){
    return '<select data-field="'+fieldName+'" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid #cdbb9c;border-radius:8px;background:#fffdf6;font:13px var(--kai)">'+
      RARES.map(x=>'<option value="'+x+'" '+(x===val?'selected':'')+'>'+x+'</option>').join('')+'</select>';
  }
  function baseDraft(r){
    const d=r.payload||{},ty=r.kind==='add'?(d.ty||'actor'):(d.ty||'data');
    let row={};
    if(r.kind==='add')row={ty,n:d.n||'',rare:d.rare||'R',era:d.era||'',region:d.region||'',org:d.org||'',orgs:d.orgs||[],desc:d.msg||'',tags:d.tags||'',img:d.img||''};
    else if(ty==='rare')row={rare:d.to||'R'};
    else if(ty==='lin')row={};
    else {const cur=cardFields(findCard(d))||{};row={desc:cur.desc||d.msg||'',org:d.org||'',era:cur.era||d.era||'',region:cur.region||d.region||'',tags:cur.tags||d.tags||'',rare:cur.rare||d.cur||''};}
    return {action:'',note:'',row,lineage:d.lineage||[],kind:r.kind==='add'?'add':(ty==='lin'?'lin':ty),okey:d.t||r.target||'',base_version:r.review_version||0};
  }
  function mergeDraft(r){
    const d=state.drafts[r.id];if(!d)return baseDraft(r);
    const base=baseDraft(r);
    /* v12.28d 图片兜底：剥离期保存的历史草稿 row.img 为空，会盖掉刚恢复的提交照片。
       编辑器没有图片字段、审核员无法主动清图，空值一律视为历史产物，用 base 的图补回。 */
    const row=Object.assign({},base.row,d.row||{});
    if(!row.img&&base.row.img)row.img=base.row.img;
    /* 已生效/已驳回的反馈：忽略残留草稿的 action 与脏版本，避免显示"未发布"假象、避免再次被勾进发布 */
    if(r.status&&r.status!=='pending'){
      return Object.assign({},base,{row,lineage:d.lineage||base.lineage,note:d.note||'',action:'',base_version:r.review_version||0});
    }
    return Object.assign(base,d,{row,lineage:d.lineage||base.lineage,base_version:r.review_version||0});
  }
  async function loadDrafts(){
    const rows=await adminRpc('xs_review_draft_list_v2');state.drafts={};(rows||[]).forEach(d=>state.drafts[d.fb_id]=d.patch||d);
  }
  async function saveDraft(r,quiet){
    const d=state.drafts[r.id];if(!d||!d.action)return;
    clearTimeout(state.timers[r.id]);const stat=document.getElementById('reviewSaveStat');if(stat)stat.textContent='正在保存草稿…';
    try{
      /* v20 防"勘误发布把新评级改回去"：审核员没动过评级下拉时，草稿里带的 rare 只是打开页面那一刻的旧值，
         发布后会把期间别人批量改好的评级覆盖回旧档。未改动过就不提交 rare 字段，由云端保留当前评级。 */
      let patch=d;
      if(d.row&&d.kind&&d.kind!=='add'&&d.kind!=='rare'&&!d._rareDirty&&Object.prototype.hasOwnProperty.call(d.row,'rare')){
        patch=Object.assign({},d,{row:Object.assign({},d.row)});delete patch.row.rare;
      }
      const saved=await adminRpc('xs_review_draft_save_v2',{p_fb_id:r.id,p_action:d.action,p_patch:patch,p_base_version:d.base_version});
      /* 保持 state.drafts[r.id] 引用稳定：bindCard 持有的 d 必须仍是同一对象，否则后续编辑会丢失 */
      if(stat)stat.textContent='草稿已同步 '+new Date().toLocaleTimeString('zh-CN');
      const card=document.querySelector('.rvCard[data-id="'+r.id+'"]');if(card){card.dataset.action=d.action;card.classList.add('dirty')}
      updatePublishCount();
    }catch(e){if(stat)stat.textContent='草稿保存失败：'+e.message;if(!quiet)toast('草稿保存失败：'+e.message)}
  }
  function schedule(r){clearTimeout(state.timers[r.id]);state.timers[r.id]=setTimeout(()=>saveDraft(r,true),650)}
  function updatePublishCount(){const b=document.getElementById('reviewPublish');if(b){const n=[...state.selected].filter(id=>{const r=state.rows.find(x=>x.id===id);const d=state.drafts[id];return r&&r.status==='pending'&&d&&d.action}).length;b.textContent='统一发布（'+n+'）'}}
  function field(label,key,val,multiline){
    return '<label style="display:block;font-size:11px;color:#7a6a50;margin:7px 0 3px">'+label+'</label>'+(multiline?
      '<textarea data-field="'+key+'" rows="3" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid #cdbb9c;border-radius:8px;background:#fffdf6;font:13px var(--kai)">'+esc(val)+'</textarea>':
      '<input data-field="'+key+'" value="'+esc(val)+'" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid #cdbb9c;border-radius:8px;background:#fffdf6;font:13px var(--kai)">');
  }
  /* 图鉴式卡面预览：复用主站的 ovApplyRow / ovMiniCard，把草稿实时渲染成真实卡面。
     before=线上当前卡；after=套用草稿后的卡。改哪个字段，右边卡面立刻跟着变。 */
  function previewPair(r,d,isAdd,ty){
    if(ty==='lin')return '';
    if(typeof ovMiniCard!=='function'||typeof ovApplyRow!=='function')return '';
    const row=Object.assign({},d.row||{});
    if(row.orgs&&row.orgs.length&&!row.org)row.org=row.orgs.join(' / ');
    let before=null,after=null;
    try{before=isAdd?null:findCard(r.payload||{})}catch(e){before=null}
    try{after=ovApplyRow(before,row,isAdd)}catch(e){after=null}
    if(!before&&!after)return '<div class="rvPrev"><div class="rvPrevHint">卡面预览不可用：卡池与草稿都没能生成这张卡</div></div>';
    return '<div class="rvPrev" data-prev="'+r.id+'"><div class="rvPrevPair">'+
      (before?ovMiniCard(before,'当前卡面'):'')+
      (before&&after?'<div class="ovArrow">→</div>':'')+
      (after?ovMiniCard(after,isAdd?'将新增卡面':'改后效果'):'')+
      '</div><div class="rvPrevHint">'+(before&&after?'改哪个字段，右边卡面就跟着变':'编辑后实时预览')+'</div></div>';
  }
  function cardHtml(r){
    /* v12.105 申卡的卡类型以草稿里的 ty 为准（审核时可以直接把误申的「作品」改成「演员」），
       只有草稿没写类型时才回落到申请原文的类型。 */
    const p=r.payload||{},d=mergeDraft(r),isAdd=r.kind==='add',ty=isAdd?((d.row&&d.row.ty)||p.ty||'actor'):(p.ty||'data');
    const card=isAdd?null:findCard(p),cur=cardFields(card);
    /* v12.36 修复：curName 原声明在 if(compact) 块内，却被块外的返回模板引用，
       块级作用域跨不出去 → 每条勘误渲染都抛 ReferenceError（curName is not defined），
       被逐卡兜底接住后表现为"全部渲染失败"。提到函数作用域。 */
    const curName=cur?cur.name:'新卡';
    const original=isAdd?[['姓名',p.n],['类型',types[ty]],['建议评级',p.rare],['年代',p.era],['地区',p.region],['团体',[].concat(p.orgs||[],p.org||[]).filter(Boolean).join(' / ')],['标签',p.tags],['介绍',p.msg],['联系方式',p.ct]]:
      [['目标',p.n||r.target],['卡ID',p.t],['类型',p.ty],['申请人建议评级',p.to],['原话',p.msg],['联系方式',p.ct]];
    const rows=original.filter(x=>x[1]!=null&&x[1]!=='').map(([k,v])=>'<div style="display:grid;grid-template-columns:84px 1fr;gap:8px;padding:4px 0;border-bottom:1px dashed #e4d7bd"><span style="color:#8a7a5a">'+esc(k)+'</span><span style="white-space:pre-wrap;word-break:break-word">'+esc(v)+'</span></div>').join('');
    /* 图鉴式卡面预览：直接摆真实卡，改动实时反映（不再只是纯文本表格） */
    let curBox=ty==='photo'?'':previewPair(r,d,isAdd,ty);
    let editor='';
    /* v12.105 申卡「卡类型」可直接改：观众/作者常把演员申成作品、把作品申成搭档，
       过去只能驳回重申（用户还收不到消息）。现在在草稿里改 ty，发布时按新类型建卡。
       改类型只影响这张还没进卡池的申请，不涉及任何玩家已持有的卡，无存档风险。 */
    if(isAdd){
      const tySel='<label style="display:block;font-size:11px;color:#7a6a50;margin:7px 0 3px">卡类型（申错了直接改，发布按这里建卡）</label>'+
        '<select data-field="ty" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid #cdbb9c;border-radius:8px;background:#fffdf6;font:13px var(--kai)">'+
        Object.keys(types).map(k=>'<option value="'+k+'" '+(k===ty?'selected':'')+'>'+types[k]+'卡</option>').join('')+'</select>';
      const rareRow='<label style="display:block;font-size:11px;color:#7a6a50;margin:7px 0 3px">评级</label>'+rareSel('rare',d.row.rare);
      const descRow=field('介绍','desc',d.row.desc,true);
      if(ty==='actor')editor=tySel+field('姓名','n',d.row.n)+rareRow+field('年代','era',d.row.era)+field('地区','region',d.row.region)+field('所属团体（每行一个）','orgs',(d.row.orgs||[]).join('\n'),true)+field('标签','tags',d.row.tags)+descRow;
      else if(ty==='duo'||ty==='master')editor=tySel+field(ty==='duo'?'甲':'师父','a',d.row.a)+field(ty==='duo'?'乙':'徒弟','b',d.row.b)+rareRow+descRow;
      else if(ty==='work')editor=tySel+field('作品名','n',d.row.n)+field('表演者','who',d.row.who)+rareRow+descRow;
      else if(ty==='spring')editor=tySel+field('年份','year',d.row.year)+field('节目名','n',d.row.n)+field('表演者','who',d.row.who)+rareRow;
      else if(ty==='history')editor=tySel+field('年代','year',d.row.year)+field('事件名','n',d.row.n)+rareRow+descRow;
      else editor=tySel+field('地区名','n',d.row.n)+field('分类标签','tag',d.row.tag)+rareRow+descRow;
    }else if(ty==='rare')editor='<label style="display:block;font-size:11px;color:#7a6a50;margin:7px 0 3px">发布评级</label>'+rareSel('rare',d.row.rare)+field('标签','tags',d.row.tags);
    else if(ty==='lin')editor='<div class="anote" style="margin:8px 0">该申请发布后写入待审师承，不会直接定格。</div>';
    else if(ty==='photo')editor='<div class="anote" style="margin:8px 0;background:#fff6e8;border:1px dashed #cdbb9c;padding:9px 11px;border-radius:8px">观众直接上传、已全站生效的照片（每人限传一张）。<b>驳回</b>即下架并释放该用户额度，<b>通过</b>可恢复上线。</div>';
    else editor='<label style="display:block;font-size:11px;color:#7a6a50;margin:7px 0 3px">评级</label>'+rareSel('rare',d.row.rare)+field('修正后的介绍 / 内容','desc',d.row.desc,true)+field('年代','era',d.row.era)+field('地区','region',d.row.region)+field('团体','org',d.row.org)+field('标签','tags',d.row.tags);
    /* v12.29 勘误也走统一发布：申卡 + 勘误都用「加入发布清单」；照片与师承申请保留立即发布（各自独立通道） */
    const batchable=ty!=='photo'&&ty!=='lin';
    const acts=(batchable
      ?'<button class="abtn asmall" data-act="pass">通过并加入发布</button><button class="abtn asmall ared" data-act="rej">驳回并加入发布</button>'
      :'<button class="abtn asmall" data-act="onepass">通过并立即发布</button><button class="abtn asmall ared" data-act="onerej">驳回并立即发布</button>')
      +(r.status==='pending'?'<button class="abtn asmall agray" data-act="hold">转入待定</button>':'')
      +(r.status==='hold'?'<button class="abtn asmall" data-act="unhold">恢复待审</button>':'');
    const actsHint=batchable?'改动先存草稿，勾选后点上方「统一发布」才生效':(ty==='photo'?'照片即刻生效，点按钮即发布':'师承即刻写入待审，点按钮即发布');
    let lin=(d.lineage||[]).map((x,i)=>'<div class="rvLin" data-i="'+i+'" style="display:grid;grid-template-columns:96px 1fr 28px;gap:5px;margin-top:5px"><select data-lin-rel style="padding:7px 4px;border:1px solid #cdbb9c;border-radius:7px;background:#fff">'+rels.map(([v,n])=>'<option value="'+v+'" '+(v===x.rel?'selected':'')+'>'+n+'</option>').join('')+'</select><input data-lin-name value="'+esc(x.parent_name||'')+'" style="min-width:0;padding:7px;border:1px solid #cdbb9c;border-radius:7px;background:#fff"><button type="button" data-lin-del style="border:0;background:none;color:#b33">×</button></div>').join('');
    const stTxt=r.status==='pending'?'待审':(r.status==='hold'?'待定':(r.status==='pass'?'已通过':'已驳回'));
    const stCls=r.status==='pending'?'pending':(r.status==='hold'?'hold':(r.status==='pass'?'pass':'rej'));
    const isPhoto=ty==='photo';
    const femOn=/女相声演员|巾帼/.test(String(d.row.tags||''));
    const showFem=!isPhoto&&((isAdd&&ty==='actor')||(!isAdd&&card&&card.type==='actor'));
    const fullBtn='<button class="abtn asmall agray" data-act="full">完整编辑（师承/照片）</button>';
    /* v12.31 勘误审核页紧凑化：只在勘误 tab 生效，申卡 tab 保持原样 */
    const compact=state.tab==='corr';
    const detail=curBox+
      '<div class="rvGrid">'+
      '<div class="rvCol"><div class="rvColT">提交者原始信息</div>'+rows+(p.img?'<img src="'+esc(p.img)+'" alt="提交照片" class="rvPhoto">':((r.has_img||p.has_img)?'<button class="abtn asmall agray" data-act="img" style="margin-top:7px">查看提交照片</button>':''))+'</div>'+
      '<div class="rvCol"><div class="rvColT blue">审核修改区</div>'+editor+
      (showFem?'<label class="rvFem"><input type="checkbox" class="rv-fem" '+(femOn?'checked':'')+'> 女相声演员 · 并入巾帼芳华包</label>':'')+
      (isPhoto?'':'<div class="rvLinWrap"><div class="rvLinT">师承 / 关系<span>发布后仍需全员审核通过才定格</span></div><div id="rvLinBox">'+lin+'</div><button type="button" id="rvLinAdd" class="abtn asmall agray">添加一条关系</button></div>')+
      field('审核留言 / 发布备注','note',d.note,true)+'</div></div>';
    /* 摘要行：一眼看清申请人诉求与当前差异 */
    let digest='';
    if(compact){
      const lines=[];
      if(!isAdd){
        if(p.msg)lines.push(['观众原话',String(p.msg).slice(0,140)]);
        if(p.to&&p.to!=='')lines.push(['建议评级',String(p.to)]);
        if(p.ty)lines.push(['类型',types[p.ty]||p.ty]);
      }else{
        lines.push(['类型',types[ty]||ty]);
        if(p.n)lines.push(['姓名',p.n]);
      }
      digest='<div class="rvDigest">'+lines.map(([k,v])=>'<div class="rvDigestRow"><span class="k">'+esc(k)+'</span><span class="v">'+esc(v)+'</span></div>').join('')+'</div>'+
        '<div class="rvQuick">'+
        '<button class="abtn asmall" data-act="pass">✓ 通过</button>'+
        '<button class="abtn asmall ared" data-act="rej">✕ 驳回</button>'+
        (r.status==='pending'?'<button class="abtn asmall agray" data-act="hold">待定</button>':'')+
        (r.status==='hold'?'<button class="abtn asmall agray" data-act="unhold">恢复待审</button>':'')+
        '</div>'+
        '<button type="button" class="rvFoldBtn">展开细审 ▾</button>';
    }
    const quickActs=compact?fullBtn+'<button class="abtn asmall agray" data-act="clear">清除</button>':acts+fullBtn+'<button class="abtn asmall agray" data-act="clear">清除</button>';
    return '<article class="aitem rvCard'+(compact?' rvCompact':'')+(compact&&state.compactOpen.has(r.id)?' rvOpen':'')+'" data-id="'+r.id+'" data-action="'+esc(d.action)+'" data-st="'+stCls+'">'+
      '<div class="rvHead"><div class="rvHeadTop">'+
        (ty!=='photo'&&ty!=='lin'&&r.status==='pending'?'<input type="checkbox" class="rv-check rvPickBox" '+(state.selected.has(r.id)?'checked':'')+'>':'')+
        '<span class="rvId">#'+r.id+'</span>'+
        '<span class="rvKind">'+esc(isAdd?'申卡 · '+types[ty]:(ty==='lin'?'师承申请':(ty==='photo'?'观众照片':'勘误 · '+ty)))+'</span>'+
        '<span class="rvSt '+stCls+'">'+stTxt+'</span>'+
        (d.action?'<span class="rvDirty '+(d.action==='pass'?'pass':'rej')+'">'+(d.action==='pass'?'已选通过':'已选驳回')+' · 未发布</span>':'')+
      '</div>'+
      '<div class="rvName">'+esc(p.n||r.target||'申请')+(compact&&!isAdd&&curName&&curName!==(p.n||r.target)?' <span style="font:10px var(--song);color:#8a7a5a">当前：'+esc(curName)+'</span>':'')+'</div>'+
      '<div class="rvMeta">'+esc(new Date(r.created_at).toLocaleString('zh-CN'))+' · 版本 '+(r.review_version||0)+'</div>'+
      digest+'</div>'+
      '<div class="abd"><div class="rvDetail">'+detail+'</div>'+
      '<div class="rvActs">'+quickActs+'</div>'+
      '<div class="rvActsHint">'+actsHint+'</div></div></article>';
  }
  function bindCard(r,el){
    /* 关键：直接持有 state.drafts 中的对象，确保点击/编辑/保存操作同一份引用 */
    if(!state.drafts[r.id])state.drafts[r.id]=mergeDraft(r);
    const d=state.drafts[r.id];
    const ck=el.querySelector('.rv-check');if(ck)ck.onchange=e=>{e.target.checked?state.selected.add(r.id):state.selected.delete(r.id);updatePublishCount()};
    /* v12.31 勘误紧凑模式：展开/收起细审 */
    const fb=el.querySelector('.rvFoldBtn');
    if(fb){
      if(el.classList.contains('rvOpen'))fb.textContent='收起细审 ▴';
      fb.onclick=()=>{const open=el.classList.toggle('rvOpen');open?state.compactOpen.add(r.id):state.compactOpen.delete(r.id);fb.textContent=open?'收起细审 ▴':'展开细审 ▾'};
    }
    const p0=r.payload||{},isAdd0=r.kind==='add',ty0=isAdd0?((d.row&&d.row.ty)||p0.ty||'actor'):(p0.ty||'data');
    let prevT=null;
    /* 编辑后重画「改后卡面」：防抖 220ms，避免每敲一个字都重载图片 */
    const refreshPrev=()=>{clearTimeout(prevT);prevT=setTimeout(()=>{const box=el.querySelector('.rvPrev');if(!box)return;const html=previewPair(r,d,isAdd0,ty0);if(html)box.outerHTML=html},220)};
    /* 脏标记：头部右侧「已选通过 / 已选驳回 · 未发布」徽章 */
    const marksDirty=()=>{let dt=el.querySelector('.rvDirty');
      if(!d.action){if(dt)dt.remove();return}
      if(!dt){dt=document.createElement('span');dt.className='rvDirty';const top=el.querySelector('.rvHeadTop');if(top)top.appendChild(dt)}
      dt.className='rvDirty '+(d.action==='pass'?'pass':'rej');
      dt.textContent=(d.action==='pass'?'已选通过':'已选驳回')+' · 未发布'};
    el.querySelectorAll('[data-field]').forEach(inp=>{const ev=()=>{const k=inp.dataset.field;if(k==='note')d.note=inp.value;else if(k==='orgs')d.row.orgs=inp.value.split(/[\n，,;；]+/).map(s=>s.trim()).filter(Boolean);else d.row[k]=inp.value;if(k==='rare')d._rareDirty=true;if(d.action)marksDirty();
      /* v12.105 切卡类型：字段结构整体变了（姓名/甲乙/作品名…互不相同），必须重绘这张卡。
         草稿里已填的名字与介绍跟着 row 一起带过去，不用重填。 */
      if(k==='ty'){clearTimeout(state.timers[r.id]);try{saveDraft(r,true).then(()=>{try{render()}catch(e){}})}catch(e){try{render()}catch(_){}}return}
      refreshPrev();schedule(r)};inp.oninput=ev;if(inp.tagName==='SELECT')inp.onchange=ev});
    /* 巾帼包：勾选即写入「女相声演员」标签，取消即移除 */
    const fem=el.querySelector('.rv-fem');
    if(fem)fem.onchange=()=>{
      const tags=String(d.row.tags||'').split(/[,，、;；\s]+/).filter(Boolean).filter(t=>t!=='女相声演员');
      if(fem.checked)tags.push('女相声演员');
      d.row.tags=tags.join(',');
      const ti=el.querySelector('[data-field="tags"]');if(ti)ti.value=d.row.tags;
      refreshPrev();schedule(r);
      toast(fem.checked?'已标记女相声演员，发布后并入巾帼芳华包':'已取消巾帼包标记');
    };
    const addLin=()=>{const box=el.querySelector('#rvLinBox'),row=document.createElement('div');row.style.cssText='display:grid;grid-template-columns:96px 1fr 28px;gap:5px;margin-top:5px';row.innerHTML='<select data-lin-rel style="padding:7px 4px;border:1px solid #cdbb9c;border-radius:7px">'+rels.map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'</select><input data-lin-name style="min-width:0;padding:7px;border:1px solid #cdbb9c;border-radius:7px"><button type="button" data-lin-del style="border:0;background:none;color:#b33">×</button>';row.querySelector('[data-lin-del]').onclick=()=>{row.remove();syncLin()};box.appendChild(row);ppAttach(row.querySelector('[data-lin-name]'))};
    const syncLin=()=>{d.lineage=[...el.querySelectorAll('.rvLin')].map(row=>{const name=row.querySelector('[data-lin-name]').value.trim(),c=(window.ALL||[]).find(x=>x.type==='actor'&&x.name===name);return c?{rel:row.querySelector('[data-lin-rel]').value,parent_key:c.key,parent_name:name}:null}).filter(Boolean);schedule(r)};
    const linAddBtn=el.querySelector('#rvLinAdd');if(linAddBtn)linAddBtn.onclick=addLin;
    el.querySelectorAll('[data-lin-rel],[data-lin-name]').forEach(x=>x.oninput=syncLin);
    el.querySelectorAll('[data-lin-name]').forEach(ppAttach);
    el.querySelectorAll('[data-lin-del]').forEach(b=>b.onclick=()=>{b.closest('.rvLin').remove();syncLin()});
    el.querySelectorAll('[data-act]').forEach(b=>b.onclick=async()=>{
      const a=b.dataset.act;
      /* 已生效/已驳回的反馈：发布类操作全部拦截，防止草稿复活与重复发布 */
      if(p0.ty!=='photo'&&r.status&&r.status!=='pending'&&['pass','rej','onepass','onerej'].indexOf(a)>=0){
        toast(r.status==='hold'?'该条目在「待定」中，请先点「恢复待审」':('该申请已'+(r.status==='pass'?'通过':'驳回')+'，无需重复操作'));return;
      }
      /* 观众照片：直接翻转 feedback 状态即上线/下架（xs_photos_pub 只读 pass+photo），不走 override/草稿 */
      if((a==='onepass'||a==='onerej')&&p0.ty==='photo'){
        const want=a==='onepass'?'pass':'rej';
        if(want==='rej'&&!confirm('驳回这张照片？全站将不再显示。'))return;
        b.disabled=true;const old0=b.textContent;b.textContent=(want==='pass'?'上线中…':'驳回中…');
        try{await adminRpc('xs_review_v2',{p_id:r.id,p_status:want});toast(want==='pass'?'照片已全站上线':'照片已驳回下架');await aCloudLoad()}
        catch(e){b.disabled=false;b.textContent=old0;const cf=document.getElementById('reviewConflict');if(cf){cf.textContent='照片处理失败：'+(e.message||e);cf.style.cssText='color:#fff;background:#b8281e;padding:9px 11px;border-radius:9px;margin-top:8px;font:700 12px var(--kai)';cf.scrollIntoView({block:'center'})}toast('照片处理失败：'+(e.message||e))}
        return;
      }
      /* 勘误：单条原子发布，不进批量清单 */
      if(a==='onepass'||a==='onerej'){
        const want=a==='onepass'?'pass':'rej';
        if(want==='rej'&&!confirm('确认驳回这条申请？'))return;
        if(want==='pass'){const pb=draftProblem(r,d);if(pb){toast('还不能发布：'+pb);return}}
        d.action=want;b.disabled=true;const old=b.textContent;b.textContent='发布中…';
        try{
          await saveDraft(r,true);
          const res=await adminRpc('xs_review_publish_v2',{p_ids:[r.id],p_expected:1});
          const pub=(res&&res.published)||0;
          if(pub>0){toast('已发布 '+pub+' 条')}
          else{
            /* v12.52 根因修复：旧版 published=0 被 `||1` 伪装成「已发布 1 条」，
               审核员看到成功、实际 override 一个字没写 —— 这正是「通过没上卡面」的假象来源。 */
            const why=[];
            if(res&&res.skipped)why.push('云端跳过 '+res.skipped+' 条（状态已处理或草稿缺失）');
            if(res&&res.stale)why.push('版本冲突 '+res.stale+' 条（#'+(res.stale_ids||[]).join(',#')+'）');
            if(res&&res.bad)why.push('类型或卡号无法识别 '+res.bad+' 条（#'+(res.bad_ids||[]).join(',#')+'）');
            const cf=document.getElementById('reviewConflict');
            const hint=(res&&res.bad)?'；请把「卡类型」改对，或是在「实时改动」里核对卡号（水穴群口卡、神卡不支持改）'
              :(res&&res.stale)?'；已按最新版本重发仍冲突，请刷新页面后再试一次'
              :'；请在「申卡 / 勘误」页用统一发布重试';
            if(cf){cf.textContent='发布未生效：实际 0 条。'+(why.join('；')||'云端未写入任何卡面改动')+hint;cf.style.cssText='color:#fff;background:#b8281e;padding:9px 11px;border-radius:9px;margin-top:8px;font:700 12px var(--kai)';cf.scrollIntoView({block:'center'})}
            toast('发布未生效，实际 0 条');
          }
          await window.reviewLoad()
        }
        catch(e){b.disabled=false;b.textContent=old;const cf=document.getElementById('reviewConflict');if(cf){cf.textContent='发布失败：'+(e.message||e);cf.style.cssText='color:#fff;background:#b8281e;padding:9px 11px;border-radius:9px;margin-top:8px;font:700 12px var(--kai)';cf.scrollIntoView({block:'center'})}toast('发布失败：'+(e.message||e))}
        return;
      }
      /* 完整编辑器：调回旧版全屏编辑器，师承/照片/巾帼包/评级全在里面 */
      if(a==='full'){if(typeof ovEdit==='function'){ovEdit(r)}else{toast('完整编辑器不可用，请刷新页面')}return}
      /* 待定：移出待审列表，单独分组保管（师父未进卡包、资料不全等情况） */
      if(a==='hold'||a==='unhold'){
        const hold=a==='hold';b.disabled=true;
        try{await adminRpc('xs_review_hold_v2',{p_ids:[r.id],p_hold:hold});delete state.drafts[r.id];state.selected.delete(r.id);toast(hold?'已移入「待定」，不再占待审列表':'已恢复待审');await loadPage(true)}
        catch(e){b.disabled=false;toast('操作失败：'+(e.message||e))}
        return;
      }
      /* 提交照片按需加载：列表不再携带 base64，避免一次拉几十 MB 把手机拖死 */
      if(a==='img'){
        b.disabled=true;const old1=b.textContent;b.textContent='加载中…';
        try{const src=await adminRpc('xs_review_img_v3',{p_id:r.id});if(!src)throw new Error('该申请没有照片');
          const im=document.createElement('img');im.src=src;im.className='rvPhoto';im.alt='提交照片';b.replaceWith(im)}
        catch(e){b.disabled=false;b.textContent=old1;toast('照片加载失败：'+(e.message||e))}
        return;
      }
      /* 清除：移出审核列表，但不删除提交记录、不撤销已上线卡面/照片。
         旧版只删草稿，申请仍留在列表，所以看起来像「点了没用」。 */
      if(a==='clear'){
        if(!confirm('清除这条审核记录？\n\n只移出审核列表，不删原始记录，也不撤销已上线的卡面或照片。\n\n注意：清除 ≠ 驳回。清除后提交者永远收不到结果通知。\n要让对方知道结果，请用「驳回并加入发布」（可写留言），或改好内容后「通过」。'))return;
        b.disabled=true;const oldClear=b.textContent;b.textContent='清除中…';
        try{
          const res=await adminRpc('xs_review_ignore_v2',{p_fb_id:r.id});
          if(!res||!res.ok)throw new Error((res&&res.msg)||'操作未生效');
          delete state.drafts[r.id];state.selected.delete(r.id);
          toast('已移出审核列表（原始记录保留）');await loadPage(true);
        }catch(e){b.disabled=false;b.textContent=oldClear;toast('清除失败：'+(e.message||e))}
        return;
      }
      d.action=a;el.dataset.action=a;state.selected.add(r.id);const c3=el.querySelector('.rv-check');if(c3)c3.checked=true;marksDirty();updatePublishCount();
      toast(a==='pass'?'已加入发布清单':'已驳回并加入发布清单');
      await saveDraft(r);
    });
  }
  /* v16 共建动态：实时呈现观众的师承确认、评级异议/确认、照片上传、评级变更 */
  let actsBusy=false;
  async function loadActs(){
    const list=document.getElementById('aCloudList');if(!list)return;
    if(actsBusy)return;actsBusy=true;
    if(!state.rows.length)list.innerHTML='<div class="aempty">正在读取共建动态…</div>';
    try{
      const res=await adminRpc('xs_acts_list_v1',{p_limit:150});
      if(state.tab!=='act')return;
      const rows=(res&&res.rows)||[];
      const lab={lin_add:'师承提交',lin_vote:'师承确认',lin_confirm:'师承入谱',rare_prop:'评级异议',rare_vote:'评级确认',rare_apply:'评级变更',photo_up:'上传照片'};
      const cleanKey=v=>String(v==null?'':v).replace(/^[^:]+:/,'');
      const detailText=r=>{
        const d=r.detail||{};
        if(r.kind==='lin_add')return '提交师承：'+cleanKey(d.parent_key)+' → '+cleanKey(d.child_key)+(d.note?' · '+String(d.note).slice(0,120):'');
        if(r.kind==='lin_vote')return '师承确认：'+cleanKey(d.parent_key)+' → '+cleanKey(d.child_key)+(d.agree?' · 认可':' · 有误')+'（认可 '+d.yes+' / 有误 '+d.no+'，'+(d.status==='confirmed'?'已满 3 人自动入谱':d.status==='pending'?'待定':'其他')+'）';
        if(r.kind==='lin_confirm')return '师承入谱：'+cleanKey(d.parent_key)+' → '+cleanKey(d.child_key)+'（3 人认可，已自动接入总谱）';
        if(r.kind==='rare_prop')return '发起评级异议：'+cleanKey(d.name)+' '+d.from+' → '+d.to+(d.note?' · '+String(d.note).slice(0,120):'');
        if(r.kind==='rare_vote')return '评级确认：'+cleanKey(d.name)+' '+d.from+' → '+d.to+(d.agree?' · 确定':' · 反对')+'（确定 '+d.yes+' / 反对 '+d.no+'，'+(d.status==='passed'?'已通过':d.status==='rejected'?'已否决':'征集中')+'）';
        if(r.kind==='rare_apply')return '评级已变更：'+cleanKey(d.name)+' '+d.from+' → '+d.to+'（3 人确定，全站生效）';
        if(r.kind==='photo_up')return '上传照片：'+cleanKey(d.name)+(d.msg?' · '+String(d.msg).slice(0,120):'')+'（已直传全站生效）';
        return JSON.stringify(d).slice(0,180);
      };
      const q=(state.q||'').toLowerCase().trim();
      const filtered=rows.filter(r=>!q||JSON.stringify(r).toLowerCase().indexOf(q)>=0);
      const html=filtered.map(r=>{
        const d=r.detail||{};
        const imgBtn=(r.kind==='photo_up'&&d.fb_id)?'<button class="abtn asmall agray" data-actimg="'+d.fb_id+'">查看照片</button>':'';
        return '<div class="acard" style="padding:10px 12px;margin:8px 0"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="rvId">#'+r.id+'</span><b style="font-family:var(--kai);font-size:13px">'+esc(lab[r.kind]||r.kind)+'</b><span class="anote" style="margin:0">'+esc(new Date(r.created_at).toLocaleString('zh-CN'))+'</span><span class="anote" style="margin:0">'+(r.dev?'设备 '+esc(String(r.dev).slice(0,18)):'')+'</span></div><div style="margin-top:6px;font:12px/1.7 var(--song);white-space:pre-wrap;word-break:break-word">'+esc(detailText(r))+'</div>'+(imgBtn?'<div style="margin-top:7px">'+imgBtn+'</div>':'')+'</div>';
      }).join('');
      list.innerHTML=(html||'<div class="aempty">'+(q?'没有匹配「'+esc(state.q)+'」的共建动态':'暂无共建动态')+'</div>')+
        '<div class="anote" style="margin:8px 0;font-size:11px">每 10 秒自动刷新 · 观众端的师承提交/确认、评级异议与确认、照片上传都会同步出现在这里</div>';
      list.querySelectorAll('[data-actimg]').forEach(b=>b.onclick=async()=>{
        b.disabled=true;const old=b.textContent;b.textContent='加载中…';
        try{const src=await adminRpc('xs_review_img_v3',{p_id:+b.dataset.actimg});if(!src)throw new Error('该记录没有照片');
          const im=document.createElement('img');im.src=src;im.className='rvPhoto';im.alt='上传照片';b.replaceWith(im)}
        catch(e){b.disabled=false;b.textContent=old;toast('照片加载失败：'+(e.message||e))}
      });
      const stat=document.getElementById('aCloudStat');
      if(stat)stat.innerHTML='<b>共建动态 · 实时同步</b><b>显示 '+filtered.length+' / 共 '+((res&&res.total)||rows.length)+' 条</b>';
    }catch(e){
      if(state.tab==='act')list.innerHTML='<div class="aempty">共建动态加载失败：'+esc(e.message||e)+' <button class="abtn asmall" id="rvActRetry">重试</button></div>';
      const rb=document.getElementById('rvActRetry');if(rb)rb.onclick=()=>loadActs();
    }finally{actsBusy=false}
  }
  /* v17 成员管理（主审核专用）：工作人员用 WorkBuddy 账号在审查站登录一次即进入「待通过」，
     主审核在这里点「通过并授权」后对方即可进入审查站；也可暂停、移除、改名。 */
  let memBusy=false;
  async function loadMem(){
    const list=document.getElementById('aCloudList');if(!list)return;
    if(memBusy)return;memBusy=true;
    try{
      const res=await adminRpc('xs_rev_list_v1');
      if(state.tab!=='mem')return;
      if(!res||!res.ok){list.innerHTML='<div class="aempty">'+esc((res&&res.msg)||'没有权限管理成员')+'</div>';return}
      const q=(state.q||'').toLowerCase().trim();
      const allRows=res.rows||[];
      const rows=allRows.filter(r=>!q||JSON.stringify(r).toLowerCase().indexOf(q)>=0);
      const roleStyle={owner:'background:#e6e0f8;color:#4a3a8a;border:1px solid #b3a4e0',reviewer:'background:#dff0e0;color:#276b2f;border:1px solid #9ccf9f',pending:'background:#fde8c8;color:#8a5a00;border:1px solid #e0b96a'};
      const roleLab={owner:'主审核',reviewer:'审核员',pending:'待通过'};
      const html=rows.map(r=>{
        const isMe=r.owner_id===res.me;
        const nm=esc(r.display_name||r.name||'未命名');
        const id=esc(String(r.owner_id||''));
        const t=r.created_at?new Date(r.created_at).toLocaleString('zh-CN'):'';
        let btns='';
        if(r.role==='pending'){
          btns='<input class="rvMemName" placeholder="给 TA 起个名字（选填，如：审核员小林）" maxlength="20" style="flex:1;min-width:150px;padding:7px 9px;border:1px solid #cdbb9c;border-radius:8px;background:#fffdf6;font:13px var(--kai)">'+
            '<button class="abtn asmall" data-mem="approve" data-id="'+id+'">通过并授权</button>'+
            '<button class="abtn asmall agray" data-mem="revoke" data-id="'+id+'">拒绝</button>';
        }else if(isMe){
          btns='<span class="anote" style="margin:0">这是你自己</span><button class="abtn asmall agray" data-mem="rename" data-id="'+id+'">改名</button>';
        }else if(r.role==='owner'){
          btns='<button class="abtn asmall agray" data-mem="rename" data-id="'+id+'">改名</button><button class="abtn asmall agray" data-mem="pending" data-id="'+id+'">改回审核员</button><button class="abtn asmall agray" data-mem="revoke" data-id="'+id+'">移除</button>';
        }else{
          btns='<button class="abtn asmall agray" data-mem="rename" data-id="'+id+'">改名</button><button class="abtn asmall agray" data-mem="pending" data-id="'+id+'">暂停权限</button><button class="abtn asmall agray" data-mem="revoke" data-id="'+id+'">移除</button>';
        }
        return '<div class="acard rvMemCard" style="padding:10px 12px;margin:8px 0"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b style="font-family:var(--kai);font-size:14px">'+nm+'</b><span style="padding:1px 8px;border-radius:9px;font:700 11px var(--kai);'+(roleStyle[r.role]||'')+'">'+(roleLab[r.role]||esc(r.role))+'</span>'+(isMe?'<span class="anote" style="margin:0">（我）</span>':'')+'<span class="anote" style="margin:0">加入 '+esc(t)+'</span></div><div class="anote" style="margin:4px 0 0;font-size:11px;word-break:break-all">账号 '+id+'</div><div style="display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin-top:8px">'+btns+'</div></div>';
      }).join('');
      list.innerHTML='<div class="anote" style="margin:0 0 8px;font-size:12px;line-height:1.7">工作人员打开本页（网址后加 <b>#admin</b>）并用她自己的 WorkBuddy 账号登录一次，就会出现在下面「待通过」里，点「通过并授权」即可进入审查站。审核员与主审核权限相同（发布、驳回、定谱、查看共建动态），区别只有主审核能管理成员。</div>'+
        (html||'<div class="aempty">'+(q?'没有匹配「'+esc(state.q)+'」的成员':'暂无成员')+'</div>')+
        '<div class="anote" style="margin:8px 0;font-size:11px">每 10 秒自动刷新 · 共 '+allRows.length+' 人</div>';
      list.querySelectorAll('[data-mem]').forEach(b=>b.onclick=async()=>{
        const act=b.dataset.mem,id=b.dataset.id;let nm2='';
        if(act==='approve'){const inp=b.parentElement?b.parentElement.querySelector('.rvMemName'):null;nm2=inp?inp.value.trim():''}
        else if(act==='rename'){const cur=allRows.find(x=>x.owner_id===id)||{};nm2=(prompt('修改显示名（审查站顶部显示的名字）',cur.display_name||cur.name||'审核员')||'').trim();if(!nm2)return}
        else if(act==='revoke'){if(!confirm('取消该账号的审查站权限？对方将无法再进入审查站，之后重新申请可再次通过。'))return}
        else if(act==='pending'){if(!confirm('暂停该账号的审核权限？对方会退回「待通过」，可随时重新通过。'))return}
        b.disabled=true;const old=b.textContent;b.textContent='处理中…';
        try{
          const r=await adminRpc('xs_rev_set_v1',{p_owner_id:id,p_action:act,p_name:nm2});
          if(!r||!r.ok)throw new Error((r&&r.msg)||'操作未成功');
          toast(r.msg||'已完成');await loadMem();
        }catch(e){b.disabled=false;b.textContent=old;toast('操作失败：'+(e.message||e))}
      });
      const stat=document.getElementById('aCloudStat');
      if(stat){const p=allRows.filter(r=>r.role==='pending').length;stat.innerHTML='<b>成员管理 · 待通过 '+p+' 人</b><b>共 '+allRows.length+' 人</b>'}
    }catch(e){
      if(state.tab==='mem')list.innerHTML='<div class="aempty">成员列表加载失败：'+esc(e.message||e)+' <button class="abtn asmall" id="rvMemRetry">重试</button></div>';
      const rb=document.getElementById('rvMemRetry');if(rb)rb.onclick=()=>loadMem();
    }finally{memBusy=false}
  }
  async function loadPage(reset,isRetry){
    const list=document.getElementById('aCloudList');if(!list)return;
    if(state.tab==='lin'){render();return}
    if(state.tab==='act'){loadActs();return}
    if(state.tab==='mem'){loadMem();return}
    /* v12.34 允许新请求抢占旧请求：以前 state.loading 会直接丢掉切栏后的请求，
       申卡首屏未完成时点「勘误」会导致该栏永远停在加载中。改为请求序号，最新一次生效。 */
    const seq=++state.reqSeq,tabAtStart=state.tab;
    state.loading=true;
    const hadRows=state.rows.length>0;
    if(reset){state.offset=0;state.selected.clear()}
    if(!hadRows){list.innerHTML='<div class="aempty">'+(isRetry?'网络较慢，正在重试…':'加载中…')+'</div>'}
    try{
      const tabArg=tabAtStart==='hold'?'all':tabAtStart;
      const stArg=tabAtStart==='hold'?'hold':aFilter.st;
      /* 勘误 80 条/批：服务端已剥离图片，单次返回仅几十 KB；更小的批次让手机端渲染更稳。 */
      const size=tabAtStart==='corr'?80:(tabAtStart==='photo'?60:state.pageSize);
      /* v12.28 分页升级 v5：所有行（含照片）统一剥离图片本体，直传照片单独 up 分栏并服务端去重 */
      const res=await adminRpc('xs_review_page_v5',{p_tab:tabArg,p_st:stArg,p_q:state.q,p_from:state.dateFrom||null,p_to:state.dateTo||null,p_offset:reset?0:state.rows.length,p_limit:size,p_order:state.order||'desc'});
      if(seq!==state.reqSeq||state.tab!==tabAtStart)return; /* 已被更新的请求/分栏取代 */
      const rows=(res&&res.rows)||[];state.total=(res&&res.total)||0;
      state.rows=reset?rows:state.rows.concat(rows);
      render();
    }catch(e){
      if(seq!==state.reqSeq||state.tab!==tabAtStart)return;
      const raw=String((e&&e.message)||e),msg=esc(raw);
      /* 网络抖动自动重试一次；权限/登录类错误不重试，直接说明。 */
      if(!isRetry&&!/forbidden|jwt|权限|登录|unauthor/i.test(raw)){
        state.loading=false;setTimeout(()=>loadPage(reset,true),500);return;
      }
      /* 失败不再清空旧列表：有旧数据时只提示+重试；无旧数据时显示重试卡片。 */
      if(hadRows){list.insertAdjacentHTML('beforeend','<div class="aempty" style="padding:9px;color:#a33">刷新失败，已保留上次内容：'+msg+' <button class="abtn asmall" id="rvRetry">重试</button></div>')}
      else{list.innerHTML='<div class="aempty">加载失败：'+msg+' <button class="abtn asmall" id="rvRetry">重试</button></div>'}
      const rb=document.getElementById('rvRetry');if(rb)rb.onclick=()=>loadPage(reset);
      toast('加载失败：'+(raw||'网络异常'));
    }
    finally{if(seq===state.reqSeq)state.loading=false}
  }
  function appendCard(box,r){
    try{const el=document.createElement('div');el.innerHTML=cardHtml(r);const card=el.firstElementChild;if(!card)throw new Error('卡片结构为空');box.appendChild(card);bindCard(r,card)}
    catch(e){
      /* 单条脏数据不再拖垮整页：坏卡单独降级，其他勘误照常显示。 */
      const c=document.createElement('div');c.className='aempty';c.style.cssText='padding:10px;color:#a33';
      c.textContent='#'+r.id+' 这条记录渲染失败：'+((e&&e.message)||e)+'（其他记录不受影响）';
      const b=document.createElement('button');b.className='abtn asmall agray';b.textContent='重试';b.style.marginLeft='8px';
      b.onclick=()=>{c.remove();appendCard(box,r)};c.appendChild(b);box.appendChild(c);
    }
  }
  function updateStat(){
    const stat=document.getElementById('aCloudStat');if(!stat)return;
    const tn=document.getElementById('rvTopN');if(tn)tn.textContent=(state.tab==='lin'?'师承':(state.total||0)+' 条');
    const pend=state.rows.filter(r=>r.status==='pending').length;
    const nm={add:'申卡',corr:'勘误',photo:'照片',hold:'待定',lin:'师承',act:'共建'}[state.tab]||'';
    stat.innerHTML='<b>'+nm+' · 本页待审 '+pend+'</b><b>总计 '+state.total+'</b><b>本次待发布 '+state.selected.size+'</b>';
  }
  function relName(v){const f=rels.find(x=>x[0]===v);return f?f[1]:(v||'师承')}
  const ST_LABEL={pending:'待核定',confirmed:'已定稿',rejected:'已驳回'};
  function linBadge(st){const k=ST_LABEL[st]?st:'pending';return '<span class="rvLinBadge '+k+'">'+(ST_LABEL[k]||'待核定')+'</span>'}
  function linTime(v){if(!v)return '';try{return new Date(v).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})}catch(e){return ''}}
  const REL_LEGEND='<div class="rvRelLegend"><b>关系说明：</b>师承=正式拜师 · 代拉=代拉师弟(平辈) · 跳门/清门=改换门庭 · 父亲=父子相传 · 海青=无门无师 · 不可考=资料不足存疑。佐证类型与照片随申请一并提交，请核对后再核定。</div>';
  /* v12.31 解析结构化佐证：EVJSON:{"t":类型,"d":出处,"img":dataURI}｜其余说明。
     兼容老格式「【佐证】xxx」——按纯文字展示。 */
  function parseEvidence(note){
    const s=String(note||'');
    let type='',text='',img='',rest='';
    const i=s.indexOf('EVJSON:');
    if(i>=0){
      try{
        const j=s.indexOf('｜',i);
        const raw=j>=0?s.slice(i+7,j):s.slice(i+7);
        const o=JSON.parse(raw);type=o.t||'';text=o.d||'';img=o.img||'';rest=j>=0?s.slice(j+1):'';
      }catch(e){text=s}
    }else{
      text=s.replace(/^【佐证】/,'');
    }
    return {type,text,img,rest};
  }
  function evHtml(note){
    const e=parseEvidence(note);
    if(!e.type&&!e.text&&!e.img&&!e.rest)return '';
    let h='<div class="rvEv"><div class="rvEvHead">';
    if(e.type)h+='<span class="rvEvType">佐证 · '+esc(e.type)+'</span>';
    if(e.img)h+='<span class="rvEvPic">📷 含佐证照片</span>';
    h+='</div>';
    const body=e.text||e.rest;
    if(body)h+='<div class="rvEvTxt">'+esc(body)+'</div>';
    if(e.img)h+='<img class="rvEvImg" src="'+esc(e.img)+'" alt="佐证照片" data-evzoom="1">';
    h+='</div>';
    return h;
  }
  function render(){
    const list=document.getElementById('aCloudList');if(!list)return;
    if(state.tab==='lin'){list.innerHTML='';renderLin(list);updateStat();return}
    if(state.tab==='act')return;
    if(state.tab==='mem')return;
    list.innerHTML='';
    if(!state.rows.length){list.innerHTML='<div class="aempty">'+(state.loading?'加载中…':(state.q?'没有匹配「'+esc(state.q)+'」的记录。可只输入姓名里的一个字，或换「勘误 / 师承 / 照片」分栏再搜':'当前筛选下没有申请'))+'</div>';updateStat();return}
    if(state.tab==='corr')renderGrouped(list);else state.rows.forEach(r=>appendCard(list,r));
    if(state.rows.length<state.total){
      const more=document.createElement('button');more.className='abtn agray';more.style.cssText='display:block;width:100%;margin:14px 0';
      more.textContent='加载更多（已显示 '+state.rows.length+' / 共 '+state.total+'）';
      more.onclick=()=>loadPage(false);list.appendChild(more);
    }
    updateStat();updatePublishCount();
  }
  /* 勘误按姓名聚合：同一个人几十条互相矛盾的勘误，先折叠成一组，避免刷屏与误改 */
  function renderGrouped(list){
    const groups=new Map();
    state.rows.forEach(r=>{const p=r.payload||{};const k=r.target||p.t||p.n||('#'+r.id);
      if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)});
    const arr=[...groups.entries()].sort((a,b)=>b[1].length-a[1].length);
    arr.forEach(([k,rows])=>{
      const p0=rows[0].payload||{};
      const name=String(p0.n||p0.t||k).replace(/^[^:]+:/,'');
      const open=!!state.linOpen['g:'+k]||rows.length===1;
      const wrap=document.createElement('section');wrap.className='rvGroup';
      wrap.innerHTML='<div class="rvGroupHead"><b>'+esc(name)+'</b><span class="rvGroupN">'+rows.length+' 条勘误</span><span class="rvGroupTag">'+(open?'收起 ▲':'展开 ▼')+'</span></div><div class="rvGroupBody"></div>';
      list.appendChild(wrap);
      const body=wrap.querySelector('.rvGroupBody');
      if(open)rows.forEach(r=>appendCard(body,r));else body.style.display='none';
      wrap.querySelector('.rvGroupHead').onclick=()=>{state.linOpen['g:'+k]=!open;render()};
    });
  }
  /* v12.35 师父选择器：datalist 在 iOS/微信里不弹，改成自建可搜索候选（仍允许手填）。 */
  const PP={menu:null,input:null,items:[],idx:-1,openedAt:0};
  /* v12.39 打开后 320ms 内忽略 scroll/resize 自动关闭：
     手机上点输入框会立刻触发键盘弹起（resize）或页面微滚动（scroll），
     原实现会把刚弹出的候选直接关掉，表现为"点了没反应 / 一闪就没"。 */
  const ppQuiet=()=>Date.now()-(PP.openedAt||0)<320;
  function ppEnsure(){
    if(PP.menu)return PP.menu;
    const m=document.createElement('div');m.className='ppMenu';m.style.display='none';document.body.appendChild(m);PP.menu=m;
    document.addEventListener('pointerdown',e=>{if(PP.menu&&PP.menu.style.display!=='none'&&!m.contains(e.target)&&e.target!==PP.input)ppClose()},true);
    /* 在候选列表内部滚动不该关闭浮层（capture 阶段拿到的 target 就是滚动元素） */
    window.addEventListener('scroll',e=>{if(m.contains(e.target))return;if(!ppQuiet())ppClose()},true);
    window.addEventListener('resize',()=>{if(!ppQuiet())ppClose()});
    return m;
  }
  function ppClose(){if(PP.menu)PP.menu.style.display='none';PP.input=null;PP.items=[];PP.idx=-1;PP.openedAt=0}
  function ppShow(input){
    const m=ppEnsure();PP.input=input;PP.openedAt=Date.now();
    const q=String(input.value||'').trim();
    const seen=new Set(),arr=[];
    (window.ALL||[]).forEach(c=>{
      if(c.type!=='actor'||!c.name||c.rare==='X'||seen.has(c.name))return;
      if(q&&c.name.indexOf(q)<0)return;seen.add(c.name);arr.push(c);
    });
    arr.sort((a,b)=>((b.name.startsWith(q)?1:0)-(a.name.startsWith(q)?1:0))||a.name.localeCompare(b.name,'zh'));
    PP.items=arr.slice(0,60);PP.idx=-1;
    const r=input.getBoundingClientRect();
    m.style.width=Math.max(180,r.width)+'px';m.style.left=Math.max(6,Math.min(r.left,innerWidth-r.width-8))+'px';
    m.style.top=(r.bottom+4)+'px';m.style.display='block';
    m.innerHTML=(PP.items.length?PP.items.map((c,i)=>'<button type="button" class="ppItem" data-ppi="'+i+'">'+esc(c.name)+'<small>'+esc((c.rare||'')+' · 演员')+'</small></button>').join(''):'<div class="ppEmpty">卡池没有匹配的人，可直接填文字保存</div>')+
      '<div class="ppHint">从卡池选择，或直接手填姓名</div>';
    const h=m.offsetHeight;
    if(r.bottom+h>innerHeight-8)m.style.top=Math.max(6,r.top-h-4)+'px';
    m.querySelectorAll('[data-ppi]').forEach(b=>{
      b.onpointerdown=e=>e.preventDefault();
      b.onclick=()=>{const c=PP.items[+b.dataset.ppi];if(!c)return;input.value=c.name;input.dispatchEvent(new Event('input',{bubbles:true}));ppClose();input.focus()};
    });
  }
  function ppAttach(input){
    if(!input||input.dataset.pp)return;input.dataset.pp='1';
    input.setAttribute('autocomplete','off');
    /* focus 延一帧再弹，避开键盘弹起引起的 scroll/resize；已聚焦时再点一次也能重新弹出 */
    input.addEventListener('focus',()=>setTimeout(()=>{if(document.activeElement===input)ppShow(input)},60));
    input.addEventListener('click',()=>{if(!PP.menu||PP.menu.style.display==='none'||PP.input!==input)ppShow(input)});
    input.addEventListener('input',()=>ppShow(input));
    input.addEventListener('keydown',e=>{
      if(!PP.menu||PP.menu.style.display==='none')return;
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault();PP.idx=(PP.idx+(e.key==='ArrowDown'?1:-1)+PP.items.length)%PP.items.length;
        PP.menu.querySelectorAll('.ppItem').forEach((b,i)=>b.classList.toggle('on',i===PP.idx));
        const on=PP.menu.querySelector('.ppItem.on');if(on)on.scrollIntoView({block:'nearest'});
      }else if(e.key==='Enter'&&PP.idx>=0){e.preventDefault();const c=PP.items[PP.idx];input.value=c.name;input.dispatchEvent(new Event('input',{bubbles:true}));ppClose()}
      else if(e.key==='Escape')ppClose();
    });
  }
  /* 师承板块：直接改关系、保存即生效并同步总谱（取代原「三人确认」） */
  function linRow(p,note){
    const st=p&&p.status?linBadge(p.status):(p?'':'<span class="rvLinBadge confirmed">新建</span>');
    const meta=p?linTime(p.created_at)+(p.owner?' · '+esc(String(p.owner).slice(0,26)):'')+(p.yes?' · 赞'+p.yes:''):'';
    return '<div class="rvLinEdit" data-lin-id="'+((p&&p.id)||'')+'" style="margin-top:6px">'+
      '<div class="rvLinRowGrid">'+
        '<select data-lin-rel style="padding:7px 4px;border:1px solid #cdbb9c;border-radius:7px;background:#fff;font-family:var(--kai)">'+rels.map(([v,n])=>'<option value="'+v+'" '+(v===(p&&p.rel)?'selected':'')+'>'+n+'</option>').join('')+'</select>'+
        '<input data-lin-name value="'+esc(p?String(p.parent_key||'').replace(/^[^:]+:/,''):'')+'" placeholder="师父姓名" style="min-width:0;padding:7px;border:1px solid #cdbb9c;border-radius:7px;background:#fff">'+
        '<button type="button" data-lin-del style="border:0;background:none;color:#b33;font-size:16px">×</button></div>'+
      (st||meta?'<div class="rvLinRelMeta" style="margin:3px 0 0 2px">'+st+(meta?' · '+meta:'')+'</div>':'')+
      (note?evHtml(note):'')+
      '</div>';
  }
  function renderLin(list){
    /* 区块一：待审师承（优先处理，就地通过/驳回） */
    const pend=document.createElement('div');pend.className='rvLinSec';
    pend.innerHTML='<div class="rvLinSecT"><b>待审核定</b><span class="rvLinSecN" id="linPendN">读取中…</span><span class="rvLinSecHint">观众/作者提交的师承申请 · 核对佐证后逐条通过或驳回</span></div>'+
      '<div id="linPending" style="margin-top:10px"></div>'+REL_LEGEND;
    list.appendChild(pend);
    /* 区块二：查询并直接编辑某人师承 */
    const edit=document.createElement('div');edit.className='rvLinSec';
    edit.innerHTML='<div class="rvLinSecT"><b>查询并编辑师承</b><span class="rvLinSecHint">改完点「保存」，立即写入总谱 · 覆盖此人全部上级关系</span></div>'+
      '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">'+
        '<input id="linName" placeholder="输入姓名，例如 高晓攀" value="'+esc(state.linKey.replace(/^[^:]+:/,''))+'" style="flex:1;min-width:150px;padding:8px 10px;border:1px solid #cdbb9c;border-radius:8px;background:#fffdf6;font:14px var(--kai)">'+
        '<button class="abtn asmall" id="linLoad">查询</button></div>'+
      '<div id="linBody" style="margin-top:10px"></div>';
    list.appendChild(edit);
    document.getElementById('linLoad').onclick=()=>{const v=document.getElementById('linName').value.trim();if(!v)return toast('请输入姓名');
      state.linKey=v.indexOf(':')>=0?v:'actor:'+v;loadLin()};
    document.getElementById('linName').onkeydown=e=>{if(e.key==='Enter')document.getElementById('linLoad').click()};
    /* v12.37 修复：这个总搜索框原先只挂原生 datalist，而 datalist 在手机浏览器/微信里不弹候选，
       表现为"搜不到卡池里的人"（如侯一尘）。改为接入自建可搜索候选（同 ppAttach），仍可手填。 */
    ppAttach(document.getElementById('linName'));
    if(state.linKey)loadLin();
    else document.getElementById('linBody').innerHTML='<div class="anote" style="font-size:12px;color:#7a6440;line-height:1.9">输入姓名（支持自动补全）点「查询」，即可查看并增删改此人的师承关系。<br>上级关系为「覆盖式保存」——保存后此人上级以编辑区为准，请核对后再保存。</div>';
    loadLinPending();
  }
  /* 玩家/作者提交的待审师承：集中列出，点一下直接核定 */
  async function decideLin(id,decide){
    if(!confirm(decide==='confirm'?'确定「通过」这条师承？通过后立即写入总谱。':'确定「驳回」这条师承？记录会保留，但不会写进总谱。'))return;
    try{const res=await adminRpc('xs_lin_decide_v2',{p_id:id,p_decide:decide});
      if(!res||!res.ok)throw new Error('操作未生效');
      toast(decide==='confirm'?'已通过，师承已写入总谱':'已驳回，记录已保留');
      await loadLinPending();
      if(state.linKey)await loadLin();
      if(typeof window.linRefresh==='function')window.linRefresh();
      try{const fr=document.getElementById('treeFrame');if(fr&&fr.contentWindow&&typeof fr.contentWindow.linRefresh==='function')fr.contentWindow.linRefresh()}catch(e){}
      if(window.XS_LIN_SYNC)XS_LIN_SYNC.notify('review-lineage-decide');
    }catch(e){toast('操作失败：'+(e.message||e))}
  }
  async function ignoreLin(id){
    if(!confirm('清除这条待审师承？\n\n只移出待审列表，记录会保留，不会写进总谱。'))return;
    try{const res=await adminRpc('xs_lin_ignore_v2',{p_id:id});
      if(!res||!res.ok)throw new Error((res&&res.msg)||'操作未生效');
      toast('已移出待审列表（记录保留）');await loadLinPending();
    }catch(e){toast('清除失败：'+(e.message||e))}
  }
  async function loadLinPending(){
    const box=document.getElementById('linPending');if(!box)return;
    const cnt=document.getElementById('linPendN');
    box.innerHTML='<div class="anote">正在读取待审师承…</div>';
    try{
      /* v12.107 排序可选：xs_lin_pending_v5 按组内最新提交时间升/降序，组内关系同步同向 */
      const raw=await adminRpc('xs_lin_pending_v5',{p_order:state.order||'desc'})||[];
      /* v12.46 师承栏搜索：姓名、师父/父、关系、佐证文字、提交人都参与匹配 */
      const q=(state.q||'').toLowerCase().trim();
      const arr=q?raw.filter(g=>{
        const hay=[String(g.child||'').replace(/^[^:]+:/,'')]
          .concat((g.rels||[]).map(r=>String(r.parent_key||'').replace(/^[^:]+:/,'')+' '+relName(r.rel)+' '+(r.note||'')+' '+(r.owner||'')))
          .join(' ').toLowerCase();
        return hay.includes(q);
      }):raw;
      if(cnt)cnt.textContent=q?(arr.length+' 人匹配 / 共 '+raw.length+' 人待审'):(raw.length+' 人待审');
      if(!arr.length){box.innerHTML='<div class="anote" style="padding:8px 0">'+(q?'没有匹配「'+esc(state.q)+'」的待审师承，换个关键词或清空搜索。':'当前没有待审的师承提交。观众新提交的申请会出现在这里。')+'</div>';return}
      box.innerHTML=arr.map(g=>{
        const nm=String(g.child||'').replace(/^[^:]+:/,'');
        const relLines=(g.rels||[]).map(r=>{
          const pn=String(r.parent_key||'').replace(/^[^:]+:/,'');
          const ev=parseEvidence(r.note);
          const evTag=ev.type?'<span class="rvEvType">'+esc(ev.type)+'</span>':'';
          const picTag=ev.img?'<span class="rvEvPic">含佐证照片</span>':'';
          const evTxt=(ev.text||ev.rest)?'<div class="rvEvTxt" style="font-size:11px">'+esc((ev.text||ev.rest).slice(0,180))+'</div>':'';
          const evImg=ev.img?'<img class="rvEvImg" style="max-height:200px" src="'+esc(ev.img)+'" alt="佐证照片" data-evzoom="1">':'';
          const meta=linTime(r.created_at)+(r.owner?' · 提交人 '+esc(String(r.owner).slice(0,24)):'');
          return '<div class="rvLinRel" data-rel-id="'+r.id+'">'+
            '<div class="rvLinRelTop"><span class="nm">'+esc(nm)+'</span><span class="rel">'+esc(relName(r.rel))+'</span>'+
            '<span class="rel" style="background:#f0e6d2">师父/父：'+esc(pn)+'</span>'+evTag+picTag+'</div>'+
            (meta?'<div class="rvLinRelMeta">'+meta+'</div>':'')+evTxt+evImg+
            '<div class="rvLinDecide"><button class="abtn asmall" data-decide="confirm" data-id="'+r.id+'">通过</button>'+
            '<button class="abtn asmall ared" data-decide="reject" data-id="'+r.id+'">驳回</button>'+
            '<button class="abtn asmall agray" data-ignore="'+r.id+'">清除</button>'+
            '<button class="abtn asmall agray" data-jump="'+esc(g.child)+'">细审编辑</button></div></div>';
        }).join('');
        return '<div style="margin:9px 0;border:1px solid #e2d4b8;border-radius:12px;padding:10px 12px;background:#fffdf8">'+
          '<b style="font:800 14px var(--kai);color:#3d3020">'+esc(nm)+'</b> <span class="rvGroupN" style="margin-left:6px">'+(g.n||0)+' 条待审</span>'+relLines+'</div>';
      }).join('');
      box.querySelectorAll('[data-decide]').forEach(b=>b.onclick=()=>decideLin(+b.dataset.id,b.dataset.decide));
      box.querySelectorAll('[data-ignore]').forEach(b=>b.onclick=()=>ignoreLin(+b.dataset.ignore));
      box.querySelectorAll('[data-jump]').forEach(b=>b.onclick=async()=>{
        const key=b.dataset.jump,rel=b.closest('.rvLinRel');
        if(!key||!rel)return;
        const old=rel.nextElementSibling;
        if(old&&old.classList.contains('rvLinInlineEdit')){old.remove();b.textContent='细审编辑';return}
        const holder=document.createElement('div');holder.className='rvLinInlineEdit';
        holder.innerHTML='<div class="anote">正在载入「'+esc(String(key).replace(/^[^:]+:/,''))+'」的师承…</div>';
        rel.insertAdjacentElement('afterend',holder);b.textContent='收起编辑';
        holder.scrollIntoView({behavior:'smooth',block:'nearest'});
        try{const info=await adminRpc('xs_lin_info_v3',{p_key:key})||{};renderLinEditor(holder,key,info)}
        catch(e){holder.innerHTML='<div class="anote" style="color:#b33">编辑内容加载失败：'+esc(e.message||e)+' <button type="button" class="abtn asmall agray">重试</button></div>';
          holder.querySelector('button').onclick=()=>b.click()}
      });
      box.querySelectorAll('[data-evzoom]').forEach(im=>im.onclick=()=>window.open(im.src,'_blank'));
    }catch(e){box.innerHTML='<div class="anote" style="color:#b33">待审师承读取失败：'+esc(e.message||e)+'</div>';if(cnt)cnt.textContent='读取失败'}
  }
  function renderLinEditor(body,key,info){
    const parents=info.parents||[],children=info.children||[];
    const nm=String(key).replace(/^[^:]+:/,'');
    body.innerHTML='<div class="rvLinInlineHead"><b>细审 · '+esc(nm)+'</b><span>保存只覆盖「'+esc(nm)+'」的上级关系</span></div>'+
      '<div class="rvLinT">上级（师父 / 父亲）<span>可增删改；保存后以此处为准覆盖该人全部上级</span></div>'+
      '<div class="rvLinParents">'+parents.map(p=>linRow(p,p.note)).join('')+'</div>'+
      '<button type="button" class="abtn asmall agray rvLinAddBtn" style="margin-top:7px">添加一条上级关系</button>'+
      '<div class="rvLinT" style="margin-top:16px">下级（徒弟 / 子女）<span>只读；保存上级后可继续查询此人</span></div>'+
      '<div class="rvLinKids">'+(children.length?children.map(c=>'<span class="rvLinKid">'+esc(String(c.child_key).replace(/^[^:]+:/,''))+' · '+esc(relName(c.rel))+' '+linBadge(c.status)+'</span>').join(''):'<span class="anote">暂无</span>')+'</div>'+
      '<div class="rvLinSaveRow"><button class="abtn rvLinSaveBtn">保存并同步总谱</button><span class="anote">上级 '+parents.length+' 条 · 下级 '+children.length+' 条</span></div>';
    const parentsBox=body.querySelector('.rvLinParents');
    const bindDel=()=>{
      parentsBox.querySelectorAll('[data-lin-del]').forEach(b=>b.onclick=()=>b.closest('.rvLinEdit').remove());
      parentsBox.querySelectorAll('[data-lin-name]').forEach(ppAttach);
    };
    bindDel();
    body.querySelector('.rvLinAddBtn').onclick=()=>{parentsBox.insertAdjacentHTML('beforeend',linRow(null));bindDel()};
    body.querySelector('.rvLinSaveBtn').onclick=()=>saveLin(key,body);
    body.querySelectorAll('[data-evzoom]').forEach(im=>im.onclick=()=>window.open(im.src,'_blank'));
  }
  async function loadLin(){
    const body=document.getElementById('linBody');if(!body)return;
    body.innerHTML='<div class="anote">查询中…</div>';
    try{const info=await adminRpc('xs_lin_info_v3',{p_key:state.linKey})||{};renderLinEditor(body,state.linKey,info)}
    catch(e){body.innerHTML='<div class="anote" style="color:#b33">查询失败：'+esc(e.message||e)+'</div>'}
  }
  async function saveLin(key,body){
    key=key||state.linKey;body=body||document.getElementById('linBody');if(!body)return;
    const rows=[...body.querySelectorAll('.rvLinParents .rvLinEdit')];
    const out=[];
    for(const row of rows){
      const nm=row.querySelector('[data-lin-name]').value.trim();if(!nm)continue;
      const card=(window.ALL||[]).find(x=>x.type==='actor'&&x.name===nm);
      const id=row.getAttribute('data-lin-id')||'';
      out.push({id:id,rel:row.querySelector('[data-lin-rel]').value,parent_key:card?card.key:('actor:'+nm),parent_name:nm,note:card?'':'卡池暂无此人，已按姓名建立'});
    }
    if(!confirm('将把「'+String(key).replace(/^[^:]+:/,'')+'」的上级关系保存为 '+out.length+' 条，并立即同步总谱。\n被移除的关系不会物理删除，会保留为「已驳回」记录，可追溯。是否继续？'))return;
    const b=body.querySelector('.rvLinSaveBtn');b.disabled=true;b.textContent='保存中…';
    try{
      /* v12.48 统一 upsert：改关系类型/换师父都在原记录上改，新增才插行；移除项软删除并写审计 */
      const res=await adminRpc('xs_lin_editor_save_v1',{p_child:key,p_rels:out,p_note:'审查站人工核定',p_mode:'replace'});
      if(!res||!res.ok)throw new Error('保存未生效');
      toast('已保存 '+((res&&res.n)||out.length)+' 条关系，总谱已同步'+(res&&res.rejected?'，另归档 '+res.rejected+' 条旧关系':''));
      const info=await adminRpc('xs_lin_info_v3',{p_key:key})||{};renderLinEditor(body,key,info);
      await loadLinPending();
      if(typeof window.linRefresh==='function')window.linRefresh();
      try{const fr=document.getElementById('treeFrame');if(fr&&fr.contentWindow&&typeof fr.contentWindow.linRefresh==='function')fr.contentWindow.linRefresh()}catch(e){}
      if(window.XS_LIN_SYNC)XS_LIN_SYNC.notify('review-lineage-save');
    }catch(e){b.disabled=false;b.textContent='保存并同步总谱';toast('保存失败：'+(e.message||e))}
  }
  /* v12.105 发布前校验：改了卡类型后必填项变了（演员要名字、搭档要甲乙、作品要作品名）。
     旧流程缺字段也能发布，云端 applyOverrides 直接静默跳过 —— 审核员以为发出去了，全站没有。
     现在在这里拦住并说清缺什么。 */
  function draftProblem(r,d){
    if(!r||r.kind!=='add'||!d)return '';
    const ty=(d.row&&d.row.ty)||'actor',row=d.row||{};
    if(ty==='duo'||ty==='master'){
      if(!String(row.a||'').trim()||!String(row.b||'').trim())return ty==='duo'?'搭档卡甲、乙都要填':'师徒卡师父、徒弟都要填';
      return '';
    }
    if(!String(row.n||'').trim())return ty==='work'?'请填作品名':ty==='spring'?'请填节目名':ty==='history'?'请填事件名':ty==='region'?'请填地区名':'请填姓名';
    return '';
  }
  async function publishSelected(){
    if(state.busy)return;
    /* v12.29 申卡 + 勘误统一发布；照片/师承走独立通道不进这里 */
    let ids=[...state.selected].filter(id=>{const r=state.rows.find(x=>x.id===id);const d=state.drafts[id];const ty=(r&&r.payload&&r.payload.ty)||'';return r&&ty!=='photo'&&ty!=='lin'&&r.status==='pending'&&d&&d.action});
    if(!ids.length)return toast('请先勾选待审且已选通过/驳回的申卡或勘误');
    const prob=ids.map(id=>{const r=state.rows.find(x=>x.id===id),d=state.drafts[id];return {id,r,d,p:draftProblem(r,d)}}).filter(x=>x.p);
    if(prob.length)return toast('有 '+prob.length+' 条缺必填项（#'+prob.map(x=>x.id).join('、#')+'）：'+prob[0].p+'，补完再发布');
    if(!confirm('即将发布 '+ids.length+' 条申请（已生效项自动跳过）。是否继续？'))return;
    state.busy=true;const b=document.getElementById('reviewPublish');b.disabled=true;b.textContent='发布中…';
    try{
      /* 不再整表回拉（那是几十 MB、也是手机端卡死的根源）；版本变动的条目由云端单独跳过并回报 */
      ids=ids.filter(id=>{const r=state.rows.find(x=>x.id===id);return r&&r.status==='pending'});
      if(!ids.length)throw new Error('这些申请已被其他审核员处理，请刷新页面');
      for(const id of ids){
        const r=state.rows.find(x=>x.id===id);const d=state.drafts[id];
        if(!r||!d||!d.action)continue;
        d.base_version=r.review_version||0;   /* 用最新版本覆盖旧快照 */
        await saveDraft(r,true);
      }
      const res=await adminRpc('xs_review_publish_v2',{p_ids:ids,p_expected:ids.length});
      let msg='已发布 '+(res&&res.published||0)+' 条';
      if(res&&res.skipped)msg+='；跳过 '+res.skipped+' 条已处理';
      if(res&&res.stale)msg+='；'+res.stale+' 条因源已变更未发（#'+(res.stale_ids||[]).join(',#')+'）';
      if(res&&res.bad)msg+='；'+res.bad+' 条类型/卡号无法识别（#'+(res.bad_ids||[]).join(',#')+'）';
      if(res&&res.bad){const cf=document.getElementById('reviewConflict');if(cf){cf.textContent='有 '+res.bad+' 条没能写进卡池：卡号不在正常格式（#'+(res.bad_ids||[]).join(',#')+'）。水穴群口卡与神卡不支持在这里改，其余请在「实时改动」里核对卡号。';cf.style.cssText='color:#fff;background:#b8281e;padding:9px 11px;border-radius:9px;margin-top:8px;font:700 12px var(--kai)'}}
      toast(msg+'；云端备份已完成');
      state.selected.clear();await window.reviewLoad();await aOvLoad();
    }catch(e){const cf=document.getElementById('reviewConflict');if(cf){cf.textContent='发布失败：'+(e.message||e);cf.style.cssText='color:#fff;background:#b8281e;padding:9px 11px;border-radius:9px;margin-top:8px;font:700 12px var(--kai)';cf.scrollIntoView({block:'center'})}toast('发布失败：'+(e.message||e))}finally{state.busy=false;b.disabled=false;updatePublishCount()}
  }
  window.startReviewWorkbench=async function(){
    try{
      await callback();const s=await session();if(!s){gate();return}
      const ok=await me().catch(async e=>{
        try{await cloud.database.rpc('xs_review_request_v2')}catch(_){}
        gate('该账号已记录审核权限申请，请联系主审核授权后再进入。授权后刷新本页，或重新点「使用 WorkBuddy 登录」即可。');return null
      });if(ok)enter();
    }catch(e){gate(e.message||'登录失败')}
  };
  window.reviewAuthReady=function(){if(!authReady)authReady=(async()=>{await loadDrafts()})().catch(e=>toast('草稿加载失败：'+e.message));return authReady};
  window.reviewRender=render;
  window.reviewLoad=async function(){authReady=null;await window.reviewAuthReady();await loadPage(true)};
})();
