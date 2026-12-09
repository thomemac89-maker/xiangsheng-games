
/* ============ 基础 ============ */
const $=id=>document.getElementById(id);
/* v9.38 构建开关：测试服（含对战/卡面特效）=true；正式服构建脚本替换为 false（去对战去特效） */
const XS_BETA_BUILD=true;
/* ============ 云服务：勘误 / 申卡云端直投（publicConfig 注入）============ */
let cloud=null,CLOUD_INIT_ERR='',CLOUD_HAS_SDK=false;
function initCloud(){
  CLOUD_HAS_SDK=!!window.WorkBuddyCloud;
  try{
    if(CLOUD_HAS_SDK){
      cloud=WorkBuddyCloud.createWorkBuddyCloud({
        /* v12.16 根因修复：endpoint 必须 = 当前域名。云服务强制 Origin 精确匹配，
           硬编码正式站域名会导致：从其他域名/sharecode/小程序 webview 打开的用户
           所有云端请求(存档/上传/卡池)被拒——表现为"卡数停在1248、云端不能用、照片传不了"。
           线上 workbuddy 域名用自身 origin（自动适配任何入口）；本地/测试环境仍走正式站域名。 */
        endpoint:/workbuddy\.host$/.test(location.hostname)?location.origin:'https://xiangsheng-cards.app.workbuddy.host',
        oauthRelayBaseUrl:'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
        publishableKey:'wbpk_SyoIU1bJJNd8mDXQSrW1tE_4cu0UdmZCVkDHsv3hG7JpCcvzR6Xuyfz'
      });
      if(!cloud)CLOUD_INIT_ERR='createWorkBuddyCloud 返回空';
    }else{
      CLOUD_INIT_ERR='SDK未加载(window.WorkBuddyCloud不存在)';
    }
  }catch(e){CLOUD_INIT_ERR='初始化抛错:'+String(e&&e.message||e).slice(0,160)}
}
initCloud();
/* v12.53 云端 SDK 自愈：诊断实证部分老用户跑到的是缺 SDK 的陈旧页面。
   内联 SDK 正常时不做任何额外请求；只有 window.WorkBuddyCloud 缺失时，
   才从官方 CDN 补载一次，成功后立即重建 cloud 并补跑卡池/照片队列。
   这比反复 initCloud() 有效——SDK 根本不存在时，重试初始化一万次也没用。 */
(function ensureCloudSDK(){
  if(cloud||window.WorkBuddyCloud)return;
  let done=false;
  const fail=()=>{
    if(done)return;done=true;
    CLOUD_INIT_ERR='SDK补载失败（内联缺失且CDN不可达）';
    try{cloudFailBanner('云端组件加载失败，请检查网络后重试')}catch(e){}
  };
  const load=(url,retry)=>{
    const s=document.createElement('script');
    s.src=url;s.async=true;
    s.onload=()=>{
      if(!window.WorkBuddyCloud){if(retry)load(url+'?retry='+Date.now(),false);else fail();return}
      done=true;initCloud();
      if(cloud){try{loadOverrides()}catch(e){}}
      else fail();
    };
    s.onerror=()=>{s.remove();if(retry)load(url+'?retry='+Date.now(),false);else fail()};
    document.head.appendChild(s);
  };
  setTimeout(()=>load('https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-cloud-sdk@dev/lib/index.global.js',true),600);
})();
/* ===== v12.17 云端诊断 + 失败自愈 =====
   现象：个别老用户所有云端请求静默失败（卡池停1248/申卡失败/照片直传失败），
   前端各处 catch(e){} 吞掉错误导致用户和作者都看不到原因。
   ① ?diag=1 打开诊断浮层：实测 hostname/endpoint/session/三个RPC，直接看真实错误码。
   ② 云端核心接口失败时弹醒目提示条+重试，不再静默回退旧卡池。
   ③ 自动 forceRefresh session 一次（token 过期静默刷新失败是"老用户突然全挂"的高发原因）。 */
/* HTML 文本转义（原代码多处使用 esc 但从未定义，失败提示触发时抛 ReferenceError；此处补上） */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
let XS_DIAG=null;
async function cloudDiag(){
  const L=[];const add=(k,v)=>L.push(k+': '+v);
  try{
    add('时间',new Date().toLocaleString());
    add('hostname',location.hostname);
    add('origin',location.origin);
    add('URL',location.href.slice(0,200));
    add('UA',(navigator.userAgent||'').slice(0,120));
    add('cloud对象',!!cloud);
    add('SDK已加载',typeof CLOUD_HAS_SDK!=='undefined'?CLOUD_HAS_SDK:'?');
    if(typeof CLOUD_INIT_ERR!=='undefined'&&CLOUD_INIT_ERR)add('初始化错误',CLOUD_INIT_ERR);
    if(cloud){
      add('endpoint',cloud.config&&cloud.config.endpoint||'?');
      try{const s=cloud.auth&&cloud.auth.sessions&&cloud.auth.sessions.peek&&cloud.auth.sessions.peek();
        add('session',s?('exp='+new Date(s.expiresAt).toLocaleString()+' refresh='+(!!s.refreshToken)+' anon='+(s.user&&s.user.isAnonymous)):'无(未登录)')}catch(e){add('session读取','ERR '+String(e).slice(0,80))}
      const _to=(p,ms)=>Promise.race([p,new Promise((_,rj)=>setTimeout(()=>rj(new Error('超时('+(ms/1000)+'s)')),ms))]);
      const test=async(name,fn)=>{try{const t=Date.now();const r=await _to(fn(),8000);add(name,(r.error?'ERR '+(r.error.message||JSON.stringify(r.error)).slice(0,120):'OK '+((r.data&&r.data.length)||0)+'行')+' '+((Date.now()-t))+'ms')}catch(e){add(name,'THROW '+String(e&&e.message||e).slice(0,140))}};
      await test('xs_ov_core()',()=>cloud.database.rpc('xs_ov_core'));
      await test('xs_ov_media()',()=>cloud.database.rpc('xs_ov_media'));
      await test('xs_photos_pub()',()=>cloud.database.rpc('xs_photos_pub'));
      await test('xs_feedback读取',()=>cloud.database.from('xs_feedback').select('id').limit(1));
    }
    add('卡池ALL',typeof ALL!=='undefined'?ALL.length:'?');
    add('覆盖OVR',typeof OVR!=='undefined'&&OVR?OVR.length:'0');
  }catch(e){add('诊断异常',String(e&&e.message||e).slice(0,200))}
  return L.join('\n');
}
function showCloudDiag(text){
  let box=$('__diagBox');
  if(!box){box=document.createElement('div');box.id='__diagBox';
    box.style.cssText='position:fixed;left:8px;right:8px;top:8px;z-index:99999;max-height:80vh;overflow:auto;background:#111;color:#0f0;font:12px/1.6 monospace;padding:14px;border-radius:10px;white-space:pre-wrap;box-shadow:0 8px 40px #000a';
    document.body.appendChild(box)}
  box.textContent='=== 云端诊断（复制全部发作者）===\n'+text;
}
/* 云端连接失败提示条：核心接口失败时显示，避免静默回退老卡池 */
function cloudFailBanner(msg){
  if($('__cloudFail'))return;
  const d=document.createElement('div');d.id='__cloudFail';
  d.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:8888;background:#7a2020;color:#fff;font:13px/1.5 var(--song);padding:12px 16px;text-align:center;box-shadow:0 -4px 20px #0006';
  d.innerHTML='<div style="margin-bottom:8px">⚠ 云端连接失败 · 卡池/申卡/照片暂不可用</div>'+
    '<div style="font-size:11px;opacity:.85;margin-bottom:10px">'+(msg?esc(String(msg)).slice(0,120):'网络或登录态异常')+'</div>'+
    '<button id="__cloudRetry" style="background:#f6e6bd;color:#5a2a12;border:0;border-radius:8px;padding:8px 22px;font:14px var(--song);font-weight:700">点此重试连接</button> '+
    '<button id="__cloudDiagBtn" style="background:transparent;color:#fff;border:1px solid #fff8;border-radius:8px;padding:8px 12px;font:12px var(--song)">查看诊断</button>';
  document.body.appendChild(d);
  $('__cloudRetry').onclick=async()=>{
    $('__cloudRetry').textContent='重试中…';
    try{if(cloud&&cloud.auth&&cloud.auth.sessions&&cloud.auth.sessions.forceRefresh)
      await Promise.race([cloud.auth.sessions.forceRefresh(),new Promise((_,rj)=>setTimeout(()=>rj(new Error('刷新超时')),6000))])}catch(e){}
    sessionStorage.removeItem('__ovHeal');
    OVR_ON=false;d.remove();
    try{
      const {data,error}=await cloud.database.rpc('xs_ov_all_v2');
      if(!error&&Array.isArray(data)&&data.length){OVR=data;applyOverrides(true);toast('✓ 已重新连接云端 · 卡池已更新');return}
      throw error||new Error('仍无法连接');
    }catch(e){cloudFailBanner('重试失败：'+(e&&e.message||e));$('__cloudRetry').textContent='点此重试连接'}
  };
  $('__cloudDiagBtn').onclick=async()=>showCloudDiag(await cloudDiag());
}
/* v12.21 破微信陈旧缓存自愈：
   根因——微信 WebView 长期缓存 index.html（响应头无 no-store、meta 常被忽略），
   个别老用户一直跑陈年旧版（cloud 未初始化/卡池停 1251），既拿不到修复也看不到诊断。
   做法——正式站 domain 下延迟检测：若 cloud 未建立 或 卡池异常偏小，说明极可能在跑旧缓存，
   自动用 _fv 版本参数 replace 一次（sessionStorage 防循环），强制微信拉最新版页面。
   正常环境（cloud 正常、卡池正常）绝不触发，不影响绝大多数用户。 */
const XS_VER='20261209a';
setTimeout(()=>{
  try{
    if(!/workbuddy\.host$/.test(location.hostname))return;      // 仅正式站
    if(location.hash==='#admin')return;                          // 审查站不自动跳
    if(typeof XS_BETA_BUILD!=='undefined'&&XS_BETA_BUILD)return; // 体验服不跳
    const q=new URLSearchParams(location.search);
    if(q.get('_fv')===XS_VER)return;                             // 已是最新版本，避免循环
    if(sessionStorage.getItem('__fvReloaded')==='1')return;      // 本次会话已跳过一次
    const allOK=(typeof cloud!=='undefined'&&!!cloud)&&(typeof ALL!=='undefined'&&ALL.length>=1400);
    if(allOK)return;                                             // 正常，不动
    // 异常：大概率陈旧缓存，带版本参数强制重载一次
    sessionStorage.setItem('__fvReloaded','1');
    q.set('_fv',XS_VER);
    const u=new URL(location.href);u.search=q.toString();
    location.replace(u.href);
  }catch(e){}
},3500);
async function cloudInsert(kind,target,payload){
  if(!cloud)throw new Error('云端未连接');
  const {error}=await cloud.database.from('xs_feedback').insert({kind,target,payload});
  if(error)throw error;
}
/* v9.35 照片全站直发：anon 有 xs_feedback INSERT 权限且 RLS 不校验 status，
   直接写 status='pass' 的 photo 反馈 → 全站玩家（RLS 放行 pass）读到此图并合并上图；
   审查站「用户上传」板块列出这些记录，下架 = xs_review 改成 rej，玩家端随即读不到、自动消失。
   payload.direct=true 标记这是直发照片（区别于普通勘误附的照片）。 */
const USERUP_TAG='USERUPLOAD::';
async function directPhotoUpload(key,name,img,msg){
  if(!cloud||!img)return '云端未连接';
  try{
    const payload={v:1,t:key,n:name,ty:'photo',msg:msg||'',img,direct:true,ct:'',dev:(typeof LIN_DEV!=='undefined'?LIN_DEV:'')};
    const {error}=await cloud.database.from('xs_feedback').insert({kind:'corr',target:key,status:'pass',payload});
    if(error){console.error('directPhotoUpload',error);return (error.message||'云端拒收')+' · 请稍后再试'}
    return '';
  }catch(e){console.error('directPhotoUpload',e);return (String(e&&e.message||e).slice(0,80))+' · 请稍后再试'}
}
/* v12.53 照片待传队列：云端未连接时把照片完整存本机，联网成功后自动补传。
   每项 {t,key,name,img,msg}；localStorage 配额有限，最多留 30 条、单条图片压缩后通常 <300KB。 */
const PHOTO_QKEY='xs_photo_pending_v1';
function queuePhoto(key,name,img,msg){
  try{
    let q=[];try{q=JSON.parse(localStorage.getItem(PHOTO_QKEY)||'[]');if(!Array.isArray(q))q=[]}catch(e){q=[]}
    q.push({t:Date.now(),key,name,img,msg:msg||''});
    if(q.length>30)q=q.slice(q.length-30);
    localStorage.setItem(PHOTO_QKEY,JSON.stringify(q));
    return true;
  }catch(e){console.error('queuePhoto',e);return false}
}
function pendingPhotoCount(){try{const q=JSON.parse(localStorage.getItem(PHOTO_QKEY)||'[]');return Array.isArray(q)?q.length:0}catch(e){return 0}}
/* 联网恢复后补传：成功后逐条移出队列，全部成功则刷新图集。返回补传成功条数。 */
async function flushPendingPhotos(){
  if(!cloud)return 0;
  let q=[];try{q=JSON.parse(localStorage.getItem(PHOTO_QKEY)||'[]');if(!Array.isArray(q))q=[]}catch(e){return 0}
  if(!q.length)return 0;
  let done=0;const rest=[];
  for(const it of q){
    try{
      const err=await directPhotoUpload(it.key,it.name,it.img,it.msg);
      if(!err)done++;else rest.push(it);
    }catch(e){rest.push(it)}
  }
  try{localStorage.setItem(PHOTO_QKEY,JSON.stringify(rest))}catch(e){}
  if(done>0){try{OVR_ON=false;await loadOverrides()}catch(e){}}
  return done;
}
/* 全站读取玩家直发照片：pass + 带图 + ty=photo，按卡key 聚合成图集 */
let OVR_DIRECT={};
async function loadDirectPhotos(){
  if(!cloud)return;
  try{
    /* v12.16 专用轻量 RPC：原来 select('*') 拉全表 ~118MB（含所有勘误正文+冗余字段），
       弱设备必挂 → 玩家直发照片全丢。新函数只返 pass+photo 的 {t,img} 两列。 */
    let rows=null;
    try{
      const {data,error}=await cloud.database.rpc('xs_photos_pub');
      if(!error&&data)rows=data.map(r=>({t:r.t,img:r.img}));
    }catch(e){}
    if(!rows){
      /* 回退：旧环境拉全表 */
      const {data,error}=await cloud.database.from('xs_feedback').select('*');
      if(error)return;
      rows=(data||[]).filter(r=>r.status==='pass'&&r.payload&&r.payload.img&&(r.payload.direct===true||r.payload.ty==='photo')&&r.payload.t)
        .map(r=>({t:r.payload.t,img:r.payload.img}));
    }
    /* v12.42 云端优先、离线基线补缺：云端返回空 / 失败 / 被 PostgREST 1000 行截断时，
       不再整份替换掉 BAKED_DIRECT（实测回退路径只拿到 255/436 个 key，会丢一大批照片）。 */
    const next={};
    (rows||[]).forEach(r=>{
      if(!r.img||!r.t)return;
      if(isBlackedImg(r.img))return;/* v12.3 已被作者全站拉黑的照片，直发通道也不放行 */
      (next[r.t]=next[r.t]||[]).push(r.img);
    });
    if(typeof BAKED_DIRECT!=='undefined'&&BAKED_DIRECT){
      for(const k in BAKED_DIRECT)if(!next[k])next[k]=BAKED_DIRECT[k].slice();
    }
    for(const k in next)next[k]=[...new Set(next[k])];/* 同图去重 */
    OVR_DIRECT=next;
  }catch(e){}
  finally{
    /* v12.44 直发照片按提交时的卡 key 存，改名卡要先搬过来再重绘 */
    try{migrateRenamedKeys()}catch(e){}
    /* v12.43 根治「用户上传的照片预览看不到、点进去才有」：
       直发照片是最后一路异步数据，此前加载完没有任何界面刷新，图鉴格子一直停在
       渲染那一刻的 coverImg（无图）；点详情时重新取 coverImg、数据已到 → 有图。
       放在 finally：照片接口失败时也要刷一次，保证预览与离线基线一致。 */
    try{if(typeof codexAll==='function')CODEX_ALL=codexAll()}catch(e){}
    try{if($('codexSheet')&&$('codexSheet').classList.contains('on')&&typeof buildGrid==='function')buildGrid()}catch(e){}
    try{if($('detailSheet')&&$('detailSheet').classList.contains('on')&&typeof DETAIL_CTX!=='undefined'&&DETAIL_CTX.length&&typeof renderDetail==='function')renderDetail()}catch(e){}
  }
}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
/* v12.3 全站照片黑名单：审查站删掉的照片按 hash 拉黑，图集/直发/封面统一过滤 */
const IMG_BLACK=new Set();
const isBlackedImg=src=>!!(src&&typeof IMG_BLACK!=='undefined'&&IMG_BLACK.has(String(hash(src))));
const IMG_VISIBLE=src=>!!src&&!isBlackedImg(src);
const ALL=[],BY_TYPE={};
/* v12.38 修复：ALL 是顶层 const，不会挂到 window 上；而 review.js / apply-fields.js 全靠 window.ALL 找卡池，
   结果审查站师承「师父搜索选择器」和申卡人名列都拿到空数组（表现为选择器连不上卡池、搜不到侯一尘等）。
   这里把数组引用挂到 window（后续 push 同一引用，异步追加的 override 卡也同步可见）。 */
window.ALL=ALL;window.BY_TYPE=BY_TYPE;
const TYPE_RARE={duo:'SR',work:'R',spring:'SR',master:'SR',history:'SSR',region:'R'};
/* 个别卡评级覆盖（审核勘误）：RARE_OVR[类型][名字]=稀有度 */
const RARE_OVR={duo:{'任鹏飞·冯博文':'R','何云伟·李菁':'SR','佟有为·马树春':'R','侯宝林·郭启儒':'UR','侯耀文·石富宽':'SR','刘宝瑞·郭全宝':'SSR','刘文亨·王世臣':'R','刘文步·郑福山':'SR','刘春山·许健':'R','卢鑫·房鹤迪':'R','卢鑫·玉浩':'R','吴斌·李鹏':'R','奇志·大兵':'SR','姜昆·戴志诚':'SSR','姜昆·李文华':'SSR','孙天·孙雪宁':'R','孙弢·薄浩文':'R','孟鹤堂·周九良':'SR','岳云鹏·孙越':'SR','师胜杰·赵保乐':'SR','常宝华·常贵田':'SR','常宝堃·赵佩茹':'SSR','常宝霆·白全福':'SR','康健翊·胡博':'R','张九南·高九成':'R','张九龄·王九龙':'R','张尧·管新成':'R','张庆森·杨少华':'SR','张弢·冷强':'R','张斌·张峰岩':'R','张杰尧·绪德贵':'SR','张镨迩·梁明宇':'R','张鹤伦·郎鹤炎':'R','曹云金·刘云天':'SR','朱明鑫·刘岳':'R','朱明鑫·王琨':'R','李伟健·武宾':'R','李伯祥·杜国芝':'SR','李寅飞·叶蓬':'R','李金斗·陈涌泉':'SR','杨少华·杨议':'SR','牛群·冯巩':'SR','王朝正·孟庆龙':'R','王谦祥·李增瑞':'R','笑林·李国盛':'R','苏文茂·朱相臣':'SR','苗阜·王声':'SR','董建春·李丁':'R','裘英俊·于丹':'R','许健·谷宗翰':'R','贾玲·白凯南':'SR','赵伟洲·杨少华':'SSR','赵立同·赵臣':'R','赵魁然·杜健':'R','郝梦春·赵明轩':'R','郭德纲·于谦':'UR','郭阳·郭亮':'R','郭麒麟·阎鹤祥':'SR','金霏·陈曦':'SR','钱城·隋意':'R','陈印泉·侯振鹏':'R','马三立·赵佩茹':'UR','马季·唐杰忠':'SSR','马季·赵炎':'SSR','马志明·黄族民':'SSR','马驰·康云飞':'R','高峰·栾云平':'SR','高晓攀·尤宪超':'R','高英培·范振钰':'SR'},work:{'不正之风':'SR','东游记':'SSR','买猴':'SSR','五官争功':'SSR','五环之歌':'SR','五行诗':'R','做人要厚道':'R','八大吉祥':'R','八扇屏':'SSR','减肥包瘦的':'R','十八愁绕口令':'SSR','卖估衣':'R','卖吊票':'SSR','卖布头':'SR','卖面茶':'SSR','双簧':'SR','口吐莲花':'R','叫卖图':'R','吃论':'SSR','同仁堂':'R','地理图':'SR','夜行记':'R','大保镖':'SR','夸住宅':'R','如此照相':'SSR','妙言趣语':'SR','学外语':'R','学电台':'R','学聋哑':'R','宇宙牌香烟':'SSR','官场斗':'SSR','对春联':'R','小偷公司':'SR','巧立名目':'SR','年三十的歌':'SR','我忍不了':'SR','我爱说相声':'R','我要上春晚':'SSR','我要幸福':'SSR','我这一辈子':'SSR','打灯谜':'R','托妻献子':'SR','扰民了您':'SR','批三国':'SR','找堂会':'R','报菜名':'SSR','拴娃娃':'SR','捉放曹':'SR','揭瓦':'SSR','教训':'SR','数来宝':'R','文武双全':'SSR','文章会':'SR','新闻晚知道':'R','明天会更好':'SR','最差先生':'SR','杂学唱':'R','标新立异':'R','树没叶':'R','梦中婚':'R','武坠子':'R','歪唱太平歌词':'SSR','歪批三国':'SR','汾河湾':'SSR','点子公司':'SR','特大新闻':'SSR','玲珑塔':'R','珍珠翡翠白玉汤':'SSR','生活趣谈':'SR','电梯奇遇':'SSR','白事会':'SR','白蛇传':'R','着急':'SSR','秦琼观阵':'R','笑傲江湖':'R','笑谈西游':'R','红事会':'R','绕口令':'SSR','老大难':'R','老老年':'R','肝胆相照':'SR','虎口脱险':'SSR','西征梦':'SSR','解学士':'SSR','训徒':'R','论捧逗':'SR','论梦':'SSR','连升三级':'SSR','逗你玩':'SSR','造厨':'R','郝市长':'SR','醋点灯':'SSR','钓鱼':'SR','韩信算卦':'R','黄半仙':'SSR','黄鹤楼':'SR'},spring:{'减肥包瘦的':'R','我的变变变':'R','单车问答':'R','爱的代驾':'R','还钱':'R','大话捧逗':'SR','公交协奏曲':'R','谈情说爱':'R','同桌的你':'R','美丽畅想曲':'R','学唱歌':'R','欢乐方言':'R','如此家长':'R','年三十的歌':'SR','妙言趣语':'SR','我忍不了':'SR','败家子':'R','我有点晕':'R','笑谈人生':'R','让一让生活真美好':'R','台上台下':'R','得寸进尺':'R','瞧这俩爹':'R','两个人的世界':'R','最差先生':'SR','点子公司':'SR','办晚会':'SR','着急':'SSR','无所适从':'SR','生日祝辞':'SR','电梯奇遇':'SSR','巧立名目':'SR','五官争功':'SSR','虎年谈虎':'SR','亚运之最':'SR','免费电话':'SR','姥说':'R','宇宙牌香烟':'SSR','导演的心事':'R','扰民了您':'SSR','拍卖':'SSR','旧曲新歌':'SR','明天会更好':'SR','特大新闻':'SSR','独家录制':'R','生活趣谈':'SR','看电视':'SSR','虎口脱险':'SSR','跟着媳妇当保姆':'SR','送您一支歌':'SSR','马路情歌':'SR'},master:{'于谦·郭麒麟':'SSR','何德利·赵立同':'R','佟守本·魏吉兆':'R','侯宝林·于世猷':'SSR','侯宝林·侯耀文':'SSR','侯宝林·师胜杰':'SSR','侯宝林·郝爱民':'SSR','侯宝林·马季':'UR','侯耀文·奇志':'SR','侯耀文·贾伦':'SR','侯耀文·郭德纲':'UR','侯耀文·陈寒柏':'SR','冯巩·李鸣宇':'SR','冯巩·潘斌龙':'SR','冯巩·白凯南':'SR','冯巩·贾玲':'SR','刘俊杰·张尧':'R','刘俊杰·张峰岩':'R','刘俊杰·张斌':'R','刘俊杰·许健':'R','刘宝瑞·唐杰忠':'SSR','刘宝瑞·寇庚儒':'SSR','刘宝瑞·殷文硕':'SSR','周德山·马三立':'SSR','回婉华·马贵荣':'R','奇志·大兵':'R','姜宝林·杜健':'SR','姜宝林·裘英俊':'SR','姜昆·刘惠':'SSR','姜昆·唐爱国':'SSR','姜昆·齐立强':'SSR','常宝华·侯耀华':'SR','常宝华·常贵田':'SR','常宝华·牛群':'SR','常宝堃·苏文茂':'UR','常连安·常宝丰':'SSR','常连安·常宝华':'SSR','常连安·常宝堃':'SSR','常连安·常宝庆':'SSR','张寿臣·刘宝瑞':'UR','张寿臣·常宝堃':'SSR','张寿臣·田立禾':'SSR','张斌·张峰岩':'R','张杰尧·杨松林':'SR','张杰尧·王世臣':'SR','张杰尧·班德贵':'SR','朱绍文·沈春和':'SSR','朱绍文·阿彦涛':'SSR','朱阔泉·侯宝林':'UR','李伯祥·王平':'SR','李增瑞·董建春':'R','李菁·李涵':'SR','李金斗·付强':'SR','李金斗·张浩楠':'SR','杨少华·杨威':'SR','沈春和·冯昆志':'SR','沈春和·裕二福':'SR','焦德海·张寿臣':'UR','王佩元·张杰':'R','王谦祥·叶蓬':'R','王谦祥·李寅飞':'R','苏文茂·刘俊杰':'SR','苏文茂·宋德全':'SR','苏文茂·赵伟洲':'SR','范振钰·高峰':'SR','裘英俊·孙弢':'R','裘英俊·薄浩文':'R','许健·何欣':'R','许健·杨泽宁':'R','谭伯儒·陈涌泉':'SR','赵佩茹·侯耀文':'SR','赵佩茹·常贵田':'SR','赵佩茹·李伯祥':'SR','赵佩茹·高英培':'SR','赵振铎·李金斗':'SR','赵立同·柳秋行':'R','赵立同·王雨珩':'R','郑小山·纪鸣亮':'R','郭德纲·何云伟':'SSR','郭德纲·周九良':'SSR','郭德纲·孔云龙':'SSR','郭德纲·孟鹤堂':'SSR','郭德纲·岳云鹏':'SSR','郭德纲·张九龄':'SSR','郭德纲·张云雷':'SSR','郭德纲·张鹤伦':'SSR','郭德纲·曹云金':'SSR','郭德纲·曹鹤阳':'SSR','郭德纲·朱云峰':'SSR','郭德纲·栾云平':'SSR','郭德纲·王九龙':'SSR','郭德纲·陶阳':'SSR','郭荣启·常宝霆':'SR','马三立·于佑福':'SSR','马三立·尹笑声':'SSR','马三立·班德贵':'SSR','马三立·马志明':'UR','马三立·马敬伯':'SSR','马季·冯巩':'SSR','马季·姜昆':'SSR','马季·尹卓林':'SSR','马季·李增瑞':'SSR','马季·王谦祥':'SSR','马季·笑林':'SSR','马季·赵炎':'SSR','马德禄·郭荣启':'SR','马德禄·马三立':'SSR'},history:{'《宇宙牌香烟》爆红':'SSR','《相声五十年之现状》':'SR','中国广播说唱团成立':'SSR','云鹤九霄收徒体系':'SR','北京相声大会更名德云社':'SSR','启明茶社创办':'SSR','嘻哈包袱铺创立':'SR','大逗相声创立':'R','天津相声节持续举办':'R','天津茶馆相声坚守':'SR','岳云鹏走红':'SSR','张三禄开创相声':'UR','德云社前身创立':'SSR','春晚相声黄金年代开启':'SSR','曹云金何云伟退出德云社':'SR','朱绍文天桥献艺':'UR','相声八德扬名':'SSR','相声回归小剧场':'R','相声改进小组成立':'SSR','相声新势力崛起':'SR','相声申遗与保护':'SR','郭德纲走红':'SSR','青曲社创立':'SR','马三立《买猴》风波':'SSR','马季开创新相声':'UR'},region:{'上海':'SR','东北':'SR','中国台湾':'SR','北京':'SSR','南京':'R','天津':'SSR','山东':'R','湖南':'SR','陕西':'SR'}};
Object.entries({actor:ACTORS,duo:PAIRS,work:WORKS,spring:SPRING,master:MASTERS,history:EVENTS,region:REGIONS}).forEach(([type,arr])=>{
  arr.forEach((d,i)=>{
    const name=type==='actor'?d[0]:(type==='spring'?d[1]:(type==='history'?d[1]:(type==='duo'||type==='master'?(d[0]+'·'+d[1]):(d[0]||''))));
    const rare=type==='actor'?d[2]:((RARE_OVR[type]&&RARE_OVR[type][name])||TYPE_RARE[type]);
    let c={type,data:d,key:(type==='actor'||type==='duo'||type==='master'?type+':'+name:type+'-'+i),name,rare};
    /* v11.7b 脏卡兜底：个别审核 overrides 塞进来的畸形搭档卡会让 name 变成 undefined，
       导致申卡 dup 检查 c.name.split 崩溃（申卡+勘误全失效）。这里统一补合法 name。 */
    if(typeof c.name!=='string'||!c.name)c.name=(Array.isArray(c.data)?[c.data[0],c.data[1]].filter(Boolean).join('·'):'')||(c.key||'').replace(/^[^:]+:/,'')||'未命名';
    ALL.push(c);(BY_TYPE[type]=BY_TYPE[type]||[]).push(c);
  });
});
/* v12.2 SX 群口卡：type='sx'，图片用 SX_IMGS[曲目]；10 常规 + sx3 隐藏最难抽 */
const SX_IMGS=(typeof SX_PHOTOS!=='undefined')?SX_PHOTOS:{};
SX_PACKS.forEach((sp,i)=>{
  const c={type:'sx',data:sp,key:'sx:'+sp.id,name:sp.name,rare:'SX',sxIdx:i,hidden:!!sp.hidden,hardest:!!sp.hardest};
  ALL.push(c);(BY_TYPE.sx=BY_TYPE.sx||[]).push(c);
});
const TOTAL=ALL.length;
const AUTHOR_IDX=ACTORS.findIndex(a=>a[0]==='机智的鸡翅');
const AUTHOR_CARD=AUTHOR_IDX>=0?{type:'actor',data:ACTORS[AUTHOR_IDX],key:'actor:'+ACTORS[AUTHOR_IDX][0],name:ACTORS[AUTHOR_IDX][0],rare:'ZR'}:null;
/* v9.4 旧版名单快照：仅用于一次性迁移老存档的下标 key（work/spring/history/region 从未插入，仍用下标 key） */
const LEGACY_NAMES={"actor":["张三禄","朱绍文","阿彦涛","沈春和","徐有禄","桂祯","李德钖","张德泉","周德山","马德禄","焦德海","刘德智","李德祥","郭瑞林","于俊波","冯昆志","高德光","张杰尧","裕德隆","王兆麟","陈子贞","恩绪","张寿臣","常连安","郭启儒","马三立","赵佩茹","朱阔泉","刘宝瑞","侯宝林","郭全宝","白全福","孙玉奎","罗荣寿","杨海荃","李少霆","王长友","谭伯儒","刘化民","高德明","戴少甫","张永熙","朱相臣","王世臣","班德贵","赵霭如","王凤山","回婉华","于佑福","马季","侯耀文","苏文茂","常宝堃","常宝华","常宝霆","常宝霖","常宝庆","常宝丰","常贵田","李伯祥","杜国芝","高英培","刘文亨","唐杰忠","姜昆","李文华","戴志诚","李金斗","陈涌泉","冯巩","牛群","笑林","李国盛","王谦祥","李增瑞","赵炎","魏文华","魏文亮","杨少华","杨议","马志明","马六甲","侯耀华","侯耀中","石富宽","范振钰","于宝林","田立禾","赵伟洲","刘俊杰","佟守本","尹笑声","刘文步","陈鸣志","邓继增","卢福来","于克志","赵津生","姜宝林","赵世忠","郝爱民","于世猷","师胜杰","殷文硕","寇庚儒","刘洪沂","李嘉存","王学义","马敬伯","金文声","杨志刚","刘伟","刘惠","句号","奇志","大兵","邹德江","宋德全","王平","孟凡贵","李建华","崔琦","李扬","王文林","王玥波","应宁","徐德亮","陈寒柏","贾伦","单联丽","刘际","唐爱国","齐立强","郭德纲","于谦","岳云鹏","孙越","高峰","栾云平","朱云峰","曹云金","何云伟","李菁","张鹤伦","郎鹤炎","孟鹤堂","周九良","尚九熙","何九华","张九龄","王九龙","秦霄贤","孙九香","刘九思","王九诚","李鹤东","谢金","谢天顺","李鹤彪","陶阳","宁云祥","张九南","高九成","关九海","李九春","梁九章","郑好","史爱东","张德武","侯震","赵云侠","孔云龙","冯照洋","杨九郎","张云雷","郭麒麟","于九莲","苗阜","王声","卢鑫","玉浩","高晓攀","尤宪超","金霏","陈曦","李寅飞","叶蓬","董建春","李丁","陈印泉","侯振鹏","贾旭明","张康","方清平","沈南","王自健","贾玲","白凯南","潘斌龙","杨松","李鸣宇","宋宁","付强","张浩楠","李伟健","武宾","冯翊纲","宋少卿","黄士伟","裘英俊","于丹","许健","马军","盛伟","刘春山","杨长在","陈树桐","周玥","李永昇富","任鹏飞","冯博文","杨泽宁","柏朔","张弢","冷强","蔡宝恒","张琦","池灏","刘祎昂","谷宗翰","孙跃","王加林","何欣","刘春","赵旭","陈峰宁","于佳佳","张新东","刘俊","孙建弘","周培岩","李涵","王梓","刘钊","张硕","吴兆南","魏龙豪","刘尔金","郎祖筠","朱德刚","樊光耀","姬天语","杨达","黄逸豪","欧汉声","张悦楷","林兆明","黄俊英","何宝文","丁广泉","大山","金炳昶","杨振华","赵卫国","陆鸣","弓瑞","李伟建","侯冠群","王志涛","马小平","张庆森","叶利中","王金宝","金岩","孙艺洲","张徐","陈四文","何沄伟","刘云天","曹鹤阳","闫鹤祥","陶云圣","高筱贝","高筱宝","靳鹤岚","梅九亮","郭霄汉","刘增锴","任军","何志锋","姚新光","刘越逖","吴佩凌","伊冯","黄馨萱","蕭艾","裕二福","冯振声","张洪顺","常福荃","冯大全","祝敏","小立本","杨金声","范仲波","孟繁山","王风友","王可军","冯景顺","常佩业","贾承博","穆凯","王敏","王振华","于琪","孙伟","纪元","崔福祥","李兴国","邵申申","肖卫星","周壮","李俊杰","陈连仲","盖明涛","姜涵瀚","于植","周建","宋贵轩","岳巍","赫锦香","付贵安","赵智鹏","荣钦博","范玉玺","张鑫宇","大鹏","宋祥宁","胡曌斌","笑韩","彭玉华","佘岳东","刘有凯","黑杰","王博鹏","李哲","张欣","李松涛","项辉","郝杰","郑宁","李晨亮","刘明远","李成杯","王钰","曲玉亮","马彦彪","王朝政","郭威","王佳林","韩翔","曹伟男","郭金杰","李佳俊","赵魁然","杜健","圣朗","卢山","马兴威","常云瞰","王乐天","尹钰嘉","许继光","大伟","王忠实","张千","郝赫","傅兰英","赵幼樵","王海江","周印金","马子恒","汤艳杰","张乃勤","邓世杰","金幼实","陈幼新","高幼峰","李幼刚","冯幼封","常贵生","常贵德","常亮","常远","杨凯","常悦","常思","侯军","侯筱华","杨进明","杨威","杨化然","钟子良","梁厚民","李立山","王磊","靳佩良","李林","杨多杰","武启深","陈延龙","郭强","彭岩","王梓鑫","李杭","孙宏超","宋伟杰","钱琦","李善鹏","郑思杰","迟永志","李溪昶","郭鹤鸣","康健翊","马驰","康云飞","朱明鑫","王琨","王震","杜建","张斌","胡博","高玉凯","王善勇","刘国君","管新成","郝梦春","赵明轩","孙弢","薄皓文","朱冠男","郑福山","佟有为","马树春","吴斌","李鹏","张峰岩","刘岳","王朝正","孟庆龙","李浩然","王淳熙","杨明曌","魏莹","夏璟华","吕纳超","张再驰","贺强","马乐","房鹤迪","辛杰","窦晨光","常鹏旭","董蛟","申方园","郭阳","郭亮","王凯","李羽虤","刘连喜","郭鸿斌","程连升","李春熠","张伯鑫","冯启南","刘孝春","刘磊","佟楠","马勇","崔津箔","杨晓彤","周庆典",String.fromCharCode(21518,22825,20063,19981,33021,21162,21147),"柳秋行","不会起名","伦巴王","宇智波冷兔","我是邓超","煎饼果子","羽修","皮克斯","身骑白马","小紫人","语霖铃","传奇也如风","贪吃蛇","moon","机智的鸡翅","贫有本","富有根","范有缘","春长隆","沈竹善","高闻奎","魏昆治","王有道","李长春","高闻元","卢德俊","高德亮","李瑞丰","吉坪三","韩子康","广阔泉","陈雨亭","李寿增","尹寿山","焦寿海","李寿芳","汤金澄","绪德贵","孙少臣","孙少林","常宝臣","王树田","杨松林","杨宝璋","袁佩楼","王宝童","关春山","赵春田","于春明","刘奎珍","耿宝林","张立林","赵振铎","黄铁良","张文顺","郑小山","张文霞","孙宝才","王本林","连春仲","王佩元","崔金泉","王玉","阎月明","刘全刚","赵福玉","赵小林","张永久","刘文亮","韩文光","田文明","辛文涛","郑健","刘亚津","孙超","康达夫","李如刚","王彤","随风","侯冠男","甄齐","李然","于磊","付朝奎","张天雷","王政","刘星","王惟","李宾","王梓然","赵荣全","赵世林","邓小林","白桦","韩兰成","刘骥","冯玉丹","程磊","韩雪松","赵彦灵","侯林林","吴南言","王志博","王文水","穆岩","刘春慧","庞军","马腾翔","李小龙","杨纳维","贾振良","章九徕","李云杰","阎鹤祥","杨鹤通","李云天","张霄白","李九重","李九江","尚筱菊","刘筱亭","李筱奎","侯筱楼","于筱怀","王筱阁","苏筱春","徐筱竹","郎昊辰","张九林","陈九福","郑九莲","吴鹤臣","杜鹤来","张鹤舰","姬鹤武","孙鹤宝","于鹤真","陈九品","张鹤雯","刘九儒","倪九涛","张金山","刘鹤春","关鹤柏","朱鹤松","曹九台","陈奉清","董九涵","张鹤君","吴霄泽","于子淇","樊霄堂","张霄帅","徐涛","赵泽","赵臣","王雨珩","赵芸一","李才","罗勇","闫子晨","徐永刚","徐文龙","张解","大春","石头","沈骁","孙承林","张存珠","景宁","范知洋","李翀","吴楠","任俊","刘毛毛","张振铎","李洋","魏鹏","于根艺","徐筱安","黄宪高","杨世超","周敬山","刘喆","刘思宇","王璐","孙佳泽","刘梦可","李明博","张瀚文","李桐","李想","孙瑜","刘威","刘阳","刘振","李帅","郭伟","赵梓旭","马岩","王夏冰","马凯强","韩涛","张弛","刘迪","赵鹏","刘尚","王浩","李尚林","孙天笑","张宇","王洪洋","李建峰","张振","赵阳","周伟","徐明哲","王浩宇","李泽","王一帆","张乐","刘庆","李响","杨瑞","高震","宋伟","陈默","吴鹏","刘鑫","赵强","黄旭","张凯","王松","刘浩","孙鹏","吕飞","王硕","李昊","张泽","刘凡","于洋","周凯","吴迪","郑浩","穆斌","孙贺","杨斌","徐磊","李聪","张旭","刘畅","王佳","李瑞","张帆","赵宁","黄杰","李军","王鹏","陈涛","刘刚","宋阳","罗浩","田旭","贾伟","孟鑫","霍星辰","唐连飞","吴星辰","李圆圆","许子博","朱宗宝","王修宝","刘渤扬","时唯","李梓庭","李蕾","王思宇","刘芃","薛英杰","杨佳东","苏栩","李小强","朱元","李宇强","王斌","王闻千","王奕森","张翀","刘腾飞","葛九四","马博瑞","张博涵","张海洋","陶思有","尚星呈","冯新猛","李嘉","乔九","徐弘恩","霍旭","谢洪利","程柯深","马砚彪","白梦杨","王骏","郭鹏飞","李岩","王曜辉","李晟","刘晓晨","罗峰","李震霆","韩翰","赵健","刘洋","高权","郑东海","王志新","封飞宇","张夔龙","张子熙","马治桧","董梓畅","吴佩麒","满志豪","张育齐","蔡东岩","崔曙光","郭荣启","赵立同","耿闿珅","王凯旋","王翔宇","魏英涛","高崇浩","李一鸣","马悦","孙小山","于泽桉","张子豪","吕品一","何信言","冯喆","郭永佳","荷花女","马贵荣","隋志彬","何德利","黄族民","赵伟洲·蔫坏才子","杨少华·蔫哏宗师","马三立·马大哈","侯宝林·关公战秦琼","刘宝瑞·连升三级","姜昆·虎口遐想","冯巩·想死你们了","于谦·三大爱好","岳云鹏·五环之歌","赵伟洲·枯木逢春","杨少华·杨光时代","马三立·逗你玩","侯宝林·夜行记","刘宝瑞·官场斗","马志明·大保镖","郭德纲·你要高雅","常宝堃·小蘑菇","苏文茂·文章会","马季·宇宙牌香烟","孟鹤堂·盘它"],"duo":["侯宝林·郭启儒","马三立·赵佩茹","刘宝瑞·郭全宝","马季·唐杰忠","马季·赵炎","姜昆·李文华","姜昆·戴志诚","牛群·冯巩","郭德纲·于谦","岳云鹏·孙越","苗阜·王声","高晓攀·尤宪超","卢鑫·玉浩","金霏·陈曦","孟鹤堂·周九良","张九龄·王九龙","李寅飞·叶蓬","董建春·李丁","陈印泉·侯振鹏","奇志·大兵","笑林·李国盛","王谦祥·李增瑞","高英培·范振钰","常宝堃·赵佩茹","苏文茂·朱相臣","李伯祥·杜国芝","杨少华·杨议","李伟健·武宾","贾玲·白凯南","许健·谷宗翰","任鹏飞·冯博文","张弢·冷强","赵魁然·杜健","裘英俊·于丹","佟有为·马树春","吴斌·李鹏","刘文步·郑福山","刘春山·许健","康健翊·胡博","马驰·康云飞","朱明鑫·王琨","常宝霆·白全福","常宝华·常贵田","侯耀文·石富宽","曹云金·刘云天","刘文亨·王世臣","张斌·张峰岩","朱明鑫·刘岳","王朝正·孟庆龙","郭阳·郭亮","卢鑫·房鹤迪","张庆森·杨少华","赵伟洲·杨少华","李金斗·陈涌泉","马志明·黄族民","高峰·栾云平","张鹤伦·郎鹤炎","郭麒麟·阎鹤祥","何云伟·李菁","张九南·高九成","隋志彬·崔曙光","郝梦春·赵明轩","孙弢·薄皓文","赵立同·赵臣"],"master":["回婉华·马贵荣","朱绍文·阿彦涛","朱绍文·沈春和","沈春和·裕二福","沈春和·冯昆志","周德山·马三立","马德禄·马三立","马三立·马志明","马三立·尹笑声","马三立·班德贵","张寿臣·常宝堃","张寿臣·田立禾","张寿臣·刘宝瑞","常连安·常宝堃","常连安·常宝华","侯宝林·马季","侯宝林·侯耀文","侯宝林·师胜杰","侯宝林·郝爱民","侯宝林·于世猷","朱阔泉·侯宝林","赵佩茹·李伯祥","赵佩茹·高英培","赵佩茹·侯耀文","刘宝瑞·唐杰忠","刘宝瑞·殷文硕","刘宝瑞·寇庚儒","马季·姜昆","马季·赵炎","马季·冯巩","马季·笑林","马季·王谦祥","马季·李增瑞","姜昆·刘惠","姜昆·唐爱国","姜昆·齐立强","侯耀文·郭德纲","侯耀文·奇志","侯耀文·陈寒柏","侯耀文·贾伦","郭德纲·岳云鹏","郭德纲·张云雷","郭德纲·朱云峰","郭德纲·栾云平","郭德纲·孔云龙","郭德纲·陶阳","于谦·郭麒麟","冯巩·贾玲","冯巩·白凯南","冯巩·潘斌龙","冯巩·李鸣宇","李金斗·付强","李金斗·张浩楠","苏文茂·赵伟洲","苏文茂·刘俊杰","苏文茂·宋德全","姜宝林·裘英俊","裘英俊·孙弢","裘英俊·薄皓文","刘俊杰·许健","许健·杨泽宁","许健·何欣","常宝华·牛群","常宝华·侯耀华","常宝华·常贵田","赵佩茹·常贵田","马三立·马敬伯","姜宝林·杜健","王谦祥·李寅飞","王谦祥·叶蓬","李增瑞·董建春","李菁·李涵","郭德纲·曹云金","郭德纲·何云伟","赵振铎·李金斗","常连安·常宝庆","常连安·常宝丰","杨少华·杨威","张斌·张峰岩","焦德海·张寿臣","马德禄·郭荣启","郭荣启·常宝霆","常宝堃·苏文茂","范振钰·高峰","奇志·大兵","谭伯儒·陈涌泉","马三立·于佑福","何德利·赵立同","赵立同·王雨珩","赵立同·柳秋行","郭德纲·孟鹤堂","郭德纲·张鹤伦","郭德纲·曹鹤阳","郭德纲·张九龄","郭德纲·周九良","郭德纲·王九龙"]};

/* ============ 存档 ============ */
const SKEY='xs_cards_v4';
function load(){try{return JSON.parse(localStorage.getItem(SKEY))||{}}catch(e){return{}}}
let save=Object.assign({lv:1,exp:0,got:{},man:0,chu:0,sxDry:0,packs:{classic:5},shop:null,draws:0,seen:false,author10:false,ach:{},quick:false},load());
if(typeof save.chu!=='number'||save.chu<0)save.chu=0;
if(!save.ach)save.ach={};
if(!save.packs)save.packs={classic:5};
/* v12.4：群口包只能在水穴用「杵」开，历史存档经赠礼/蔓市残留的旧 sx 包库存一次性剔除 */
Object.keys(save.packs).forEach(k=>{if(/^sx\d+$/.test(k))delete save.packs[k]});
if(save.author10==null)save.author10=false;
if(save.quick==null)save.quick=false;
if(save.noPhoto==null)save.noPhoto=false;/* v9.32 无照片模式：只留老先生黑白影像 */
if(!Array.isArray(save.blacklist))save.blacklist=[];
/* v9.41 解除拉黑的墓碑：_guardMerge 会把磁盘旧存档里的黑名单「并集」补回内存（防多标签吞卡），
   于是解除后一写档就又被塞回来——记下被主动解除的 key，合并时跳过，解除才真生效。 */
if(!save.blkRm||typeof save.blkRm!=='object')save.blkRm={};
/* 私藏项：全用户排除，不进卡池/图鉴/集齐/概率，仅私密码可领。
   key 以字符码拼装，不明文出现；任何模式（常规/秘境）均不可见。 */
const _hiddenKey='actor:'+String.fromCharCode(21518,22825,20063,19981,33021,21162,21147);
const EXCL_KEYS=[_hiddenKey];
/* v12.42 特权全卡兑换码加固：明文码、码的哈希、「哪些码有效」的判定表一律不下发到前端。
   客户端只把用户输入做 SHA-256 后交给云端 xs_admin_redeem_v1 校验并写审计，
   返回授权后才执行补齐——解包产物拿不到码，也拿不到任何可反推的授权数据。
   本地 REDEEM_CODES 只留非特权的纪念卡码（本来就是发给玩家的公开码）。 */
const REDEEM_CODES={KIKI0415:_hiddenKey};
async function sha256Hex(s){
  try{
    if(window.crypto&&window.crypto.subtle&&window.TextEncoder){
      const buf=await window.crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
      return Array.from(new Uint8Array(buf)).map(x=>x.toString(16).padStart(2,'0')).join('');
    }
  }catch(e){}
  return null;
}
if(!save.redeemed)save.redeemed={};
/* 一次性抹除：所有历史存档里的该卡与旧码标记清零（她本人可用新码重新领作纪念） */
if((save.__kiwipe|0)<1){EXCL_KEYS.forEach(k=>{delete save.got[k]});delete save.redeemed.KILUKIYA;save.__kiwipe=1;}
const _kiCode=Object.keys(REDEEM_CODES).find(c=>REDEEM_CODES[c]===EXCL_KEYS[0]);
EXCL_KEYS.forEach(k=>{if(save.got[k]&&!save.redeemed[_kiCode])delete save.got[k]});
/* 图鉴/集齐统一口径：ki 隐藏卡全用户排除，不给它留格子（全卡码只授予所有权，不改展示口径）
   v9.35 彩蛋神卡：SH 默认不占图鉴栏位；一旦融铸解锁（get>0）才动态加入，并在图鉴尾部出现「神·彩蛋」栏位 */
function codexAll(){return ALL.filter(c=>(c.rare!=='SH'||(save.got[c.key]||0)>0)&&!EXCL_KEYS.includes(c.key))}
let _persistTimer=null;
/* v9.26 防吞卡：写档前把磁盘上的旧存档与本标签存档做保守合并。
   多标签同时开时，每个标签都持有一份内存 save，关闭旧标签会用旧快照覆盖新卡；
   这里在写入前把磁盘里"多出来的卡"取并集补回，draws/man 取较大值，避免回档吞卡。 */
function _guardMerge(disk){
  if(!disk||typeof disk!=='object')return;
  try{
    const got=disk.got||{};
    Object.keys(got).forEach(k=>{if((save.got[k]||0)<(got[k]||0))save.got[k]=got[k]});
    if(Array.isArray(disk.blacklist))disk.blacklist.forEach(k=>{
      if(save.blkRm&&save.blkRm[k])return;/* 用户主动解除过的，别再补回来 */
      if((save.blacklist||[]).indexOf(k)<0)save.blacklist.push(k)});
    /* v9.32 修复「买包不扣蔓」：磁盘只有在确实比内存新（别的标签写过）时才合并 man/draws。
       同一标签消费后磁盘还是旧快照、_t 相同，旧逻辑 max(disk.man,save.man) 会把刚扣的蔓原样加回 →
       连续买包等于白嫖。got 并集与黑名单仍无条件合并，防吞卡能力不变。 */
    if((disk._t||0)>(save._t||0)){
      if((disk.draws||0)>(save.draws||0))save.draws=disk.draws;
      if((disk.man||0)>(save.man||0))save.man=disk.man;
    }
  }catch(e){}
}
function persistNow(){
  if(_persistTimer){clearTimeout(_persistTimer);_persistTimer=null}
  try{
    /* 读回磁盘存档做防回档合并（仅在磁盘更新时合并，避免用老数据污染内存） */
    try{const disk=JSON.parse(localStorage.getItem(SKEY)||'null');if(disk&&typeof disk==='object')_guardMerge(disk)}catch(e){}
    save._t=Date.now();
    localStorage.setItem(SKEY,JSON.stringify(save));
  }catch(e){}
  scheduleCloudBackup()
}
/* 云端存档自动备份：开启后存档变更延迟 1.2s 上传，防抖；页面隐藏/关闭时立即补传 */
let _cloudBkTimer=null,_cloudDirty=false,_cloudUploading=false;
function flushCloudBackup(){
  if(!save.cloud||!save.cloud.on||!save.cloud.code)return;
  if(_cloudBkTimer){clearTimeout(_cloudBkTimer);_cloudBkTimer=null}
  if(_cloudUploading||!_cloudDirty)return;
  _cloudUploading=true;_cloudDirty=false;
  try{Promise.resolve(cloud.database.rpc('xs_save_put',{p_code:save.cloud.code,p_data:JSON.parse(JSON.stringify(save))})).catch(()=>{}).finally(()=>{_cloudUploading=false})}catch(e){_cloudUploading=false}
}
function scheduleCloudBackup(){
  if(!save.cloud||!save.cloud.on||!save.cloud.code)return;
  _cloudDirty=true;
  if(_cloudBkTimer)clearTimeout(_cloudBkTimer);
  _cloudBkTimer=setTimeout(()=>{_cloudBkTimer=null;flushCloudBackup()},1200);
}
function renderCloudSave(){
  const st=$('cloudSaveStat');
  st.innerHTML=save.cloud&&save.cloud.on?`云端备份已开启 · 存档码 <b>${save.cloud.code}</b> · 抽卡自动上传`:'云端备份未开启 · 设置存档码后自动备份';
}
$('cloudSaveBtn').onclick=async()=>{
  const code=$('cloudCodeInput').value.trim();
  if(!/^[\u4e00-\u9fa5a-zA-Z0-9_-]{4,12}$/.test(code)){toast('存档码 4~12 位，中文/字母/数字均可');return}
  save.cloud={on:true,code};persistNow();renderCloudSave();
  $('cloudSaveBtn').disabled=true;toast('备份中…');
  try{
    await cloud.database.rpc('xs_save_put',{p_code:code,p_data:JSON.parse(JSON.stringify(save))});
    toast('✓ 云端备份成功 · 以后自动同步');
  }catch(e){toast('备份失败，稍后自动重试：'+((e&&e.message)||'网络异常'))}
  $('cloudSaveBtn').disabled=false;
};
$('cloudRestoreBtn').onclick=async()=>{
  const code=$('cloudRestoreInput').value.trim();
  if(!code){toast('请输入存档码');return}
  const hasLocal=Object.keys(save.got||{}).length>0||save.draws>0;
  if(hasLocal&&!confirm('本机已有存档，找回会覆盖当前全部进度，确定继续？'))return;
  $('cloudRestoreBtn').disabled=true;
  try{
    const {data,error}=await cloud.database.rpc('xs_save_get',{p_code:code});
    if(error)throw error;
    if(!data)throw new Error('存档为空');
    save=data;delete save.cloud;save.cloud={on:true,code};
    persistNow();toast('✓ 存档找回成功！');setTimeout(()=>location.reload(),800);
  }catch(e){
    toast(e&&String(e.message).includes('not found')?'该存档码没有备份记录':'找回失败：'+((e&&e.message)||'网络异常'));
  }
  $('cloudRestoreBtn').disabled=false;
};
$('redeemBtn').onclick=async()=>{
  const code=$('redeemInput').value.trim().toUpperCase();
  if(!code){toast('请输入兑换码');return}
  const local=REDEEM_CODES[code];
  if(!local){
    /* v12.42 特权全卡码：判定完全在云端。前端既没有明文码，也没有哈希和码表，
       只有「用户此刻输入的这一串」被做成摘要发过去；云端决定是否授权并留审计。
       代价：兑换必须联网（离线卡池本身已由 BAKED_OVR 保证完整，不影响玩）。 */
    if(!cloud){toast('管理员兑换需联网，请检查网络后重试');return}
    const btn=$('redeemBtn'),oldTxt=btn.textContent;
    let granted=false;
    btn.disabled=true;btn.textContent='云端校验中…';
    try{
      const h=await sha256Hex(code);
      if(h){
        const r=await Promise.race([
          cloud.database.rpc('xs_admin_redeem_v1',{p_hash:h,p_actor:(save.__uid||null)}),
          new Promise((_,rj)=>setTimeout(()=>rj(new Error('校验超时')),8000))
        ]);
        granted=!!(r&&!r.error&&r.data&&r.data.ok&&r.data.scope==='all');
      }
    }catch(e){}
    btn.disabled=false;btn.textContent=oldTxt;
    if(!granted){toast('兑换码无效，检查一下有没有输错');return}
    /* 云端已授权：按当前卡池全量补齐（每次都补，新增卡/换设备/存档被覆盖都能补回） */
    if(!save.got)save.got={};
    let added=0;
    ALL.forEach(c=>{
      if((save.got[c.key]||0)<1)added++;
      save.got[c.key]=Math.max(save.got[c.key]||0,1);
    });
    /* 标记 ki 专属码已用，避免下次加载被隐藏卡守卫清掉；不把管理员码明文写进存档 */
    Object.keys(REDEEM_CODES).forEach(cc=>{save.redeemed[cc]=true});
    save.__allGranted=(save.__allGranted|0)+1;
    try{CODEX_ALL=codexAll()}catch(e){}
    persistNow();$('redeemInput').value='';
    try{if($('codexSheet').classList.contains('on'))buildGrid()}catch(e){}
    const own=CODEX_ALL.filter(c=>save.got[c.key]).length;
    toast('图鉴 '+own+'/'+CODEX_ALL.length+(own===CODEX_ALL.length?' · 已集齐':' · 还缺 '+(CODEX_ALL.length-own)+' 张')+
      '｜本次补齐 '+added+' 张');
    return;
  }
  const c=ALL.find(x=>x.key===local);
  /* 已兑换过：弹出纪念卡供本人回看，不重复计数 */
  if(save.redeemed[code]){if(c){showDetail(c,[c]);toast('纪念卡回看 · 仅你可见')}else toast('该兑换码已在本存档使用过');$('redeemInput').value='';return}
  save.got[local]=(save.got[local]||0)+1;
  save.redeemed[code]=true;
  persistNow();$('redeemInput').value='';
  if(c){showDetail(c,[c]);toast('✓ 纪念卡已收入 · 仅你可见')}else toast('✓ 兑换成功');
};
function persist(){if(_persistTimer)return;_persistTimer=setTimeout(persistNow,120)}
/* v9.29 错字卡改名迁移：老存档里的闫鹤祥并入阎鹤祥，避免图鉴悬空。
   v9.29b 修复：原位置在 _persistTimer 声明之前，有闫鹤祥存档的老玩家
   调 persist() 触发 TDZ ReferenceError，整个脚本崩掉，所有「确定」按钮失灵。 */
(function migrateRenames(){
  try{
    const RENAME_MAP={'actor:闫鹤祥':'actor:阎鹤祥'};
    if(!save.got)return;let moved=false;
    for(const from in RENAME_MAP){
      if(save.got[from]!=null){
        const to=RENAME_MAP[from];
        save.got[to]=Math.max(save.got[to]||0,save.got[from]);
        delete save.got[from];moved=true;
      }
    }
    if(moved)persist();
  }catch(e){console.error('migrateRenames',e)}
})();
/* v9.26 防吞卡：别的标签页写档后，把新出现的卡同步进内存（只增不减），
   避免本标签页的旧快照在 pagehide 时覆盖回去造成回档。 */
window.addEventListener('storage',e=>{
  if(e.key!==SKEY||!e.newValue)return;
  try{const disk=JSON.parse(e.newValue);_guardMerge(disk)}catch(err){}
});
window.addEventListener('pagehide',()=>{persistNow();flushCloudBackup()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){persistNow();flushCloudBackup()}});
/* 兜底：后台也每 30s 强制上传一次，防关页时序丢失 */
setInterval(()=>{if(!document.hidden){persistNow();flushCloudBackup()}},30000);
/* 老存档迁移：actor-N / duo-N / master-N → 稳定名称 key；v9.18 勘误改名迁移（钱程→钱城、薄皓文→薄浩文） */
const RENAME_KEYS={'actor:钱程':'actor:钱城','duo:钱程·隋意':'duo:钱城·隋意','actor:薄皓文':'actor:薄浩文','duo:孙弢·薄皓文':'duo:孙弢·薄浩文','master:裘英俊·薄皓文':'master:裘英俊·薄浩文'};
(function migrateKeys(){
  if((save.__keyver|0)>=3)return;
  const out={};
  for(const k of Object.keys(save.got||{})){
    const m=/^(actor|duo|master)-(\d+)$/.exec(k);
    if(m&&LEGACY_NAMES[m[1]]&&LEGACY_NAMES[m[1]][+m[2]]){
      const nk=m[1]+':'+LEGACY_NAMES[m[1]][+m[2]];
      out[nk]=(out[nk]||0)+(save.got[k]||0);
    }else out[k]=save.got[k];
  }
  for(const o in RENAME_KEYS){
    const n=RENAME_KEYS[o];
    if(out[o]){out[n]=(out[n]||0)+(out[o]||0);delete out[o]}
    const bi=(save.blacklist||[]).indexOf(o);
    if(bi>=0)save.blacklist[bi]=n;
  }
  save.got=out;save.__keyver=3;
  try{localStorage.setItem(SKEY,JSON.stringify(save))}catch(e){}
})();
/* ============ v9.19 审核直通：云端 overrides 实时生效（作者审核台改完即上线，无需改包）============ */
let OVR=[],OVR_ON=false;
/* v9.43 同一次会话内已「建过卡」的 add 记录号：重放 add 时跳过。
   没有它，被后续改名记录挪走 key 的卡在每次重放时都会被 add 记录再建一张重复卡。 */
const OVR_SEEN=new Set();
let OVR_COVER={};/* 云端封面：卡key→图集序号（审查站排版后全站生效） */
let OVR_PACK={};/* 云端卡包定制：packId→{keys?,pool?,size?,tier?,...} */
async function loadOverrides(){
  if(!cloud)return;
  /* v12.16 瘦身加载：原 xs_ov_pub 一次返回 ~19MB（含全部照片 base64），弱设备/iOS 微信
     WebView 易超时/OOM → OVR 为空 → 卡池停在内置 1251（用户看到的 1248）。
     改为两路轻量 RPC：xs_ov_core（结构卡池 ~300KB）+ xs_ov_media（图集排版），
     任一失败各自降级；两路都失败才回退全量 pub（老设备兜底）。 */
  let coreOK=false,mediaRows=null,coreErr=null;
  /* v12.17 超时哨兵：SDK 在弱网/登录态异常时请求可能永久 pending（不 reject），
     导致下方自愈/提示分支永远走不到、卡池静默停 1248。用 race 强制 12s 判失败。 */
  const withTimeout=(p,ms,label)=>Promise.race([p,new Promise((_,rj)=>setTimeout(()=>rj(new Error(label+' 超时('+(ms/1000)+'s)')),ms))]);
  /* v12.31 根治「通过的申卡没进卡池」：xs_ov_core 是 SETOF，PostgREST 默认只返 1000 行，
     id>1523 的 166 条 add（含张思宇/梁原等 157 张申卡）被静默截断。
     改用 xs_ov_all_v2()——单次返回单个 jsonb 数组（~1500 条，不受 1000 行限制），
     photos 的 album 原样保留。失败再回退原 core/media/pub 三路。 */
  let v2OK=false;
  try{
    const {data,error}=await withTimeout(cloud.database.rpc('xs_ov_all_v2'),12000,'卡池接口v2');
    if(error)throw error;
    if(Array.isArray(data)&&data.length){
      OVR=data;coreOK=true;v2OK=true;
      applyOverrides(true);
    }
  }catch(e){coreErr=e}
  /* v12.42 有离线基线时绝不回退到 xs_ov_core：它是 SETOF，PostgREST 默认截断 1000 行，
     且不含 photos/cover，重放会把 BAKED_OVR 的 1574 条与缩略图集整份冲掉——
     正是「连不上云端的人」最不能接受的结果。基线已完整，失败就保留基线。 */
  const _hasBaked=typeof XS_BAKED_SEED!=='undefined'&&!!XS_BAKED_SEED;
  if(!v2OK&&!_hasBaked){
  try{
    const {data,error}=await withTimeout(cloud.database.rpc('xs_ov_core'),12000,'卡池接口');
    if(error)throw error;
    OVR=data||[];coreOK=true;
    applyOverrides(true);
  }catch(e){coreErr=e}
  try{
    const {data,error}=await cloud.database.rpc('xs_ov_media');
    if(!error&&data){mediaRows=data}
  }catch(e){}
  if(coreOK&&mediaRows){
    /* 图集行并入 OVR 再重放一次（applyOverrides 幂等，OVR_SEEN 防重复建卡） */
    OVR=(OVR||[]).concat(mediaRows);applyOverrides(true);
  }else if(!coreOK){
    /* 轻量函数不可用（旧环境）：回退全量 pub */
    try{
      const {data,error}=await cloud.database.rpc('xs_ov_pub');
      if(!error&&data){OVR=data;coreOK=true;applyOverrides(true)}
      else if(error)coreErr=error;
    }catch(e){coreErr=e}
  }
  }/* end if(!v2OK) 回退三路 */
  /* v9.35 并行加载玩家直发照片（独立通道，失败不影响 overrides） */
  try{await loadDirectPhotos()}catch(e){}
  /* v12.17 自愈：核心卡池接口全失败 = 云端不可用（老用户 token 静默刷新失败高发）。
     先强制刷新登录态重试一次（幂等，limit 防循环）；仍失败则弹提示条+诊断入口，
     不再静默停在 1248 老卡池让用户以为卡没了。 */
  if(!coreOK&&cloud){
    /* v12.41 有离线基线时卡池与照片已经完整，不再弹红色「卡池不可用」警告吓人；
       只给一条自动消失的中性提示，说明申卡/上传仍需联网。 */
    const hasBaked=typeof XS_BAKED_SEED!=='undefined'&&!!XS_BAKED_SEED;
    if(hasBaked){
      if(!$('__cloudOff')&&!sessionStorage.getItem('__cloudOffShown')){
        sessionStorage.setItem('__cloudOffShown','1');
        const d=document.createElement('div');d.id='__cloudOff';
        d.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:8887;background:#4a463c;color:#f3ead6;font:12px/1.5 var(--song);padding:9px 14px;text-align:center;box-shadow:0 -3px 14px #0005';
        d.textContent='已载入完整离线卡池 · 联网后自动同步最新 · 申卡与照片上传需联网';
        document.body.appendChild(d);
        setTimeout(()=>{const x=$('__cloudOff');if(x)x.remove()},6000);
      }
    }else cloudFailBanner(coreErr&&coreErr.message||coreErr||'RPC 请求失败');
    /* 后台自愈一次：强制刷新登录态后重试核心接口。带超时，避免 forceRefresh 在网络异常时挂死。
       幂等：__ovHeal 标记 + 成功后 remove，失败也不重复刷。 */
    const tried=sessionStorage.getItem('__ovHeal')==='1';
    if(!tried){
      sessionStorage.setItem('__ovHeal','1');
      const heal=async()=>{
        try{
          if(cloud.auth&&cloud.auth.sessions&&cloud.auth.sessions.forceRefresh)
            await Promise.race([cloud.auth.sessions.forceRefresh(),new Promise((_,rj)=>setTimeout(()=>rj(new Error('刷新超时')),6000))]);
          const {data,error}=await cloud.database.rpc('xs_ov_all_v2');
          if(!error&&Array.isArray(data)&&data.length){
            OVR=data;OVR_ON=false;applyOverrides(true);
            sessionStorage.removeItem('__ovHeal');
            const bd=$('__cloudFail');if(bd)bd.remove();
            const bo=$('__cloudOff');if(bo)bo.remove();
            toast('云端已重新连接 · 卡池已更新');
          }
        }catch(e){}
      };
      heal();/* 不 await：自愈在后台进行，不阻塞界面 */
    }
  }else{
    sessionStorage.removeItem('__ovHeal');
    const bd=$('__cloudFail');if(bd)bd.remove();
    const bo=$('__cloudOff');if(bo)bo.remove();
    /* v12.53 云端已连接：补传断网期间暂存的照片（静默，不打扰用户） */
    if(typeof pendingPhotoCount==='function'&&pendingPhotoCount()>0){
      setTimeout(async()=>{try{const n=await flushPendingPhotos();if(n>0)toast('已自动补传 '+n+' 张离线时上传的照片')}catch(e){}},800);
    }
  }
}
/* v12.44 改名卡的图集/封面/直发照片迁移（幂等，可反复调用）。
   云端 override 里 photos / direct 行都是按「提交当时的卡 key」存的；演员卡被改名后
   key 变了，这些行仍挂在旧 key 上。applyOverrides 改名时登记 OVR_KEYMAP[新key]=旧key，
   这里把旧 key 的数据搬到新 key。挂在每轮 applyOverrides 结尾 + loadDirectPhotos
   结尾都要跑，因为这两处都会重置 OVR_ALBUM / OVR_DIRECT。 */
function migrateRenamedKeys(){
  const km=(typeof OVR_KEYMAP!=='undefined'&&OVR_KEYMAP)?OVR_KEYMAP:null;
  if(!km)return false;
  let hit=false;
  for(const nk in km){
    const ok=km[nk];if(!ok||ok===nk)continue;
    if(typeof OVR_ALBUM!=='undefined'&&OVR_ALBUM[ok]){
      OVR_ALBUM[nk]=[...(OVR_ALBUM[nk]||[]),...OVR_ALBUM[ok]];delete OVR_ALBUM[ok];hit=true;
    }
    if(typeof OVR_DIRECT!=='undefined'&&OVR_DIRECT[ok]){
      OVR_DIRECT[nk]=[...new Set([...(OVR_DIRECT[nk]||[]),...OVR_DIRECT[ok]])];delete OVR_DIRECT[ok];hit=true;
    }
    if(typeof OVR_COVER!=='undefined'&&OVR_COVER[ok]!=null){
      if(OVR_COVER[nk]==null)OVR_COVER[nk]=OVR_COVER[ok];delete OVR_COVER[ok];hit=true;
    }
    if(typeof OVR_FULL!=='undefined'&&OVR_FULL[ok]){OVR_FULL[nk]=true;delete OVR_FULL[ok];hit=true}
  }
  return hit;
}
function applyOverrides(force){
  if(!OVR.length)return;
  if(!force&&OVR_ON)return;
  OVR_ON=true;
  /* 重跑前清空派生表，保证审查站改完即时重载不会重复叠加图集/封面/卡包 */
  if(typeof OVR_ALBUM!=='undefined')OVR_ALBUM={};
  if(typeof OVR_FULL!=='undefined')OVR_FULL={};
  OVR_COVER={};OVR_PACK={};
  if(typeof IMG_BLACK!=='undefined')IMG_BLACK.clear();
  const ren=[];let structural=false,photoHit=false,packHit=false;
  const TABLES={actor:ACTORS,duo:PAIRS,work:WORKS,spring:SPRING,master:MASTERS,history:EVENTS,region:REGIONS};
  const _rn=(save._ovrn=save._ovrn||[]);
  OVR.forEach(o=>{
    if(o.kind==='del'){
      const i=ALL.findIndex(c=>c.key===o.okey);
      if(i<0)return;
      const c=ALL[i];const arr=TABLES[c.type];
      if(arr){const j=arr.indexOf(c.data);if(j>=0)arr.splice(j,1)}
      const bt=BY_TYPE[c.type]||[];const k2=bt.indexOf(c);if(k2>=0)bt.splice(k2,1);
      ALL.splice(i,1);structural=true;return;
    }
    if(o.kind==='add'||(!o.okey&&o.row&&o.row.n)){
      const row=o.row||{};
      const ty=row.ty||'actor';
      if(!row.n&&!(ty==='duo'||ty==='master'&&row.a&&row.b))return;
      const nm=row.n||((row.a||'')+'·'+(row.b||''));
      const key=(ty==='actor'||ty==='duo'||ty==='master')?ty+':'+nm:ty+'-new-'+o.id;
      if(o.id&&OVR_SEEN.has(o.id))return;/* v9.43 本会话已建过，重放直接跳过（卡可能已被改名记录挪走 key） */
      OVR_SEEN.add(o.id);
      const ex=ALL.find(x=>x.key===key);
      if(!ex){
        let data=null;
        if(ty==='actor')data=[row.n,row.era||'当代',row.rare||'R',row.region||'各地',row.org||'青年演员',row.desc||'',row.img||''];
        else if(ty==='duo'||ty==='master')data=[row.a||nm.split('·')[0],row.b||nm.split('·')[1]||'',row.desc||''];
        else if(ty==='spring')data=[row.year||'2026',row.n,row.who||''];
        else if(ty==='history')data=[row.year||'当代',row.n,row.desc||''];
        else if(ty==='work')data=[row.n,row.cat||'新作品',row.who||'',row.desc||''];
        else if(ty==='region')data=[row.n,row.tag||'地方相声',row.desc||''];
        if(data){
          const arr=TABLES[ty];if(arr)arr.push(data);
          /* v11.7b 审核 add 搭档卡常只有 a/b 没有 n，name=row.n 会变 undefined → 申卡提交崩。
             name 兜底：优先 n，其次按 a·b 拼，再退回 key。 */
          const addName=row.n||(ty==='duo'||ty==='master'?([row.a,row.b].filter(Boolean).join('·')||undefined):undefined)||nm;
          const c={type:ty,data,key,name:addName,rare:row.rare||(ty==='actor'?'R':TYPE_RARE[ty]||'R')};
          if(row.objPos!=null)c.objPos=Math.max(0,Math.min(100,+row.objPos));/* v12.16 卡面照片焦点 */
          /* v11.2 修长期 bug：add 新建卡此前忽略 row.tags（只有「更新已有卡」分支写 _tags），
             导致申卡填的标签全丢——女演员勾选靠 tag 入巾帼包也因此失效。此处补上。 */
          if(row.tags){const tg=String(row.tags).split(/[,，、;；\s]+/).filter(Boolean);if(tg.length)c._tags=tg}
          ALL.push(c);(BY_TYPE[ty]=BY_TYPE[ty]||[]).push(c);
          structural=true;
        }
      }else{
        /* v9.43 兼容旧流程遗留的同名 add 成对记录（自动建卡+作者手动编辑）：
           后一条按字段更新应用，不再整条跳过——旧版跳过导致作者改的等级/内容全被吞。
           字段按「已有卡现有值 + 本条覆盖」合并，与编辑记录语义一致。 */
        try{
          const upd=ovApplyRow(ex,row,false);
          if(upd){ex.data=upd.data;ex.rare=upd.rare||ex.rare;if(upd.name)ex.name=upd.name;if(upd._tags&&upd._tags.length)ex._tags=upd._tags}
        }catch(_){}
      }
      return;
    }
    if(o.kind==='imgblack'){
      /* v12.3 照片全站拉黑：okey=图片 FNV hash，写入端与读取端统一按 hash 过滤 */
      if(o.okey)IMG_BLACK.add(String(o.okey));
      return;
    }
    if(o.kind==='photos'){
      const al=(o.row&&o.row.album)||[];
      if(al.length){
        /* replace 模式：审查站排版后整集覆盖（避免旧行 append 导致重复/截图残留） */
        if(o.row.replace){OVR_ALBUM[o.okey]=al.slice();if(typeof OVR_FULL!=='undefined')OVR_FULL[o.okey]=true}
        else OVR_ALBUM[o.okey]=[...(OVR_ALBUM[o.okey]||[]),...al];
        if(o.row.cover!=null)OVR_COVER[o.okey]=o.row.cover|0;
        photoHit=true;
      }
      return;
    }
    if(o.kind==='cover'){
      /* 单独设封面：卡key→序号，不影响图集内容 */
      if(o.row&&o.row.cover!=null){OVR_COVER[o.okey]=o.row.cover|0;photoHit=true}
      return;
    }
    if(o.kind==='pack'){
      /* 卡包定制：okey=pack.id，row 可含 keys(指定卡key白名单)、pool/size/tier/name/sub/desc/q */
      const r0=o.row||{};const pk=PACKS.find(x=>x.id===o.okey);
      OVR_PACK[o.okey]={...(OVR_PACK[o.okey]||{}),...r0};
      if(pk){
        ['name','sub','icon','seal','c1','c2','desc','pool','size','tier'].forEach(k=>{if(r0[k]!=null)pk[k]=r0[k]});
        if(Array.isArray(r0.q))pk.q=r0.q;
        if(Array.isArray(r0.keys))pk._keys=r0.keys.slice();
      }
      packHit=true;return;
    }
    const c=ALL.find(x=>x.key===o.okey);
    if(!c)return;
    const row=o.row||{};
    if(row.tags){const tg=String(row.tags).split(/[,，、;；\s]+/).filter(Boolean);if(tg.length)c._tags=tg}
    if(row.objPos!=null)c.objPos=Math.max(0,Math.min(100,+row.objPos));/* v12.16 卡面照片焦点（作者存云端） */
    if(c.type==='actor'){
      const nm=row.n||c.data[0];
      c.data=[nm,row.era||c.data[1],row.rare||c.data[2],row.region||c.data[3],row.org||c.data[4],row.desc!=null?row.desc:c.data[5],row.img||c.data[6]||''];
      c.rare=row.rare||c.rare;
      if(nm!==c.name){ren.push([o.id,c.key,c.type+':'+nm]);c.key=c.type+':'+nm;c.name=nm}
    }else if(c.type==='duo'||c.type==='master'){
      const a=row.a||c.data[0],b=row.b||c.data[1];
      const desc=row.desc!=null?row.desc:c.data[2];
      c.data=c.type==='duo'?[a,b,desc,row.img||c.data[3]||'']:[a,b,desc];
      c.rare=row.rare||c.rare;
      const nk=c.type+':'+a+'·'+b;
      if(nk!==c.key){ren.push([o.id,c.key,nk]);c.key=nk}
      c.name=a+'·'+b;
    }else if(c.type==='spring'){
      c.data=[row.year||c.data[0],row.n||c.data[1],row.who||c.data[2]];
      c.rare=row.rare||c.rare;if(row.n)c.name=row.n;
    }else if(c.type==='history'){
      c.data=[row.year||c.data[0],row.n||c.data[1],row.desc!=null?row.desc:c.data[2],row.img||c.data[3]||''];
      c.rare=row.rare||c.rare;if(row.n)c.name=row.n;
    }else if(c.type==='work'){
      if(row.n){c.data[0]=row.n;c.name=row.n}
      if(row.who!=null)c.data[2]=row.who;
      if(row.desc!=null)c.data[3]=row.desc;
      c.rare=row.rare||c.rare;
    }else if(c.type==='region'){
      if(row.n){c.data[0]=row.n;c.name=row.n}
      if(row.desc!=null)c.data[2]=row.desc;
    }
  });
  /* v12.44 行序不定：photos 行可能排在改名行之后（云端按 id 下发，旧 key 的照片行 id 更小，
     但改名行也可能更小），所以整轮跑完后再兜一次迁移，保证图集最终落在新 key 上 */
  if(migrateRenamedKeys())photoHit=true;
  if(ren.length){
    ren.forEach(([oid,ok,nk])=>{
      /* v12.44 先登记改名映射（新 key → 旧 key），图集迁移交给 migrateRenamedKeys()。
         改名记录本身只处理一次（save.got 计数不能重复累加），但图集必须每轮都迁：
         离线基线 + 云端数据会各跑一次 applyOverrides，每轮开头 OVR_ALBUM/OVR_DIRECT
         都被清空重建、云端行仍按旧 key 下发；旧版把迁移塞在 _rn 守卫里面 → 第二轮
         直接 return，导致「改过名的卡」联网时没图、断网反而有图。 */
      if(typeof OVR_KEYMAP!=='undefined'&&ok&&nk&&ok!==nk&&!OVR_KEYMAP[nk])OVR_KEYMAP[nk]=ok;
      if(_rn.includes(oid))return;
      if(save.got[ok]){save.got[nk]=(save.got[nk]||0)+save.got[ok];delete save.got[ok]}
      const bi=(save.blacklist||[]).indexOf(ok);if(bi>=0)save.blacklist[bi]=nk;
      _rn.push(oid);
    });
    migrateRenamedKeys();
    persistNow();
  }
  if(structural||ren.length||photoHit||packHit){
    try{CODEX_ALL=codexAll()}catch(e){}
    try{if($('codexSheet').classList.contains('on'))buildGrid()}catch(e){}
    try{if(photoHit&&$('detailSheet')&&$('detailSheet').classList.contains('on')&&DETAIL_CTX.length)renderDetail()}catch(e){}
    try{if(packHit&&typeof renderPacks==='function')renderPacks()}catch(e){}
  }
}
/* v12.41 离线基线：云端 override（约 600 张审核通过的新卡 + 照片排版）随包下发。
   断网 / 弱网 / 登录态异常时 ALL 也能到全量、图鉴格子也有图；联网成功后
   loadOverrides() 会用云端原图整份覆盖，高清图不受影响。
   这里只挂到 OVR，实际应用延到主脚本跑完后的微任务——OVR_ALBUM / IMG_BLACK /
   CODEX_ALL 等派生变量在下方才声明，同步调用 applyOverrides 会撞 TDZ。 */
/* v12.51 离线种子二选一：ov_baked.js 加载成功用完整数据（含照片排版）；
   它在弱网下加载失败时，退回内联在 HTML 里的 BAKED_CARDS（结构齐全、无照片）。
   两者互斥，不会互相清空 OVR_ALBUM；云端数据到达后 loadOverrides 整份覆盖，幂等。
   根因：8.1MB 外链正是「云端连不上」时最容易加载失败的文件，兜底不能只放在它里面。 */
const XS_BAKED_SEED=(typeof BAKED_OVR!=='undefined'&&BAKED_OVR&&BAKED_OVR.length)?BAKED_OVR
  :((typeof BAKED_CARDS!=='undefined'&&BAKED_CARDS&&BAKED_CARDS.length)?BAKED_CARDS:null);
if(XS_BAKED_SEED){
  OVR=XS_BAKED_SEED.slice();
  /* 436 张卡只有玩家直发照片（存在 xs_feedback，不在 override 里），也随包下发 */
  if(typeof BAKED_DIRECT!=='undefined'&&BAKED_DIRECT)OVR_DIRECT=BAKED_DIRECT;
  Promise.resolve().then(()=>{try{applyOverrides(true)}catch(e){}});
}
loadOverrides();
/* v12.17 ?diag=1 诊断：加载完成后自动跑一次云端体检并显示，便于_remote定位个别设备云端失败 */
if(/[?&]diag=1\b/.test(location.search))setTimeout(async()=>{
  showCloudDiag('=== 云端诊断 ===\n正在检测云端接口，请稍候…');
  try{showCloudDiag(await cloudDiag())}catch(e){showCloudDiag('诊断异常：'+String(e&&e.message||e))}
},1500);
/* v9.19 经验曲线重做：越升越难（旧曲线每级 7×lv，等级通胀到几千级）；老存档一次性按累计经验重排等级 */
const expNeed=lv=>15+Math.floor(1.2*lv*lv);
if((save.__lvver|0)<2){
  const ol=Math.max(0,save.lv|0),oe=Math.max(0,save.exp|0);
  const total=3.5*ol*(ol+1)+oe; /* 旧曲线累计 = Σ 7i */
  let L=1,cum=0;
  while(L<20000){const need=expNeed(L);if(cum+need>total)break;cum+=need;L++}
  save.lv=L;save.exp=Math.max(0,Math.floor(total-cum));save.__lvver=2;
  try{localStorage.setItem(SKEY,JSON.stringify(save))}catch(e){}
}
const MAN_GAIN={N:2,R:5,SR:18,SSR:80,UR:400,X:600,ZR:1000,H:1500,SH:9999,SX:3000};
const RDISP={H:'隐',SH:'神',ki:'念',SX:'秘'};
function rdisp(r){return RDISP[r]||r}
function odds(lv,boost){const t=Math.min(1,Math.floor((lv||1)/100)*0.2+(boost||0));return {H:.02+.03*t,X:.0008+.25*t,UR:.0015+.6*t,SSR:.03+1.6*t,SR:.79+4*t,R:19.8+3*t,N:79.33-9.45*t}}
function rollRare(boost){const o=odds(save.lv,boost),r=Math.random()*100;let acc=0;for(const k of ['H','X','UR','SSR','SR','R','N']){acc+=o[k];if(r<acc)return k}return 'N'}

/* ============ 手势：长按 + 滑动 ============ */
function bindTap(el,fn,longFn){
  let timer=null,longFired=false,sx=0,sy=0;
  const start=e=>{const p=e.touches?e.touches[0]:e;sx=p.clientX;sy=p.clientY;longFired=false;
    if(longFn)timer=setTimeout(()=>{timer=null;longFired=true;longFn()},500)};
  const move=e=>{if(!timer)return;const p=e.touches?e.touches[0]:e;
    if(Math.abs(p.clientX-sx)>12||Math.abs(p.clientY-sy)>12){clearTimeout(timer);timer=null}};
  const end=()=>{if(timer){clearTimeout(timer);timer=null}};
  el.addEventListener('touchstart',start,{passive:true});
  el.addEventListener('touchmove',move,{passive:true});
  el.addEventListener('touchend',end);el.addEventListener('touchcancel',end);
  el.addEventListener('mousedown',start);el.addEventListener('mouseup',end);el.addEventListener('mouseleave',end);
  el.addEventListener('click',e=>{if(longFired){e.preventDefault();e.stopPropagation();longFired=false;return}fn&&fn(e)});
}
// 下滑关闭 + 左右切换（用于详情弹层）
function bindSwipe(el,{onLeft,onRight,onDown}){
  let sx=0,sy=0,tracking=false,skipX=false;
  el.addEventListener('touchstart',e=>{const t=e.touches[0];sx=t.clientX;sy=t.clientY;tracking=true;
    /* v12.3 卡面照片区（.artStack/.sxStack）的横向手势交给 bindArtSwipe 换照片，不触发换人；
       卡面外横滑仍换人，下滑关闭详情照常。图鉴详情同一套 detailSheet，一并生效。 */
    skipX=!!(e.target&&e.target.closest&&e.target.closest('.artStack,.sxStack'));
  },{passive:true});
  el.addEventListener('touchmove',e=>{if(!tracking)return;const t=e.touches[0];
    if(t.clientY-sy>90&&Math.abs(t.clientX-sx)<70){tracking=false;onDown&&onDown()}},{passive:true});
  el.addEventListener('touchend',e=>{if(!tracking)return;tracking=false;
    const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;
    if(!skipX&&Math.abs(dx)>56&&Math.abs(dx)>Math.abs(dy)*1.4){dx<0?onLeft&&onLeft():onRight&&onRight()}},{passive:true});
}
/* v9.37 跟手下滑关闭：手指按住下拉，面板实时跟手位移，松手过阈值（或速度够快）才甩出关闭，否则回弹。
   只接管纵向手势：横向滑动（翻卡）与内部滚动不受影响。 */
function bindDragClose(sheet,bodySel){
  const body=sheet.querySelector(bodySel)||sheet.firstElementChild;if(!body)return;
  let st=null;/* {y0,x0,dy,dragging,done,lastT,lastY,v} */
  const canDrag=e=>{
    /* 手起点在可滚动区且未滚到顶 → 让给滚动，不接管 */
    let n=e.target;
    while(n&&n!==sheet){
      if(n.nodeType===1){
        const oy=getComputedStyle(n).overflowY;
        if((oy==='auto'||oy==='scroll')&&n.scrollTop>2)return false;
      }
      n=n.parentElement;
    }
    return true;
  };
  const setY=(dy,anim)=>{
    body.style.transition=anim?'transform .32s cubic-bezier(.22,.9,.3,1)':'none';
    body.style.transform=dy>0?`translateY(${dy}px)`:'' ;
  };
  const close=()=>{
    setY(Math.max(innerHeight*.7,body.offsetHeight),true);
    sheet.classList.remove('on');
    setTimeout(()=>{body.style.transition='';body.style.transform=''},340);
  };
  const reset=()=>{setY(0,true)};
  sheet.addEventListener('touchstart',e=>{
    if(!sheet.classList.contains('on'))return;
    const t=e.touches[0];
    st={y0:t.clientY,x0:t.clientX,dy:0,dragging:false,lastT:e.timeStamp,lastY:t.clientY,v:0};
    if(!canDrag(e))st=null;
  },{passive:true});
  sheet.addEventListener('touchmove',e=>{
    if(!st)return;
    const t=e.touches[0];const dx=t.clientX-st.x0,dy=t.clientY-st.y0;
    if(!st.dragging){
      if(dy>14&&Math.abs(dy)>Math.abs(dx)*1.2){st.dragging=true;try{e.preventDefault()}catch(_){}}
      else if(Math.abs(dx)>18){st=null;return}
    }
    if(st.dragging){
      e.preventDefault();
      st.dy=Math.max(0,dy);
      const dt=Math.max(1,e.timeStamp-st.lastT);
      st.v=(t.clientY-st.lastY)/dt;st.lastT=e.timeStamp;st.lastY=t.clientY;
      setY(st.dy*.6,false);/* 跟手带阻尼 */
    }
  },{passive:false});
  sheet.addEventListener('touchend',e=>{
    if(!st)return;
    const s=st;st=null;
    if(!s.dragging)return;
    if(s.dy>150||s.dy>70&&s.v>0.55)close();else reset();
  },{passive:true});
  sheet.addEventListener('touchcancel',()=>{if(st&&st.dragging)reset();st=null},{passive:true});
}
bindDragClose($('detailSheet'),'#detailBody');

/* ============ 卡池 ============ */
/* v12.3 常规包统一排除：SX（秘境专属）、SH（神卡）、ki、隐藏卡；
   水穴 SX 卡绝不进普通池，两张神卡与隐藏卡在秘境里同样排除。 */
const CAVE_EXCL=c=>c.rare!=='SX'&&c.rare!=='SH'&&c.rare!=='ki'&&!EXCL_KEYS.includes(c.key);
function poolFor(p){
  /* 审查站可给任意卡包指定卡 key 白名单：包里有什么卡全由作者定 */
  if(Array.isArray(p._keys)&&p._keys.length){
    const ks=p._keys;return ALL.filter(c=>ks.includes(c.key)&&c.rare!=='ki'&&c.rare!=='SX');
  }
  if(p.cave)return ALL.filter(CAVE_EXCL);
  if(p.pool==='mixed')return ALL.filter(c=>c.rare!=='ZR'&&CAVE_EXCL(c));
  if(p.pool==='shiny')return ALL.filter(c=>(c.rare==='SSR'||c.rare==='UR')&&CAVE_EXCL(c));
  if(p.pool==='sr')return ALL.filter(c=>c.rare==='SR'&&CAVE_EXCL(c));
  if(p.pool==='women')return ALL.filter(c=>WOMEN_PACK_KEYS.includes(c.key)&&CAVE_EXCL(c));
  if(p.pool==='x')return ALL.filter(c=>c.rare==='X'&&CAVE_EXCL(c));
  if(p.pool==='tianjin')return ALL.filter(c=>c.type==='actor'&&c.data[3]==='天津'&&CAVE_EXCL(c));
  if(p.pool==='beijing')return ALL.filter(c=>c.type==='actor'&&c.data[3]==='北京'&&CAVE_EXCL(c));
  return (BY_TYPE[p.pool]||ALL).filter(CAVE_EXCL);
}
/* v11.2 巾帼芳华包：女相声演员统计（15 人，穆岩=相声广播女主播非相声演员，不计入）
   判定 = 名单 ∪ 卡数据动态标记（org/desc 含「女相声/女演员/女名家/女先生」），
   这样未来申卡勾选「女相声演员」写入标记后能自动并入，无需再改名单。 */
const WOMEN=['荷花女','魏文华','回婉华','马贵荣','张文霞','贾玲','赵芸一','乔九','孙雪宁','张镨迩','于佑福','单联丽','宋宁','刘春慧','钱琦'];
/* v12.16 巾帼包硬白名单：只有这份名单里的卡能进巾帼包，杜绝"男演员被误勾女标签就混进包"。
   名单 = WOMEN 15 人 ∪ 逐条核实过性别的女演员（观众申卡时勾「女相声演员」且资料确认为女性）。
   新增女演员由作者在「卡包内容」面板把卡加入本包白名单（写 kind=pack 的 keys）即可。 */
const WOMEN_EXTRA=['郑钰','韩沂娜','张文利','王小遒','卢茜','C崽','若琪','海宁','霍欣妍','方林安','罗土豆','陈潇','张王鑫玥','宋爽'];
const WOMEN_PACK_KEYS=[...WOMEN,...WOMEN_EXTRA].map(n=>'actor:'+n);
function isWomanActor(c){
  if(!c||c.type!=='actor')return false;
  if(WOMEN.indexOf(c.name)>=0)return true;
  /* v11.2 作者/观众勾选「女相声演员」→ _tags 写入标记，动态并入巾帼包 */
  if((c._tags||[]).some(t=>/女相声演员|巾帼/.test(String(t))))return true;
  const d=c.data||[],org=String(d[4]||''),desc=String(d[5]||'');
  /* 穆岩「相声广播·女主播」不含下列词，自动排除；真女演员即使不在名单也能靠数据命中 */
  return /女相声|女演员|女名家|女先生|巾帼/.test(org)||/女相声演员|女相声名家|女子相声/.test(desc);
}
function randPack(){for(let k=0;k<10;k++){const p=PACKS[Math.floor(Math.random()*PACKS.length)];if(p.cave)continue;if(p.id==='women'&&Math.random()<.6)continue;if(p.id==='sr')continue;/* 稀有SR包不进免费随机赠包 */return p}return PACKS[0]}
const QCLS={N:'qN',R:'qR',SR:'qSR',SSR:'qSSR',UR:'qUR',X:'qX','隐':'qH'};
function qHtml(q){return `<div class="qchips">${(q||[]).map(x=>`<span class="qchip ${QCLS[x]||'qT'}">${x}</span>`).join('')}</div>`}
function drawCard(p){
  const _poolFilter=c=>!(save.blacklist||[]).includes(c.key)&&!EXCL_KEYS.includes(c.key);
  /* v12.7 水穴概率重做（用户要求：别太容易、约 20 包出一张，幸运 15 包；对标 UR 稀有感）：
     ① 隐藏最难卡 sx3——十包皆可邂逅，单抽概率同 H 级（0.0002~0.0005，取中值 0.00035），不设专属包；
     ② 本包专属常规 SX——前段单抽 .0015（UR 基础档，每包约 3.7%），连续 CAVE_SX_RAMP 包未出后
        逐包 +.0004 爬升、封顶 .005；中位数约 18 包、幸运 15 包内约 43%、95% 在 38 包内必得。 */
  if(p.cave&&p.sxIdx!=null){
    const HID=ALL.find(c=>c.rare==='SX'&&c.hardest);
    if(HID&&Math.random()<CAVE_HID_RATE){save.sxDry=0;persist();return HID}
    const dry=save.sxDry||0;/* 连续未出 SX 的包数 */
    const SX_P=dry>=CAVE_SX_RAMP?Math.min(CAVE_SX_BASE+(dry-CAVE_SX_RAMP+1)*CAVE_SX_STEP,CAVE_SX_CAP):CAVE_SX_BASE;/* 前段 UR 级基础；15 包未出后逐包爬升软保底 */
    if(Math.random()<SX_P){const sx=ALL.find(c=>c.key==='sx:'+p.id&&!c.hidden);if(sx){save.sxDry=0;persist();return sx}}
    const base=poolFor(p).filter(_poolFilter);
    let rare=rollRare(((p.tier||1)-1)*.05);
    if(rare==='SH'||rare==='SX')rare='SSR';
    const c=base.filter(c=>c.rare===rare);
    return (c.length?c:base.filter(c=>c.rare!=='ZR'&&c.rare!=='H'))[Math.floor(Math.random()*(c.length||base.filter(c=>c.rare!=='ZR'&&c.rare!=='H').length))];
  }
  const pool=poolFor(p).filter(_poolFilter);if(!pool.length)return ALL.filter(_poolFilter)[Math.floor(Math.random()*ALL.filter(_poolFilter).length)]||ALL[0];
  if(p.pool==='x')return pool[Math.floor(Math.random()*pool.length)];
  let rare=rollRare(((p.tier||1)-1)*.05);
  if(p.pool==='shiny')rare=Math.random()<.15?'UR':'SSR';
  if(p.pool==='golden')rare=Math.random()<.35?'UR':'SSR';
  if(p.pool==='sr')rare='SR';/* 锦绣SR包：100%只出 SR */
  let c=pool.filter(c=>c.rare===rare);if(!c.length)c=pool.filter(c=>c.rare!=='ZR'&&c.rare!=='H');
  return c[Math.floor(Math.random()*c.length)];
}

/* ============ 卡包渲染：只显示拥有的 ============ */
function renderPacks(){
  // 经典包用之不竭：所有包抽空后静默补 10 个（不写明）
  const tot=Object.values(save.packs).reduce((a,b)=>a+(b||0),0);
  if(tot<=0){save.packs.classic=(save.packs.classic||0)+10;persist()}
  const rail=$('packRail');rail.innerHTML='';
  const owned=PACKS.filter(p=>!p.cave&&(save.packs[p.id]||0)>0);
  if(!owned.length){rail.innerHTML='<div class="emptyTip">囊中无包……<br>去「蔓市」领时间赠礼，或攒蔓购买。</div>';return}
  owned.forEach(p=>{
    const count=save.packs[p.id];
    const card=document.createElement('div');card.className='packCard free';
    card.style.setProperty('--c1',p.c1);card.style.setProperty('--c2',p.c2);
    card.innerHTML=`<div class="pv"><div class="pv-top"></div><div class="pv-seal">${p.seal}</div><div class="pv-foil"></div></div>
      <div class="packInfo"><div class="packName">${p.name}</div><div class="packSub">${p.sub}</div>
      ${qHtml(p.q)}<div class="packMeta">库存 ${count} 包 · <span class="tierStars">${packStars(p.id)}</span>品质</div></div>
      <div class="pbtnWrap"><button class="pbtn open" data-open="${p.id}">开包</button>${count>=2?`<button class="pbtn multi" data-multi="${p.id}">×${Math.min(10,count)} 连开</button>`:''}${p.id==='classic'&&count>=50?`<button class="pbtn multi" data-multi="${p.id}" data-n="50">×50 连抽</button>`:''}</div>`;
    rail.appendChild(card);
  });
  rail.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>startOpen(b.dataset.open,1));
  rail.querySelectorAll('[data-multi]').forEach(b=>b.onclick=()=>startOpen(b.dataset.multi,Math.min(parseInt(b.dataset.n||'10',10),save.packs[b.dataset.multi]||0)));
}
/* ============ v12.0 水穴·群口秘境 ============ */
const CAVE_RATE=10000;   /* 10000 蔓 = 1 杵 */
const CAVE_COST=1;       /* v12.3：1 杵 = 一包 25 连 */
const CAVE_N=25;
/* v12.7 SX 概率参数（20 万人次模拟调优）：
   常规 SX 前段单抽 .0015（UR 基础档）——每包约 3.7%；连续 15 包未出后逐包 +.0004 爬升、封顶 .005。
   实测分布：中位数 18 包、运气好 8~15 包（43% 在 15 包内）、59% 在 20 包内、95% 在 38 包内必出。
   隐藏最难卡同 H 级 .00035（H 区间 .0002~.0005 中值）。 */
const CAVE_SX_BASE=0.0015,CAVE_SX_STEP=0.0004,CAVE_SX_CAP=0.005,CAVE_SX_RAMP=15,CAVE_HID_RATE=0.00035;
/* 把 10 个常规 SX 曲目转成可开包对象（隐藏卡 sx3 不建专属包；混入 PACKS 供开包复用） */
SX_PACKS.forEach((sp,i)=>{if(sp.hidden)return;
  PACKS.push({id:'sx'+(i+1),name:sp.name,sub:sp.sub,icon:'穴',c1:sp.c1,c2:sp.c2,seal:sp.seal,
  pool:'cave',cave:true,sxIdx:i,size:1,tier:3,q:['SX','全池','25连'],desc:sp.desc})});
function cavePackById(id){return SX_PACKS.find((s,i)=>'sx'+(i+1)===id)}
function renderCave(){
  $('cavChuNum').textContent=save.chu;
  $('cavManNum').textContent=save.man;
  const can=Math.floor(save.man/CAVE_RATE);$('cavCan').textContent=can;
  $('cavEx1').disabled=can<1;$('cavExMax').disabled=can<1;
  const grid=$('cavGrid');grid.innerHTML='';
  const CN=['壹','贰','叁','肆','伍','陆','柒','捌','玖','拾','拾壹'];
  let vi=0;/* 对外序号：隐藏卡不占位，十包连续编号 */
  SX_PACKS.forEach((sp,i)=>{
    if(sp.hidden)return;
    const id='sx'+(i+1),sx=ALL.find(c=>c.key==='sx:'+id);
    const got=(save.got[sx&&sx.key]||0),ord=CN[vi++];
    /* v12.7：抽到该卡后卡包显示真实作品名（此前恒隐名）；未抽到仍保密只显示「秘境·X」 */
    const shownName=got>0?sp.name:('秘境 · '+ord);
    const div=document.createElement('div');div.className='cavPack';
    div.style.setProperty('--c1',sp.c1);div.style.setProperty('--c2',sp.c2);
    div.innerHTML='<div class="cpFoil"></div><div class="cpSx">SX</div>'+
      '<div class="cpSeal">穴</div><div class="cpNm">'+shownName+'</div><div class="cpSub">群口秘藏'+(got?' · 已得'+got:'')+'</div>'+
      '<button class="cpBtn" data-cave="'+id+'"'+(save.chu<CAVE_COST?' disabled':'')+'>'+(save.chu<CAVE_COST?'杵不足':'开包 · 1杵 / 25连')+'</button>'+
      '<div class="cpHint">藏一张 SX 群口卡 · 越抽越易出（保底）</div>';
    grid.appendChild(div);
  });
  grid.querySelectorAll('[data-cave]').forEach(b=>b.onclick=()=>caveOpen(b.dataset.cave));
}
function caveExchange(n){
  const can=Math.floor(save.man/CAVE_RATE),real=Math.min(n,can);
  if(real<1){toast('蔓不足，无法换杵');return}
  save.man-=real*CAVE_RATE;save.chu+=real;
  persist();renderLevel();renderCave();
  toast('已换 '+real+' 杵 · 消耗 '+(real*CAVE_RATE)+' 蔓');
}
$('cavEx1').onclick=()=>caveExchange(1);
$('cavExMax').onclick=()=>caveExchange(Math.floor(save.man/CAVE_RATE));
function caveOpen(id){
  if(save.chu<CAVE_COST){toast('杵不足，先去蔓市换杵');return}
  if(!confirm('确认消耗 '+CAVE_COST+' 杵开启此包（25 连抽）？\n兑换后不可退回，请斟酌。'))return;
  save.chu-=CAVE_COST;persist();renderCave();
  $('caveApp').classList.remove('on');/* 让开包弹层(50)正常显示，结果后回秘境 */
  const p=PACKS.find(x=>x.id===id);
  curPack=p;setPackSkin(p);PackTear.reset();
  $('packSeal').textContent=p.seal;
  $('opResult').classList.remove('on');$('opResultTitle').textContent='';$('gainMan').textContent='';
  $('bigCardWrap').style.display='';$('tenGrid').style.display='none';$('tenGrid').innerHTML='';$('seeAll').style.display='none';
  $('pack3d').style.animation='';stagedMode=false;curCount=1;
  $('opHint').style.display='block';$('opHint').textContent='按住卡包 · 向上撕开';
  $('opAgain').textContent='再开一包';
  $('openMask').classList.add('on');
  reveal(true);/* 25 连一次开完 */
}
$('caveEntry').onclick=()=>{renderCave();$('caveApp').classList.add('on')};
$('cavBack').onclick=()=>{$('caveApp').classList.remove('on')};

function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('on');clearTimeout(window.tt);window.tt=setTimeout(()=>t.classList.remove('on'),1800)}
function renderQuick(){$('quickBtn').textContent='⚡ 一键开包：'+(save.quick?'开':'关');$('quickBtn').classList.toggle('on',save.quick);
  $('noPhotoBtn').textContent='🖼 无照片模式：'+(save.noPhoto?'开':'关');$('noPhotoBtn').classList.toggle('on',!!save.noPhoto)}
$('quickBtn').onclick=()=>{save.quick=!save.quick;persist();renderQuick();toast(save.quick?'一键开包已开启：仅普通卡包生效':'一键开包已关闭：恢复开封动画')};
/* v9.36 性能：页面切后台时暂停所有 CSS 动画，回前台恢复——不耗电不抢帧 */
document.addEventListener('visibilitychange',()=>document.body.classList.toggle('zzz',document.hidden));
$('noPhotoBtn').onclick=()=>{
  save.noPhoto=!save.noPhoto;persist();renderQuick();
  try{if($('codexSheet').classList.contains('on'))buildGrid()}catch(e){}
  try{if($('detailSheet').classList.contains('on')&&DETAIL_CTX.length)renderDetail()}catch(e){}
  toast(save.noPhoto?'无照片模式已开启：只留老先生黑白影像，其余名帖呈现':'无照片模式已关闭：照片全部恢复');
};

/* ============ 等级与赠包 ============ */
/* 每5级：10经典+1~3特殊；每30级：+黄金卡包；平时升级不送包 */
function milestoneGifts(lv){
  const gifts={};
  if(lv%5===0){
    gifts.classic=10;
    const others=PACKS.filter(p=>!p.cave&&!['classic','golden','ten'].includes(p.id));
    const n=1+Math.floor(Math.random()*3);
    for(let i=0;i<n;i++){const e=others[Math.floor(Math.random()*others.length)];if(e.id==='women'&&Math.random()<.6){i--;continue}gifts[e.id]=(gifts[e.id]||0)+1}
  }
  if(lv%30===0)gifts.golden=(gifts.golden||0)+1;
  return gifts;
}
let deferredLevel=null;
function addExp(n,silent){
  save.exp+=n;const before=save.lv;let gained={};
  while(save.exp>=expNeed(save.lv)){save.exp-=expNeed(save.lv);save.lv++;
    const g=milestoneGifts(save.lv);
    if(Object.keys(g).length)Object.entries(g).forEach(([k,v])=>{save.packs[k]=(save.packs[k]||0)+v;gained[k]=(gained[k]||0)+v})}
  if(save.lv>before){
    if(Object.keys(gained).length){
      if(silent)deferredLevel={lv:save.lv,gifts:gained};
      else showLevelUp(save.lv,gained);
    }else if(!silent)toast('升至 '+save.lv+' 级！高稀有度几率提升');
  }
  if(!silent){persist();renderLevel();renderPacks()}
}
function flushLevel(){if(deferredLevel){showLevelUp(deferredLevel.lv,deferredLevel.gifts);deferredLevel=null}}
function renderLevel(){
  $('levelNum').textContent=save.lv+' 级';$('manNum').textContent=save.man;$('manNum2').textContent=save.man;$('manNum3').textContent=save.man;
  const bar=$('levelBar');bar.innerHTML='';const pct=save.exp/expNeed(save.lv);
  for(let i=0;i<10;i++){const cell=document.createElement('i');if(i/10<pct)cell.className='on';bar.appendChild(cell)}
}
function showLevelUp(newLv,gifts){
  $('lvBig').textContent=newLv;
  const wrap=$('lvGifts');wrap.innerHTML='';
  let delay=0,extraNames=[];
  Object.entries(gifts).forEach(([id,n])=>{
    const p=PACKS.find(x=>x.id===id);if(!p)return;
    if(id!=='classic')extraNames.push(p.name+(n>1?'×'+n:''));
    const g=document.createElement('div');g.className='giftPack';g.style.setProperty('--c1',p.c1);g.style.setProperty('--c2',p.c2);
    g.style.animationDelay=(delay+=.12)+'s';
    g.innerHTML=`<div class="gp">${p.seal}</div><div class="gn">${p.name}${n>1?' ×'+n:''}</div>`;
    wrap.appendChild(g);
  });
  $('lvUnlock').innerHTML=`师父赏包！里程碑赠礼已放入随身卡包，<br>每 15 分钟还有一份时间赠礼等着去<b>蔓市</b>领取。`;
  $('lvDialog').classList.add('on');
}
$('lvOk').onclick=()=>$('lvDialog').classList.remove('on');

/* 抽卡升级：稀有度越高升得越快 N一格 R两格 SR四格 SSR+1级 UR+3级 X+2级 ZR+5级 */
function gainExpByRarity(rare,silent){
  const lvGain={SSR:1,UR:3,X:2,ZR:5,H:8,SH:12,SX:14}[rare];
  if(lvGain){for(let i=0;i<lvGain;i++)save.exp+=expNeed(save.lv+i);addExp(0,silent)}
  else{const cells={N:1,R:2,SR:4}[rare]||1;addExp(expNeed(save.lv)*cells/10,silent)}
}

/* ============ 蔓市 ============ */
const SHOP_PRICE={classic:40,duo:60,work:55,spring:90,master:90,history:90,tianjin:70,beijing:70,region:80,shiny:220,ten:170,triple:50,quint:85,women:75,sr:280};
function rollTier(){const r=Math.random()*100;return r<40?1:r<68?2:r<85?3:r<95?4:5}
function genShop(){
  /* v12.30 锦绣SR包：市面罕见，仅 12% 批次会上架，且只占 1 格（挤掉随机一格）。 */
  const ids=PACKS.filter(p=>!p.cave&&p.id!=='classic'&&p.id!=='golden'&&p.id!=='sr').map(p=>p.id);
  for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
  const pick=ids.slice(0,3);
  if(Math.random()<.12)pick[Math.floor(Math.random()*3)]='sr';
  return pick.map(id=>({id,stock:id==='sr'?2:10,tier:id==='sr'?5:rollTier()}));
}
function ensureShop(){
  if(!save.shop||!Array.isArray(save.shop)||save.shop.length!==3){save.shop=genShop();return}
  save.shop.forEach(it=>{if(it.stock==null)it.stock=it.sold?0:10;if(it.tier==null)it.tier=rollTier()});
}
/* 开包时取品质：商店购入的按上架品质，其余（赠礼/时间包）开包瞬间随机定品质 */
function packTierOf(id){
  if(save.packTiers&&save.packTiers[id]&&save.packTiers[id].length)return save.packTiers[id].pop();
  return rollTier();
}
function packStars(id){
  const p=PACKS.find(x=>x.id===id);const base=p?p.tier||1:1;
  const arr=(save.packTiers&&save.packTiers[id])||[];
  if(!arr.length)return '★'.repeat(base);
  const mn=Math.min(...arr),mx=Math.max(...arr);
  return mn===mx?'★'.repeat(mn):'★'+mn+'~'+mx;
}
function renderShop(){
  ensureShop();const list=$('shopList');list.innerHTML='';
  save.shop.forEach(item=>{
    const p=PACKS.find(x=>x.id===item.id);if(!p)return;
    const price=SHOP_PRICE[p.id]||60;
    const stock=item.stock==null?0:item.stock;
    const sold=stock<=0,c10=price*10;
    const card=document.createElement('div');card.className='shopCard'+(sold?' sold':'');
    card.style.setProperty('--c1',p.c1);card.style.setProperty('--c2',p.c2);
    card.innerHTML=`<div class="spv">${p.seal}</div><div class="sinfo"><div class="sname">${p.name}</div>
      <div class="sdesc">${p.sub}</div><div class="sprice">蔓 ${price}/包 · <span class="tierStars">${'★'.repeat(item.tier||1)}</span> 品质 · 剩 ${stock} 包</div>${qHtml(p.q)}</div>
      <div class="sbtns"><button class="buyBtn" ${sold||save.man<price?'disabled':''}>${sold?'已售':(save.man<price?'蔓不足':'购买')}</button>
      <button class="buyBtn b10" ${sold||stock<10||save.man<c10?'disabled':''}>${stock<10?'剩'+stock:'×10 · 蔓'+c10}</button></div>`;
    card.querySelector('.buyBtn').onclick=()=>buyPack(item.id,price,1);
    card.querySelector('.b10').onclick=()=>buyPack(item.id,price,10);
    list.appendChild(card);
  });
  const allSold=save.shop.every(x=>x.stock<=0);
  $('refreshBtn').textContent=allSold?'🔄 换一批（免费）':'🔄 换一批（10 蔓）';
  $('shopBadge').textContent=save.shop.filter(x=>x.stock>0).length;
}
function buyPack(id,price,n){
  n=n||1;
  const item=save.shop.find(x=>x.id===id);if(!item||item.stock<=0)return;
  if(item.stock<n){toast('这一批只剩 '+item.stock+' 包了');return}
  const cost=price*n;
  if(save.man<cost){toast('蔓不足');return}
  save.man-=cost;item.stock-=n;save.packs[id]=(save.packs[id]||0)+n;
  if(!save.packTiers)save.packTiers={};
  save.packTiers[id]=save.packTiers[id]||[];
  for(let i=0;i<n;i++)save.packTiers[id].push(item.tier);
  persist();renderShop();renderLevel();renderPacks();
  toast(n>1?('已购入 '+n+' 包（★'+item.tier+' 品质批次）'):'购买成功！已放入随身卡包');
}
$('refreshBtn').onclick=()=>{
  const allSold=save.shop.every(x=>x.stock<=0);const cost=allSold?0:10;
  if(save.man<cost){toast('蔓不足');return}
  save.man-=cost;save.shop=genShop();persist();renderShop();renderLevel();toast('已换上一批新卡包');
};

/* ============ 卡包自选：所有普通卡包不限量供应，但价格特别贵；闪卡包/黄金包不出售 ============ */
const SELECT_PRICE={classic:300,duo:450,work:400,spring:650,master:650,history:650,tianjin:500,beijing:500,region:580,triple:360,quint:600,ten:1200,women:550,sr:1400};
const SELECT_50={classic:6000};/* v9.32 五十连：120/包，与三连/五连/十连同单价 */
const SELECT_IDS=['classic','triple','quint','ten','duo','work','spring','master','history','tianjin','beijing','region','women','sr'];
function renderSelectPacks(){
  const list=$('buyCardList');list.innerHTML='';
  SELECT_IDS.forEach(id=>{
    const p=PACKS.find(x=>x.id===id);if(!p)return;
    const price=SELECT_PRICE[id]||500;
    const el=document.createElement('div');el.className='shopCard';
    el.style.setProperty('--c1',p.c1);el.style.setProperty('--c2',p.c2);
    const size=p.size>1?` · 一次开${p.size}张`:'';
    el.innerHTML=`<div class="spv">${p.seal}</div><div class="sinfo"><div class="sname">${p.name}</div>
      <div class="sdesc">${p.sub}${size}</div><div class="sprice">蔓 ${price}/包 · 不限量</div>${qHtml(p.q)}</div>
      <div class="sbtns"><button class="buyBtn" ${save.man<price?'disabled':''}>${save.man<price?'蔓不足':'购买'}</button>
      <button class="buyBtn b10" ${save.man<price*10?'disabled':''}>×10 · 蔓${price*10}</button>${SELECT_50[id]?`<button class="buyBtn b50" style="border-color:#a63428;background:linear-gradient(180deg,#fff0d0,#f0cf9a)" ${save.man<SELECT_50[id]?'disabled':''}>×50 · 蔓${SELECT_50[id]}</button>`:''}</div>`;
    el.querySelector('.buyBtn').onclick=()=>buySelectPack(id,price,1);
    el.querySelector('.b10').onclick=()=>buySelectPack(id,price,10);
    if(SELECT_50[id])el.querySelector('.b50').onclick=()=>buySelectPack(id,SELECT_50[id]/50,50);
    list.appendChild(el);
  });
}
function buySelectPack(id,price,n){
  n=n||1;const cost=price*n;
  if(save.man<cost){toast('蔓不足');return}
  save.man-=cost;save.packs[id]=(save.packs[id]||0)+n;
  if(!save.packTiers)save.packTiers={};
  save.packTiers[id]=save.packTiers[id]||[];
  for(let i=0;i<n;i++)save.packTiers[id].push(rollTier());
  persist();renderLevel();renderPacks();renderSelectPacks();
  toast(n>1?('已购入 '+n+' 包 · 去「随身卡包」开'):'购买成功！已放入「随身卡包」');
}
$('buyCardBtn').onclick=()=>{renderSelectPacks();$('buyCardSheet').classList.add('on')};
/* ============ 拉黑管理：仅自己可见真实身份，可解除 ============ */
function renderBlackList(){
  const list=$('blList');const arr=save.blacklist||[];
  $('blStat').textContent='已拉黑 '+arr.length+' / '+BL_MAX;
  list.innerHTML='';
  if(!arr.length){list.innerHTML='<div class="aempty">没有拉黑任何人。图鉴里长按已拥有的卡可拉黑。</div>';return}
  arr.forEach(k=>{
    const c=ALL.find(x=>x.key===k);
    const nm=c?c.name:k.replace(/^(actor|duo|master):/,'');
    const el=document.createElement('div');el.className='shopCard';
    el.style.setProperty('--c1','#a06a6a');el.style.setProperty('--c2','#3e1a12');
    el.innerHTML=`<div class="spv" style="font-size:20px">🚫</div><div class="sinfo"><div class="sname">${nm}</div><div class="sdesc">${k}</div></div><div class="sbtns"><button class="buyBtn">解除拉黑</button></div>`;
    el.querySelector('.buyBtn').onclick=()=>{
      const i=save.blacklist.indexOf(k);
      if(i>=0){save.blacklist.splice(i,1);save.blkRm[k]=Date.now();persistNow()}
      renderBlackList();renderBlChip();try{buildGrid()}catch(e){}
      toast('✓ 已解除拉黑，「'+nm+'」回到卡池');
    };
    list.appendChild(el);
  });
}
$('blMgrBtn').onclick=()=>{renderBlackList();$('blackSheet').classList.add('on')};
/* v9.22 卡背：用户提供的黑褂金"相"设计图 */
const CBACK='data:image/jpeg;base64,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';

/* ============ 时间赠礼：每15分钟一份，商城领取 ============ */
const GIFT_PERIOD=15*60*1000,GIFT_CAP=8;
const SPECIAL_IDS=['duo','work','spring','master','history','tianjin','beijing','region','shiny','women'];
function ensurePending(){
  if(save.lastTimeGift==null)save.lastTimeGift=Date.now()-GIFT_PERIOD;
  const now=Date.now();
  let periods=Math.floor((now-save.lastTimeGift)/GIFT_PERIOD);
  if(periods<=0)return;
  periods=Math.min(periods,GIFT_CAP);
  save.pending=save.pending||{classic:0,packs:{}};
  save.pending.classic+=periods*5;
  for(let i=0;i<periods;i++){
    const ids=SPECIAL_IDS.slice();
    for(let j=ids.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[ids[j],ids[k]]=[ids[k],ids[j]]}
    ids.slice(0,5).forEach(id=>save.pending.packs[id]=(save.pending.packs[id]||0)+1);
  }
  save.lastTimeGift+=periods*GIFT_PERIOD;
  persist();
}
function renderGiftClaim(){
  ensurePending();const el=$('giftClaim');if(!el)return;
  const pend=save.pending;
  const hasPend=pend&&(pend.classic>0||Object.values(pend.packs||{}).some(v=>v>0));
  if(hasPend){
    let n=0;Object.values(pend.packs).forEach(v=>n+=v);
    el.innerHTML=`<div class="claimCard"><div class="cc-l">⏰ 时间赠礼待领取<br><b>经典卡包 ×${pend.classic} + 特殊卡包 ×${n}</b></div><button class="claimBtn" id="claimBtn">领取</button></div>`;
    $('claimBtn').onclick=claimGift;
  }else{
    const remain=Math.max(0,GIFT_PERIOD-(Date.now()-(save.lastTimeGift||Date.now())));
    const m=Math.floor(remain/60000),s=Math.floor(remain%60000/1000);
    el.innerHTML=`<div class="claimCard next"><div class="cc-l">⏰ 下一份时间赠礼：经典卡包×5 + 特殊卡包×5</div><b id="giftCd">${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}</b></div>`;
  }
}
function claimGift(){
  const pend=save.pending;if(!pend)return;
  save.packs.classic=(save.packs.classic||0)+pend.classic;
  Object.entries(pend.packs).forEach(([k,v])=>save.packs[k]=(save.packs[k]||0)+v);
  save.pending=null;persist();renderGiftClaim();renderPacks();toast('已领取时间赠礼，放入随身卡包！');checkAch();
}
setInterval(()=>{if($('shopSheet').classList.contains('on'))renderGiftClaim()},1000);

/* ============ v11.8 审核结果定向提醒：谁申的谁有提醒 ============
   提交时（申卡/勘误）payload 记 dev=LIN_DEV；作者审核 pass/rej 后，
   本设备进游戏调用 xs_my_review(dev) 拉自己的已审记录，弹一次性提醒。
   已读存 localStorage（按反馈 id），不弹给没提交过的人。 */
let RN_SEEN={};
try{RN_SEEN=JSON.parse(localStorage.getItem('xs_rn_seen')||'{}')||{}}catch(e){RN_SEEN={}}
function rnMarkSeen(ids){ids.forEach(id=>{if(id!=null)RN_SEEN['r'+id]=1});try{localStorage.setItem('xs_rn_seen',JSON.stringify(RN_SEEN))}catch(e){}}
const RN_KIND={add:'申卡',corr:'勘误'};
function rnText(r){
  const nm=r.n||r.target||'';
  if(r.kind==='add')return r.status==='pass'?('🎉 申卡通过！你推荐的「'+nm+'」已通过审核，将随后上新'):('🚫 申卡「'+nm+'」未通过审核');
  return r.status==='pass'?('✅ 勘误被采纳！「'+nm+'」已按你的反馈更新'):('🚫 勘误「'+nm+'」未予采纳');
}
let rnRows=[];
function renderReviewNotice(){
  const el=$('reviewNotice');if(!el)return;
  const fresh=rnRows.filter(r=>!RN_SEEN['r'+r.id]);
  if(!fresh.length){el.classList.remove('on');return}
  el.innerHTML='<div class="rnHead"><b>📬 审核结果通知'+(fresh.length>1?'<span class="rnCount">'+fresh.length+' 条</span>':'')+'</b><span class="rnX" id="rnX">×</span></div>'+
    '<div class="rnList" id="rnList">'+
    fresh.map(r=>'<div class="rnItem"><span class="rnBadge '+(r.status==='pass'?'ok':'no')+'">'+(r.status==='pass'?'通过':'驳回')+'</span>'+rnText(r)+(r.rvmsg?'<div class="rnT" style="color:#9e2b20">✍️ 作者留言：'+String(r.rvmsg).slice(0,120)+'</div>':(r.msg?'<div class="rnT">你的诉求：'+String(r.msg).slice(0,60)+'</div>':''))+'</div>').join('')+
    '</div>'+
    (fresh.length>2?'<div class="rnT" style="text-align:center;padding:4px 0 0">↓ 列表内下滑查看全部</div>':'')+
    '<button class="rnGo" id="rnGo">知道了</button>';
  el.classList.add('on');
  rnMarkSeen(fresh.map(r=>r.id));   /* 弹出即记已读，下次不再弹 */
  $('rnX').onclick=()=>el.classList.remove('on');
  $('rnGo').onclick=()=>el.classList.remove('on');
}
async function checkMyReview(){
  if(!cloud)return;
  let dev='';try{dev=(typeof LIN_DEV!=='undefined'&&LIN_DEV)||''}catch(e){}
  if(!dev)return;
  try{
    const {data,error}=await cloud.database.rpc('xs_my_review',{p_dev:dev});
    if(error)return;
    rnRows=(data||[]).map(r=>({id:r.id,kind:r.kind,target:r.target,status:r.status,n:r.n,ty:r.ty,msg:r.msg,rvmsg:r.rvmsg}));
    renderReviewNotice();
  }catch(e){}
}


/* ============ 成就系统（功簿） ============ */
const OWNED=()=>Object.keys(save.got).length;
function hasRare(r){return ALL.some(c=>c.rare===r&&(save.got[c.key]||0)>0)}
function fullRare(r){const arr=ALL.filter(c=>c.rare===r&&!EXCL_KEYS.includes(c.key));return arr.length>0&&arr.every(c=>(save.got[c.key]||0)>0)}
const ACHS=[
 {id:'first',n:'开门揖笑',d:'完成第一次抽卡',r:{man:20},c:s=>s.draws>=1},
 {id:'draw50',n:'略有小成',d:'累计抽卡50次',r:{man:100,packs:{classic:2}},c:s=>s.draws>=50},
 {id:'draw200',n:'包不离手',d:'累计抽卡200次',r:{man:300,packs:{classic:3}},c:s=>s.draws>=200},
 {id:'draw500',n:'包罗万有',d:'累计抽卡500次',r:{man:800,packs:{classic:5}},c:s=>s.draws>=500},
 {id:'own30',n:'小有收藏',d:'收录30张卡',r:{man:60},c:s=>OWNED()>=30},
 {id:'own100',n:'藏卡百张',d:'收录100张卡',r:{man:200,packs:{classic:2}},c:s=>OWNED()>=100},
 {id:'own300',n:'笑林藏家',d:'收录300张卡',r:{man:500,packs:{duo:1}},c:s=>OWNED()>=300},
 {id:'own600',n:'集卡大户',d:'收录600张卡',r:{man:1000,packs:{master:1}},c:s=>OWNED()>=600},
 {id:'own900',n:'海纳百川',d:'收录900张卡',r:{man:2000,packs:{golden:1}},c:s=>OWNED()>=900},
 {id:'firstSR',n:'初闻大名',d:'首次抽到SR',r:{man:30},c:()=>hasRare('SR')},
 {id:'firstSSR',n:'大家风范',d:'首次抽到SSR',r:{man:100},c:()=>hasRare('SSR')},
 {id:'firstUR',n:'震古炼今',d:'首次抽到UR宗师',r:{man:400,packs:{shiny:1}},c:()=>hasRare('UR')},
 {id:'firstX',n:'名票登门',d:'首次抽到X级名票',r:{man:600,packs:{shiny:1}},c:()=>hasRare('X')},
 {id:'author',n:'对不起了小紫人',d:'抽到作者卡机智的鸡翅',r:{man:500},c:()=>hasRare('ZR')},
 {id:'fullX',n:'名票全邀',d:'集齐全部X级名票',r:{man:1500},c:()=>fullRare('X')},
 {id:'fullUR',n:'宗师满堂',d:'集齐全部UR宗师卡',r:{man:3000,packs:{golden:1}},c:()=>fullRare('UR')},
 {id:'women',n:'帼字当头',d:'集齐全部女相声名家',r:{man:800,packs:{women:2}},c:()=>WOMEN.every(w=>{const i=ACTORS.findIndex(a=>a[0]===w);return i>=0&&(save.got['actor:'+w]||0)>0})},
 {id:'rich1k',n:'蔓生财源',d:'持有蔓达到1000',r:{packs:{classic:2}},c:s=>s.man>=1000},
 {id:'lv10',n:'渐入佳境',d:'达到10级',r:{man:150,packs:{classic:2}},c:s=>s.lv>=10},
 {id:'lv30',n:'三十而立',d:'达到30级',r:{man:600,packs:{golden:1}},c:s=>s.lv>=30},
 {id:'draw1000',n:'千抽无敌手',d:'累计抽卡1000次',r:{man:2000,packs:{golden:1}},c:s=>s.draws>=1000},
 {id:'own1200',n:'卡海拾贝',d:'收录1200张卡',r:{man:3000,packs:{shiny:1}},c:s=>OWNED()>=1200},
 {id:'lv50',n:'半百老艺人',d:'达到50级',r:{man:1000,packs:{golden:1}},c:s=>s.lv>=50},
 {id:'rich10k',n:'蔓贯满盈',d:'持有蔓达到10000',r:{packs:{shiny:1}},c:s=>s.man>=10000},
 {id:'master20',n:'文脉在手',d:'收录20张师徒卡',r:{man:200,packs:{master:1}},c:()=>BY_TYPE.master.filter(c=>(save.got[c.key]||0)>0).length>=20},
 {id:'duo20',n:'捧逗满堂',d:'收录20张双人卡',r:{man:200,packs:{duo:1}},c:()=>BY_TYPE.duo.filter(c=>(save.got[c.key]||0)>0).length>=20},
 {id:'work20',n:'段子百宝囊',d:'收录20张作品卡',r:{man:200,packs:{work:1}},c:()=>BY_TYPE.work.filter(c=>(save.got[c.key]||0)>0).length>=20},
 {id:'firstH',n:'天降彩蛋',d:'首次抽到隐藏变体卡',r:{man:1500,packs:{golden:1}},c:()=>hasRare('H')},
 {id:'hid3',n:'彩蛋猎人',d:'收藏3张不同的隐藏变体卡',r:{man:3000,packs:{shiny:2}},c:()=>ALL.filter(c=>c.rare==='H'&&(save.got[c.key]||0)>0).length>=3},
 {id:'fullSSR',n:'大家齐集',d:'集齐全部SSR大家卡',r:{man:2000,packs:{shiny:1}},c:()=>fullRare('SSR')},
];
function checkAch(){
  let unlocked=false;
  ACHS.forEach(a=>{
    if(save.ach[a.id])return;
    let ok=false;try{ok=a.c(save)}catch(e){}
    if(ok){
      save.ach[a.id]=true;
      if(a.r.man)save.man+=a.r.man;
      if(a.r.packs)Object.entries(a.r.packs).forEach(([k,v])=>save.packs[k]=(save.packs[k]||0)+v);
      setTimeout(()=>toast('🏆 成就「'+a.n+'」：'+(a.r.man?'蔓+'+a.r.man:'')+(a.r.packs?' 卡包+'+Object.values(a.r.packs).reduce((x,y)=>x+y,0):'')),150+Math.random()*600);
      unlocked=true;
    }
  });
  if(unlocked){persist();renderLevel();renderPacks()}
  if(synthReady()&&!save.synthSeen){save.synthSeen=true;persist();setTimeout(()=>toast('⚒ 万象已齐！翻到 UR 郭德纲 / 朱绍文的卡背开启融铸之门'),900)}
  checkWanxiang();
}
/* 集齐全部隐藏变体（H）→ 万象归春超级大弹窗，仅触发一次 */
const HID_ALL=ALL.filter(c=>c.rare==='H');
function checkWanxiang(instant){
  if(save.wx||!HID_ALL.length||!HID_ALL.every(c=>(save.got[c.key]||0)>0))return;
  save.wx=true;save.man+=8888;save.packs.golden=(save.packs.golden||0)+3;
  $('wxNames').innerHTML=HID_ALL.map(c=>'<span>'+c.name+'</span>').join('');
  renderLevel();renderPacks();persistNow();
  setTimeout(()=>$('wxDialog').classList.add('on'),instant?0:900);
}
$('wxOk').onclick=()=>$('wxDialog').classList.remove('on');
function renderAch(){
  const done=ACHS.filter(a=>save.ach[a.id]).length;
  $('achProgress').innerHTML='已成就 <b>'+done+' / '+ACHS.length+'</b> · 完成成就得蔓与卡包奖励';
  const list=$('achList');list.innerHTML='';
  ACHS.forEach(a=>{
    const ok=!!save.ach[a.id];
    const el=document.createElement('div');el.className='achRow'+(ok?' done':'');
    const rw=[];if(a.r.man)rw.push('蔓+'+a.r.man);if(a.r.packs)rw.push(Object.entries(a.r.packs).map(([k,v])=>(PACKS.find(p=>p.id===k)||{}).name+'×'+v).join(' '));
    el.innerHTML='<div class="achN">'+(ok?'✅ ':'🔒 ')+a.n+'</div><div class="achD">'+a.d+'</div><div class="achR">'+rw.join(' · ')+'</div>';
    list.appendChild(el);
  });
}
$('achBtn').onclick=()=>{renderAch();$('achSheet').classList.add('on')};

/* ============ 开包 ============ */
let curPack=null,curCount=1,revealing=false,lastCards=[],stagedMode=false,staged=[],stagedMan=0,visQ=[],visBusy=false;
const HI_RARE=['SSR','UR','X','ZR','H','SX'];
function burst(glow){
  const b=$('burstRing');b.style.setProperty('--bc',glow);b.style.display='flex';
  b.querySelectorAll('i').forEach(i=>{i.style.animation='none';void i.offsetWidth;i.style.animation=''});
  clearTimeout(window._bt);window._bt=setTimeout(()=>b.style.display='none',1200);
}
function shakeMask(){const m=$('openMask');m.classList.remove('boom');void m.offsetWidth;m.classList.add('boom');setTimeout(()=>m.classList.remove('boom'),620)}
/* v12.30 群二维码/人气图点击放大：独立轻量查看器，点图或点遮罩关闭 */
function showGroupImg(src){
  let ov=document.getElementById('grpImgViewer');
  if(!ov){ov=document.createElement('div');ov.id='grpImgViewer';ov.className='pvMask';document.body.appendChild(ov)}
  ov.innerHTML='<div class="pvBox" style="max-width:94vw"><img class="pvBig" src="'+src+'" alt="群图片"></div>';
  ov.onclick=e=>{if(e.target===ov||e.target.classList.contains('pvBox'))ov.classList.remove('on')};
  ov.classList.add('on');
}
function hiFeedback(rare,g,isNew){
  /* v12.30 特效分级：新卡=强闪+粒子+震屏（最强）；重复高稀有=中等闪+少量粒子（可见但弱于新卡）；
     规则不变——哪些卡会触发反馈仍由调用方按稀有度决定，这里只调强度。 */
  const f=$('flash');f.style.setProperty('--glow',g[0]);f.style.setProperty('--glow2',g[1]);
  f.classList.remove('go','hi','mid','soft');void f.offsetWidth;
  if(isNew){f.classList.add('hi');burst(g[0]);shakeMask()}
  else{f.classList.add('mid');burst(g[0])}/* 重复高稀有：中等闪+一圈粒子，无震屏，明显弱于新卡 */
}
function startOpen(id,n){
  const p=PACKS.find(x=>x.id===id);
  /* v12.4：群口包只能在水穴用「杵」开，禁止从普通随身/赠礼/商店路径打开 */
  if(p&&p.cave){toast('群口秘藏只能在水穴用「杵」开启');return}
  const have=save.packs[id]||0;
  if(have<=0){toast('请先获取卡包');return}
  curPack=p;
  setPackSkin(p);PackTear.reset();/* v9.31 塑料膜换肤 + 撕口复位 */
  $('packSeal').textContent=p.seal;
  $('opResult').classList.remove('on');$('opResultTitle').textContent='';$('gainMan').textContent='';
  $('bigCardWrap').style.display='';$('tenGrid').style.display='none';$('tenGrid').innerHTML='';
  $('seeAll').style.display='none';
  $('pack3d').style.animation='';
  // v9.23：所有卡包统一交互——点开一包 / ×N 连开 N 包（与普通包一致），不再逐张点
  stagedMode=false;
  curCount=Math.max(1,Math.min(n||1,have,50));
  save.packs[id]-=curCount;persist();renderPacks();
  $('opHint').style.display='block';$('opHint').textContent='按住卡包 · 向上撕开';
  $('opAgain').textContent='再开一包';
  $('openMask').classList.add('on');
  if((save.quick&&curPack.id==='classic')||curCount>1)reveal(true);
}
function tapOpen(){
  if(!stagedMode)return;
  const p=curPack;
  if((save.packs[p.id]||0)<=0){toast('这种卡包已经开完了，点「收下」结算');return}
  save.packs[p.id]--;persist();
  let c=drawCard(Object.assign({},p,{tier:packTierOf(p.id)}));
  // 第十抽固定抽到作者卡（一次性），赠 50 个经典卡包
  if(AUTHOR_CARD&&!save.author10&&save.draws===9){
    c=AUTHOR_CARD;save.author10=true;
    save.packs.classic=(save.packs.classic||0)+50;
    setTimeout(()=>toast('🎫 作者贺礼：经典卡包 ×50'),900);
  }
  c._fresh=!save.got[c.key];/* v12.29 新卡标记（入库前），用于弹窗特效分级 */
  staged.push(c);lastCards=staged.slice();
  save.got[c.key]=(save.got[c.key]||0)+1;
  const m=MAN_GAIN[c.rare]||2;stagedMan+=m;save.man+=m;
  save.draws++;gainExpByRarity(c.rare,true);
  visQ.push(c);pumpVis();
  const pk=$('pack3d');pk.classList.remove('packtap');void pk.offsetWidth;pk.classList.add('packtap');
  persist();renderLevel();renderPacks();updateStagedHint();flushLevel();
}
function pumpVis(){
  if(visBusy||!visQ.length)return;
  const c=visQ.shift();visBusy=true;
  const GLOWS={N:['#7fe0b0','#e4fbef'],R:['#5aa2ff','#d6ebff'],SR:['#a96cff','#f0dcff'],SSR:['#ffb53a','#fff2b8'],UR:['#ff9fd4','#fff6c9'],X:['#4fd8c4','#dcf8f2'],ZR:['#ffd76a','#fff6d8'],H:['#ff7a5a','#ffd8c8']};
  const g=GLOWS[c.rare]||GLOWS.N;
  hiFeedback(c.rare,g,!!c._fresh);
  const cell=document.createElement('div');cell.className='stagedCell set-'+c.rare+(HI_RARE.includes(c.rare)?' hi':'')+(brdTier(c.key)?' brd'+brdTier(c.key):'');
  cell.innerHTML=tenCardHtml(c);
  bindTap(cell,()=>showDetail(c,lastCards),()=>showDetail(c,lastCards));
  $('stagedGrid').appendChild(cell);
  $('stagedGrid').scrollTop=$('stagedGrid').scrollHeight;
  if(HI_RARE.includes(c.rare)){
    // 高稀有直接出大图，得卡的仪式感拉满
    showStagedBig(c);
    if(c.rare==='H')setTimeout(()=>showHidPop(c),650);
    setTimeout(()=>{visBusy=false;pumpVis()},250);
  }else{
    setTimeout(()=>{visBusy=false;pumpVis()},300);
  }
}
function showStagedBig(c){
  $('opResultTitle').textContent='✨ 高光时刻 · '+cardText(c).name;
  $('cardStage').className='card-stage set-'+c.rare+(c._fresh?' is-new':'');
  $('bigCardWrap').style.display='';
  $('bigCardWrap').innerHTML='';$('bigCardWrap').appendChild(makeBigCard(c));
  bindTap($('bigCardWrap'),()=>showDetail(c,lastCards),()=>showDetail(c,lastCards));
  requestAnimationFrame(()=>requestAnimationFrame(()=>$('bigCardWrap').querySelector('.card3d')?.classList.add('flip')));
  $('tenGrid').style.display='none';$('seeAll').style.display='none';
  $('gainMan').textContent=`已开 ${staged.length} 张 · 蔓 +${stagedMan}`;
  $('shareBtn').style.display='';$('opAgain').textContent='继续开包 ▶';
  $('opResult').classList.add('on');
}
function updateStagedHint(){$('stagedHint').textContent=`已开 ${staged.length} 张 · 蔓 +${stagedMan} · 点卡包继续，或收下结算`}
function finishStaged(){
  if(!stagedMode)return;
  stagedMode=false;$('stagedWrap').classList.remove('on');
  $('opResult').classList.remove('on');
  $('openMask').classList.remove('on');
  if(staged.length)toast(`共开出 ${staged.length} 张 · 蔓 +${stagedMan}`);
  checkAch();persist();renderLevel();renderPacks();
}
$('stagedDone').onclick=finishStaged;
$('opClose').onclick=$('opClose2').onclick=$('opClose3').onclick=()=>{
  if(stagedMode){finishStaged();return}
  if(!revealing){$('openMask').classList.remove('on');if(curPack&&curPack.cave){renderCave();$('caveApp').classList.add('on')}}
};
/* v9.31 塑料膜卡包：换肤 + 拖拽撕开（状态机 IDLE→ARMED→DRAGGING→SETTLE）
   规格：触发 10px / 完全撕开 140px / 阻尼 140*(1-e^(-dy/90)) / 阈值 42% /
   回弹 300ms、完成 420ms easeOutCubic；完成后派发 pack:opened 交回抽卡流程 */
function hexRgb(h){h=String(h).replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)]}
function setPackSkin(p){
  const a=hexRgb(p.c1),b=hexRgb(p.c2),pk=$('pack3d');
  pk.style.setProperty('--ink-1',a.join(','));
  pk.style.setProperty('--ink-2',b.join(','));
  pk.style.setProperty('--ink-3',b.map(v=>Math.round(v*.5)).join(','));
}
const PackTear=(function(){
  const pk=$('pack3d');
  if(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4)pk.classList.add('p-lite');
  let st='idle',sy=0,tear=0,twRaf=0,peRaf=0,pnd=null;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  function setTear(v){tear=clamp(v,0,1);pk.style.setProperty('--tear',tear.toFixed(3))}
  function stopTween(){if(twRaf){cancelAnimationFrame(twRaf);twRaf=0}}
  function tween(to,dur,done){
    stopTween();const from=tear,t0=performance.now();
    const step=t=>{const k=clamp((t-t0)/dur,0,1),e=1-Math.pow(1-k,3);setTear(from+(to-from)*e);
      if(k<1)twRaf=requestAnimationFrame(step);else{twRaf=0;done&&done()}};
    twRaf=requestAnimationFrame(step);
  }
  function reset(){stopTween();st='idle';setTear(0)}
  /* 高光/倾角跟随：rAF 节流，静态包零成本 */
  function trackPointer(ev){
    pnd=ev;if(peRaf)return;
    peRaf=requestAnimationFrame(()=>{peRaf=0;
      const r=pk.getBoundingClientRect();
      const px=clamp((pnd.clientX-r.left)/r.width,0,1),py=clamp((pnd.clientY-r.top)/r.height,0,1);
      pk.style.setProperty('--mx',(px*100).toFixed(1)+'%');
      pk.style.setProperty('--my',(py*100).toFixed(1)+'%');
      pk.style.setProperty('--tilt-y',((px-.5)*7).toFixed(2)+'deg');
      pk.style.setProperty('--tilt-x',((.5-py)*5).toFixed(2)+'deg');
    });
  }
  pk.addEventListener('pointerdown',e=>{
    if(revealing||$('opResult').classList.contains('on'))return;
    stopTween();try{pk.setPointerCapture(e.pointerId)}catch(_){}
    pk.classList.add('p-grab');st='armed';sy=e.clientY;
  });
  pk.addEventListener('pointermove',e=>{
    trackPointer(e);
    const dy=sy-e.clientY;/* 向上为正 */
    if(st==='armed'&&dy>10)st='drag';
    if(st==='drag'){
      const eased=140*(1-Math.exp(-Math.max(0,dy)/90));
      setTear(Math.max(tear,eased/140));/* 只进不退，撕了就是撕了 */
    }
  });
  pk.addEventListener('pointerup',()=>{
    pk.classList.remove('p-grab');
    if(st==='drag'){
      st='idle';
      if(tear>=.42)tween(1,420,()=>{/* 补间到 1：派发事件交回抽卡流程，本组件不做卡牌飞出 */
        pk.dispatchEvent(new CustomEvent('pack:opened',{detail:{packId:curPack&&curPack.id}}));
      });
      else tween(0,300);/* 回弹 */
      return;
    }
    st='idle';
    /* 未拖动 = 轻点：保留原点击行为 */
    if(stagedMode){tapOpen();return}
    reveal(false);
  });
  pk.addEventListener('pointercancel',()=>{pk.classList.remove('p-grab');st='idle';tween(0,300)});
  pk.addEventListener('pack:opened',()=>{
    if(stagedMode){tapOpen();tween(0,300);return}
    reveal(false);
  });
  return {reset};
})();
$('opHint').onclick=()=>{if(stagedMode){tapOpen();return}reveal(false)};
function reveal(instant){
  if(revealing||$('opResult').classList.contains('on'))return;
  revealing=true;
  $('opHint').style.display='none';
  if(instant){
    const pk=$('pack3d');pk.classList.remove('quickfx');void pk.offsetWidth;pk.classList.add('quickfx');
    setTimeout(()=>{pk.classList.remove('quickfx');doReveal()},480);
    return;
  }
  $('pack3d').style.animation='packout .5s cubic-bezier(.5,0,.9,.4) both';
  setTimeout(doReveal,520);
}
function doReveal(){
  const p=curPack,total=p.cave?CAVE_N:((p.size||1)*curCount),cards=[];
  for(let i=0;i<total;i++)cards.push(drawCard(p));
  /* v12.1 软保底：水穴包没出 SX 则累积未出次数，下包概率递增；出过（drawCard 内已清零）不重复累加 */
  if(p.cave&&!cards.some(c=>c.rare==='SX')){save.sxDry=(save.sxDry||0)+1;persist()}
  /* v12.1 水穴：25 连必有至少一张高稀有保障（不含 SX 本身），SX 概率见 drawCard 的软保底 */
  if(p.cave&&!cards.some(c=>c.rare==='SX'||c.rare==='SSR'||c.rare==='UR'||c.rare==='X'||c.rare==='ZR'||c.rare==='H')){
    const hi=ALL.filter(c=>CAVE_EXCL(c)&&['SSR','UR','X','ZR','H'].includes(c.rare));
    if(hi.length)cards[Math.floor(Math.random()*cards.length)]=hi[Math.floor(Math.random()*hi.length)];
  }
  // 第十抽固定抽到作者卡（一次性），赠 50 个经典卡包
  if(AUTHOR_CARD&&!save.author10&&save.draws<10&&save.draws+total>=10){
    const idx=9-save.draws;
    if(idx<cards.length)cards[idx]=AUTHOR_CARD;
    save.author10=true;
    save.packs.classic=(save.packs.classic||0)+50;
    setTimeout(()=>toast('🎫 作者贺礼：经典卡包 ×50'),650);
  }
  const hiList=['SR','SSR','UR','X','ZR','H'];
  if(total>1&&!cards.some(c=>hiList.includes(c.rare))){
    const hi=ALL.filter(c=>hiList.includes(c.rare));
    if(hi.length)cards[Math.floor(Math.random()*cards.length)]=hi[Math.floor(Math.random()*hi.length)];
  }
  lastCards=cards;
  // 首抽标记：入库前判断，用于显示 NEW! 角标；重复卡不再给扫光特效
  const freshSet=new Set(cards.filter(c=>!save.got[c.key]).map(c=>c.key));
  cards.forEach(c=>{c._fresh=freshSet.has(c.key)});
  // 闪光颜色随稀有度：抽到什么等级闪什么颜色的光
  const GLOWS={N:['#7fe0b0','#e4fbef'],R:['#5aa2ff','#d6ebff'],SR:['#a96cff','#f0dcff'],SSR:['#ffb53a','#fff2b8'],UR:['#ff9fd4','#fff6c9'],X:['#4fd8c4','#dcf8f2'],ZR:['#ffd76a','#fff6d8'],H:['#ff7a5a','#ffd8c8']};
  const ORD=['H','ZR','X','UR','SSR','SR','R','N'];
  const top=cards.slice().sort((a,b)=>ORD.indexOf(a.rare)-ORD.indexOf(b.rare))[0];
  const g=GLOWS[top.rare]||GLOWS.N;
  const topHi=HI_RARE.includes(top.rare);
  hiFeedback(top.rare,g,cards.some(c=>c._fresh));
  $('bigCardWrap').style.display='none';$('tenGrid').style.display='none';
  if(total===1){
    $('bigCardWrap').style.display='';
    $('opResultTitle').textContent='获得 · '+cardText(cards[0]).name;
    const stage=$('cardStage');stage.className='card-stage set-'+cards[0].rare+(cards[0]._fresh?' is-new':'');
    $('bigCardWrap').innerHTML='';$('bigCardWrap').appendChild(makeBigCard(cards[0]));
    bindTap($('bigCardWrap'),()=>showDetail(cards[0],lastCards),()=>showDetail(cards[0],lastCards));
    requestAnimationFrame(()=>requestAnimationFrame(()=>$('bigCardWrap').querySelector('.card3d')?.classList.add('flip')));
    $('shareBtn').style.display=['SR','SSR','UR','X','ZR','H'].includes(cards[0].rare)?'':'none';
  }else{
    const counts={};cards.forEach(c=>{counts[c.rare]=(counts[c.rare]||0)+1});
    const gridTitle=(curCount>1?curCount+' 连开':'十连')+' · '+Object.entries(counts).map(([k,v])=>rdisp(k)+'×'+v).join('  ')+' · 点按或长按看介绍';
    $('tenGrid').innerHTML='';
    cards.forEach((c,i)=>{const cell=document.createElement('div');cell.className='tenCell set-'+c.rare+(topHi&&c===top?' hi':'')+(' '+fxClasses(c));cell.style.animationDelay=(Math.min(i*.07,.84))+'s';cell.innerHTML=tenCardHtml(c);
      bindTap(cell,()=>showDetail(c,lastCards),()=>showDetail(c,lastCards));$('tenGrid').appendChild(cell)});
    if(topHi){
      // 高稀有先出单卡高光（方便截图），点「查看全部」再看整包
      $('bigCardWrap').style.display='';
      const stage=$('cardStage');stage.className='card-stage set-'+top.rare+(top._fresh?' is-new':'');
      $('opResultTitle').textContent='✨ 高光时刻 · '+cardText(top).name;
      $('bigCardWrap').innerHTML='';$('bigCardWrap').appendChild(makeBigCard(top));
      bindTap($('bigCardWrap'),()=>showDetail(top,lastCards),()=>showDetail(top,lastCards));
      requestAnimationFrame(()=>requestAnimationFrame(()=>$('bigCardWrap').querySelector('.card3d')?.classList.add('flip')));
      $('shareBtn').style.display='';
      $('seeAll').style.display='';$('seeAll').textContent='查看全部 '+total+' 张';
      $('seeAll').onclick=()=>{$('bigCardWrap').style.display='none';$('tenGrid').style.display='grid';$('seeAll').style.display='none';$('opResultTitle').textContent=gridTitle};
    }else{
      $('tenGrid').style.display='grid';
      $('opResultTitle').textContent=gridTitle;
      $('shareBtn').style.display='none';
    }
  }
  let gained=0;
  cards.forEach(c=>{save.got[c.key]=(save.got[c.key]||0)+1;gained+=MAN_GAIN[c.rare]||2;gainExpByRarity(c.rare,true)});
  save.man+=gained;save.draws+=total;
  // 每10抽赠一个随机卡包（赠予感）
  if(!p.cave&&save.draws%10===0&&save.draws>0){const gift=randPack();save.packs[gift.id]=(save.packs[gift.id]||0)+1;setTimeout(()=>toast('🎁 满10抽赠礼：'+gift.name+' ×1'),400)}
  persist();renderLevel();renderPacks();flushLevel();
  $('gainMan').textContent='本次 '+curCount+' 包 '+total+' 张 · 获得 蔓 +'+gained;checkAch();
  $('opResult').classList.add('on');
  revealing=false;
  /* v9.41 只在抽到「隐藏」「神卡」时请他喝茶：SSR/UR 现在常见，一抽就弹反而招人烦 */
  if(cards.some(c=>['H','SH'].includes(c.rare)))setTimeout(rwMaybePop,2600);
  const hid=cards.find(c=>c.rare==='H');
  if(hid)setTimeout(()=>showHidPop(hid),700);
}
function showHidPop(c){
  const t=cardText(c);
  $('hidName').textContent=t.name;
  $('hidDesc').textContent=t.desc||'';
  $('hidDialog').classList.add('on');
}
$('hidOk').onclick=()=>$('hidDialog').classList.remove('on');
$('opAgain').onclick=()=>{
  if(stagedMode){$('opResult').classList.remove('on');return}
  const p=curPack;
  if(p&&p.cave){$('opResult').classList.remove('on');$('openMask').classList.remove('on');renderCave();$('caveApp').classList.add('on');return}
  if(!save.packs[p.id]||save.packs[p.id]<=0){startOpen('classic',1);return}startOpen(p.id,curCount)};
$('shareBtn').onclick=()=>{
  const c=lastCards[0];if(!c)return;
  const txt='我在「笑林集卡·相声人物志」抽到了【'+c.rare+'】'+c.name+'！来试试你的手气～';
  if(navigator.share){navigator.share({title:'笑林集卡·相声人物志',text:txt,url:location.href}).catch(()=>{})}
  else if(navigator.clipboard){navigator.clipboard.writeText(txt+' '+location.href).then(()=>toast('分享文案已复制')).catch(()=>toast(txt))}
  else toast(txt);
};

/* ============ 卡片 ============ */
/* 图集：同一人物多张照片，可选封面（存 localStorage） */
function cardImgKey(c){return c.type==='actor'?c.data[6]:((c.type==='duo'||c.type==='history')&&c.data[3]?c.data[3]:null)}
let _imgRev=null;
function imgNameOf(uri){if(!_imgRev){_imgRev={};if(typeof IMG!=='undefined')for(const kk in IMG)_imgRev[IMG[kk]]=kk}return _imgRev[uri]||null}
let OVR_ALBUM={};/* 云端 photos 持久图集：卡key→[dataURI]，审查站怎么改卡数据都不会动 */
let OVR_KEYMAP={};/* v12.44 改名映射：新卡key→提交时的旧key，用于把云端图集/直发照片搬过来 */
let OVR_FULL={};/* v9.32：审查站整集发布(replace)的卡——云端图集已是完整集，不再追加内置图 */
/* v9.32 无照片模式：除老先生（清代/民国）黑白影像外，全部照片隐藏，只留文字名帖。
   审查站不受影响（仍要管理照片），所以 #admin 下自动失效。 */
function isOldMaster(c){return !!(c&&c.type==='actor'&&/清|民国/.test(String((c.data&&c.data[1])||'')))}
function noPhotoMode(){return !!(save.noPhoto&&location.hash!=='#admin')}
function albumImgs(c){
  if(noPhotoMode()&&!isOldMaster(c))return null;
  const k=cardImgKey(c);let arr=[];
  if(k&&typeof ALBUM!=='undefined'&&ALBUM){const nm=imgNameOf(k);if(nm&&ALBUM[nm])arr=ALBUM[nm].map(x=>(typeof IMG!=='undefined'&&IMG[x])?IMG[x]:'').filter(Boolean)}
  if(k&&!arr.length&&IMG_VISIBLE(k))arr=[k];/* 无相册档案时原图本身算一张（v12.3 拉黑过滤） */
  const ovr=(typeof OVR_ALBUM!=='undefined'&&OVR_ALBUM[c.key])||[];
  const direct=(typeof OVR_DIRECT!=='undefined'&&OVR_DIRECT[c.key])||[];/* v9.35 玩家直发照片 */
  /* v9.32 修复照片位移：整集发布后内置图已在云端集里，再追加会让每张内置图出现两遍、封面序号错位 */
  /* v9.35：直发照片无论是否整集发布都要并入（追加、去重） */
  if(OVR_FULL[c.key])return [...ovr,...direct].filter((x,i,a)=>IMG_VISIBLE(x)&&a.indexOf(x)===i);
  const all=[...ovr,...direct,...arr].filter((x,i,a)=>IMG_VISIBLE(x)&&a.indexOf(x)===i);/* 顺带去重 + v12.3 拉黑过滤 */
  if(all.length>1)return all;
  return all.length?all:null;
}
let _covers={};try{_covers=JSON.parse(localStorage.getItem('xs_album_cover')||'{}')||{}}catch(e){_covers={}}
function coverImg(c){
  if(noPhotoMode()&&!isOldMaster(c))return null;
  /* v12.41 根治「图鉴预览没图、点进详情才有图」：sx 群口卡的剧照走 SX_IMGS，
     详情 cardFaceHtml 有 sxPhotos 分支，但格子这里原先只认 actor/duo/history 的
     cardImgKey，对 sx 直接返回 null → 十景群口卡在图鉴里全是空白名帖。
     取法与 cardTextBase 保持一致（sxId 优先，否则 key 去前缀）。 */
  if(c.type==='sx'){
    const sid=(typeof c.sxId==='string'?c.sxId:String(c.key||'').replace(/^sx:/,''));
    const ph=(typeof SX_IMGS!=='undefined'&&SX_IMGS[sid])||[];
    return ph.find(IMG_VISIBLE)||ph[0]||null;
  }
  const ovr=(typeof OVR_ALBUM!=='undefined'&&OVR_ALBUM[c.key])||[];
  const direct=(typeof OVR_DIRECT!=='undefined'&&OVR_DIRECT[c.key])||[];
  const k=cardImgKey(c);
  if(!k)return (direct.find(IMG_VISIBLE)||ovr.find(IMG_VISIBLE)||null);
  const al=albumImgs(c);
  if(!al)return IMG_VISIBLE(k)?k:null;
  /* v9.35 设为封面玩家本机优先：本机选过的封面覆盖云端排版；否则用云端封面 */
  const cloudCover=(typeof OVR_COVER!=='undefined'&&OVR_COVER[c.key]!=null)?OVR_COVER[c.key]:null;
  const localSet=Object.prototype.hasOwnProperty.call(_covers,c.name);
  const pick=localSet?_covers[c.name]:(cloudCover!=null?cloudCover:0);
  const i=Math.min(Math.max(0,pick|0),al.length-1);return al[i]||al[0];
}
/* v12.16 卡面照片垂直焦点：作者设默认存云端(row.objPos)，玩家本地可覆盖(save.objPos[key])。
   值 0~100 = object-position 的 Y 百分比；默认 18（显上部人物脸部）。 */
function objPosOf(c){
  if(!c)return 18;
  const k=c.key;
  if(typeof save!=='undefined'&&save.objPos&&save.objPos[k]!=null)return Math.max(0,Math.min(100,+save.objPos[k]));
  if(c.objPos!=null)return Math.max(0,Math.min(100,+c.objPos));
  return 18;
}
function setObjPosLocal(c,v){
  if(!c)return;save.objPos=save.objPos||{};
  if(v==null||v===18)delete save.objPos[c.key];else save.objPos[c.key]=Math.max(0,Math.min(100,+v));
  persistNow();
}
function cardTextBase(c){
  const d=c.data;
  if(c.type==='actor')return {name:d[0],seal:d[0][0],tags:[d[1],d[3],d[4]].filter(Boolean),desc:d[5]||'',tip:'暂无影像资料 · 名帖代之',img:c._previewImg||coverImg(c)};
  if(c.type==='work')return {name:d[0],seal:d[0][0],tags:[d[1],d[2]].filter(Boolean),desc:d[3]||'',tip:'相声作品'};
  if(c.type==='spring')return {name:d[1],seal:d[1][0],tags:[d[0]+'年春晚',d[2]].filter(Boolean),desc:'央视春晚相声节目，表演者：'+d[2],tip:'春晚记忆'};
  if(c.type==='duo')return {name:d[0]+'·'+d[1],seal:d[0][0],tags:['黄金搭档',d[1]].filter(Boolean),desc:d[2]||'',tip:'暂无影像资料 · 名帖代之',img:c._previewImg||coverImg(c)};
  if(c.type==='master')return {name:d[0]+'→'+d[1],seal:d[0][0],tags:['师承',d[1]].filter(Boolean),desc:d[2]||'',tip:'师承文脉'};
  if(c.type==='history')return {name:d[1],seal:d[1][0],tags:[d[0]].filter(Boolean),desc:d[2]||'',tip:'相声史记',img:c._previewImg||coverImg(c)};
  if(c.type==='region')return {name:d[0],seal:d[0][0],tags:['地方相声',d[1]].filter(Boolean),desc:d[2]||'',tip:'四海巡礼'};
  if(c.type==='sx')return {name:d.name,seal:d.seal,tags:c.hardest?['最难抽','概率同隐藏卡','秘境隐藏']:['SX 秘境','群口十景',d.sub],desc:d.desc||'',tip:c.hardest?'十包皆有机缘 · 概率同隐藏卡 · 最难抽':'水穴群口卡',sxPhotos:(SX_IMGS[(typeof c.sxId==='string'?c.sxId:c.key.replace(/^sx:/,''))]||[])};
  return {name:c.name||'笑',seal:(c.name||'笑')[0],tags:[],desc:'',tip:'相声纪事'};
}
function cardText(c){const t=cardTextBase(c);if(c._tags&&c._tags.length)t.tags=c._tags;return t}
/* v9.23 360° 自由旋转：抽卡结果 / 详情卡均可拖拽转动，轻点仍可翻面 */
function bindCardSpin(el,base){
  if(!el||el.__spin)return;
  let ry=base||0,rx=0,dragging=false,moved=false,sx=0,sy=0,ry0=0,rx0=0;
  const apply=()=>{el.style.setProperty('--ry',ry+'deg');el.style.setProperty('--rx',rx+'deg')};
  el.addEventListener('pointerdown',e=>{
    if(e.button!=null&&e.button!==0)return;
    const cur=parseFloat(getComputedStyle(el).getPropertyValue('--ry'));
    const curx=parseFloat(getComputedStyle(el).getPropertyValue('--rx'));
    if(!isNaN(cur))ry=cur;rx=isNaN(curx)?0:curx;
    dragging=true;moved=false;sx=e.clientX;sy=e.clientY;ry0=ry;rx0=rx;
    try{el.setPointerCapture(e.pointerId)}catch(_){}
  });
  el.addEventListener('pointermove',e=>{
    if(!dragging)return;
    const dx=e.clientX-sx,dy=e.clientY-sy;
    if(Math.abs(dx)+Math.abs(dy)>5)moved=true;
    ry=ry0+dx*0.85;rx=Math.max(-34,Math.min(34,rx0-dy*0.22));apply();
  });
  const end=e=>{if(!dragging)return;dragging=false;try{el.releasePointerCapture(e.pointerId)}catch(_){}};
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
  el.addEventListener('click',e=>{if(moved){e.stopPropagation();e.preventDefault();moved=false}},true);
  el.__spin=true;
}
/* v9.26 卡背融铸入口：仅 UR 郭德纲 / 朱绍文 的卡背显示 */
function synthGateHtml(c){
  if(SYNTH_GATE_KEYS.indexOf(c.key)<0)return '';
  return '<button class="synthGate'+(synthReady()?' on':'')+'" type="button">⚒ 万象融铸 · 翻面有玄机</button>';
}
function bindSynthGate(root,c){
  if(SYNTH_GATE_KEYS.indexOf(c.key)<0)return;
  const b=root.querySelector('.synthGate');if(!b)return;
  b.addEventListener('pointerdown',e=>e.stopPropagation());
  b.addEventListener('click',e=>{e.stopPropagation();e.preventDefault();openSynthGate()});
}
function makeBigCard(c){
  const w=document.createElement('div');w.className='card3d';
  const shiny=c.shiny||c.rare==='UR'||c.rare==='SSR';
  const fx=fxClasses(c);
  const front=document.createElement('div');front.className='card-face'+(shiny?' foil':'')+(fx?' '+fx:'');
  front.innerHTML=cardFaceHtml(c);bindArtSwipe(front,c);
  const back=document.createElement('div');back.className='card-back'+(c.rare==='SH'?' gold':'');back.innerHTML='<img src="'+CBACK+'" alt="卡背">'+synthGateHtml(c)+'<div class="bkTag">'+(c.rare==='SH'?'万象神卡 · 相声江湖':'相声江湖 · 点卡翻转')+'</div>';
  w.appendChild(front);w.appendChild(back);bindCardSpin(w,180);bindSynthGate(w,c);return w;
}
/* v9.35 卡面特效：本机解锁/购买的特效（save.fx）+ 神卡默认顶级特效，统一算出 class */
let saveFx={};try{saveFx=JSON.parse(localStorage.getItem('xs_card_fx')||'{}')||{}}catch(e){}
/* v11.0 相框系统：仿 saveFx 走本机（蔓也是本地存档，框跟着存档码走，换设备不打架）。
   {cardKey:{owned:[frameId],frame:'frameId'}} · SSR+ 带照片卡才参与 3D 光栅增强 */
let saveFrame={};try{saveFrame=JSON.parse(localStorage.getItem('xs_frame_v2')||'{}')||{}}catch(e){}
function frameState(c){if(!saveFrame[c.key])saveFrame[c.key]={owned:[],frame:''};if(!Array.isArray(saveFrame[c.key].owned))saveFrame[c.key].owned=[];return saveFrame[c.key]}
function framePersist(){try{localStorage.setItem('xs_frame_v2',JSON.stringify(saveFrame))}catch(e){}}
const frameOf=c=>((saveFrame[c.key]||{}).frame||'default');
const isHoloRare=c=>['SSR','UR','SH'].indexOf(c.rare)>=0;
const FRAME_LIST=[
  {id:'gilded_vine',name:'鎏金缠枝',ico:'🌿',price:9999,desc:'金色缠枝沿四边起伏，四角缠枝花头'},
  {id:'baroque_ornate',name:'巴洛克华框',ico:'👑',price:19999,desc:'波浪卷草凸起，四角重型涡卷与珠链'},
  {id:'elegance_line',name:'典雅素框',ico:'🕊️',price:9999,desc:'极细双线、大留白，素雅小菱花'},
  {id:'ink_orchid',name:'幽兰墨韵',ico:'🖋️',price:12999,desc:'墨色细框，兰叶笔探入卡内，性冷淡留白'}
];
function fxClasses(c){
  const s=(saveFx[c.key]||{});let out=[];
  if(s.fx)out.push('fx-'+s.fx);
  if(s.tex)out.push('tex-'+s.tex);
  if(c.rare==='SH'){out.push('fx-aurora','tex-gloss');if(!out.includes('fx-flow'))out.push('fx-flow')}
  return out.join(' ');
}
/* ============ v9.35 卡面特效系统（测试服 ?beta=1 开启）============
   规则：重复卡张数达标即「解锁」某特效（免费门槛），再用蔓购买永久生效；已购特效本机生效。
   神卡 SH 自带满级特效，无需购买。 */
/* v9.37 体验服与正式服彻底隔离：仅 URL ?beta=1 / #beta 生效，不再写进存档——
   之前 save.betaFx 一旦开启就永久泄漏到正式服；现在正式服永远干净。
   入口在「玩法」面板大按钮，点了带 sharecode 跳体验服，再点跳回正式服。 */
function betaFxOn(){
  if(!XS_BETA_BUILD)return false;/* 正式服：卡面特效整体下线 */
  if((new URLSearchParams(location.search).get('beta')==='1')||location.hash==='#beta')return true;
  /* v9.38 对战测试服本身就是体验服：卡面特效直接可用，不再要求手动加 ?beta=1 */
  return /^xiangsheng-battle-test\./.test(location.hostname);
}
const fxOpen=()=>true;/* v9.40 卡面特效全服开放：纯装扮，不影响任何平衡 */
function betaUrl(on){
  const u=new URL(location.href);u.hash='';
  if(on)u.searchParams.set('beta','1');else u.searchParams.delete('beta');
  return u.toString();
}
const FX_LIST=[
  {id:'flow',name:'流光',ico:'💫',need:2,price:120},
  {id:'aurora',name:'极光',ico:'🌈',need:5,price:260},
  {id:'vivid',name:'鲜艳',ico:'🎨',need:3,price:150},
  {id:'sepia',name:'怀旧',ico:'📜',need:2,price:110},
  {id:'mono',name:'黑白',ico:'⚫',need:2,price:90},
  {id:'noir',name:'硬派',ico:'🌑',need:10,price:380},
  {id:'film',name:'胶片',ico:'🎞',need:5,price:200}
];
const TEX_LIST=[
  {id:'gloss',name:'光泽',ico:'✨',need:2,price:100},
  {id:'grain',name:'颗粒',ico:'🌾',need:2,price:100},
  {id:'none',name:'无',ico:'🚫',need:0,price:0}
];
function fxState(c){if(!saveFx[c.key])saveFx[c.key]={owned:[],fx:'',tex:''};return saveFx[c.key]}
function fxPersist(){try{localStorage.setItem('xs_card_fx',JSON.stringify(saveFx))}catch(e){}}
function fxUnlocked(c,item){return (save.got[c.key]||0)>=item.need}
function fxOwned(c,id){return (fxState(c).owned||[]).includes(id)}
let fxTab='fx';
function openFxPanel(c){
  const body=$('fxBody');
  const render=()=>{
    const s=fxState(c),fs=frameState(c);
    const isFrame=fxTab==='frame';
    let inner='';
    if(!isFrame){
      if(c.rare==='SH'){
        inner=`<div class="anote" style="margin:10px 0">✦ 万象神卡自带满级特效，无需再装扮特效</div>`;
      }else{
      const chips=FX_LIST.map(it=>{
        const unlocked=fxUnlocked(c,it),owned=fxOwned(c,it.id),active=s.fx===it.id;
        const cls=active?'fxItem on':(!owned?'fxItem lock':'fxItem');
        const priceLabel=owned?(active?'✓ 使用中':'点选装备'):(unlocked?'🪙'+it.price:'🔒 重复'+it.need+'张');
        return `<div class="${cls}" data-fx="${it.id}"><span class="fi">${it.ico}</span><span class="fn">${it.name}</span><span class="fp">${priceLabel}</span></div>`;
      }).join('');
      const texChips=TEX_LIST.map(it=>{
        const owned=it.id==='none'||fxOwned(c,it.id),active=it.id==='none'?!s.tex:s.tex===it.id;
        return `<div class="fxItem ${active?'on':(owned?'':'lock')}" data-tex="${it.id}"><span class="fi">${it.ico}</span><span class="fn">${it.name}</span><span class="fp">${it.id==='none'?'默认':(owned?'点选':'🪙'+it.price)}</span></div>`;
      }).join('');
      inner=`<div class="fxGrid">${chips}</div>
        <div class="fxSub" style="margin:4px 0 6px">质感</div>
        <div class="fxGrid">${texChips}</div>
        <div class="fxBuyRow"><button class="fxBuy" id="fxReset">还原默认特效</button></div>`;
      }
    }else{
      /* v11.0 相框：SSR+ 带照片卡才有 3D 光栅承载；4 款不规则内边框 */
      const can=isHoloRare(c)&&!!cardText(c).img;
      if(!can){
        inner=`<div class="anote" style="margin:10px 0">🖼️ 相框仅在 <b>SSR 及以上且带照片</b> 的卡上呈现 3D 光栅质感；这张卡暂无此效果。</div>`;
      }else{
        const chips=FRAME_LIST.map(it=>{
          const owned=fs.owned.indexOf(it.id)>=0,active=fs.frame===it.id;
          const cls=active?'fxItem on':(!owned?'fxItem lock':'fxItem');
          const priceLabel=owned?(active?'✓ 佩戴中':'点选佩戴'):('🪙'+it.price);
          return `<div class="${cls}" data-framebuy="${it.id}" title="${it.desc}"><span class="fi">${it.ico}</span><span class="fn">${it.name}</span><span class="fp">${priceLabel}</span></div>`;
        }).join('');
        inner=`<div class="fxSub" style="margin:2px 0 8px">相框只装扮这一张卡 · 与特效可同时佩戴 · 花蔓永久购入</div>
          <div class="fxGrid">${chips}</div>
          <div class="fxBuyRow"><button class="fxBuy" id="frameReset">${fs.frame?'取下相框（默认金框）':'当前：默认金框'}</button></div>`;
      }
    }
    body.innerHTML=`<div class="fxPanel">
      <div class="closeBtn" data-close style="position:absolute;top:10px;right:12px">×</div>
      <h2>✨ ${isFrame?'🖼️ 相框边框':'卡面特效'}</h2>
      <div class="fxTabs"><button data-tab="fx" class="${isFrame?'':'on'}">特效</button><button data-tab="frame" class="${isFrame?'on':''}">相框</button></div>
      <div class="fxSub">「${c.name}」· 已抽到 ${save.got[c.key]||0} 张 · 蔓 <b style="color:#f6d67a">${save.man|0}</b></div>
      ${inner}
    </div>`;
    body.querySelector('[data-close]').onclick=()=>$('fxSheet').classList.remove('on');
    body.querySelectorAll('[data-tab]').forEach(btn=>btn.onclick=()=>{fxTab=btn.dataset.tab;render()});
    const persistAndRefresh=()=>{fxPersist();framePersist();persist();render();try{renderDetail()}catch(e){};try{buildGrid()}catch(e){}};
    body.querySelectorAll('[data-fx]').forEach(el=>el.onclick=()=>{
      const id=el.dataset.fx,it=FX_LIST.find(x=>x.id===id);
      if(fxOwned(c,id)){s.fx=(s.fx===id?'':id);persistAndRefresh();return}
      if(!fxUnlocked(c,it)){toast('先把这张卡重复抽到 '+it.need+' 张解锁');return}
      if((save.man|0)<it.price){toast('蔓不够 · 还差 '+(it.price-(save.man|0)));return}
      if(!confirm('花 '+it.price+' 蔓购买「'+it.name+'」特效？'))return;
      save.man-=it.price;s.owned.push(id);s.fx=id;persistAndRefresh();toast('✨ 已购入「'+it.name+'」');
    });
    body.querySelectorAll('[data-tex]').forEach(el=>el.onclick=()=>{
      const id=el.dataset.tex;
      if(id==='none'){s.tex='';persistAndRefresh();return}
      const it=TEX_LIST.find(x=>x.id===id);
      if(!fxOwned(c,id)){
        if(!fxUnlocked(c,it)){toast('先把这张卡重复抽到 '+it.need+' 张解锁');return}
        if((save.man|0)<it.price){toast('蔓不够');return}
        save.man-=it.price;s.owned.push(id);persist();toast('✨ 已购入「'+it.name+'」质感');
      }
      s.tex=id;persistAndRefresh();
    });
    body.querySelectorAll('[data-framebuy]').forEach(el=>el.onclick=()=>{
      const id=el.dataset.framebuy,it=FRAME_LIST.find(x=>x.id===id);
      if(fs.owned.indexOf(id)<0){
        if((save.man|0)<it.price){toast('蔓不够 · 还差 '+(it.price-(save.man|0)));return}
        if(!confirm('花 '+it.price+' 蔓为「'+c.name+'」购入相框「'+it.name+'」？'))return;
        save.man-=it.price;fs.owned.push(id);
      }
      fs.frame=(fs.frame===id?'':id);
      persistAndRefresh();toast(fs.frame?'🖼️ 已佩戴「'+it.name+'」':'已取下相框');
    });
    if($('fxReset'))$('fxReset').onclick=()=>{s.fx='';s.tex='';persistAndRefresh();toast('已还原默认特效')};
    if($('frameReset'))$('frameReset').onclick=()=>{fs.frame='';persistAndRefresh();toast('已恢复默认金框')};
  };
  render();$('fxSheet').classList.add('on');
}
/* v12.43 演员介绍常被 3 行截断：卡面右上角加「全文」入口，点开看完整资料。
   CSS line-clamp 只截视觉，.cdesc 的 textContent 仍是全文，直接取用即可，
   不必把长文本再塞进 HTML 属性（超长属性在部分 WebView 会被截断）。 */
function descMoreHtml(desc){return String(desc||'').length>50?'<div class="descMore" data-more="1">全文 ›</div>':''}
function openFullDesc(info){
  if(!info)return;
  const name=(info.querySelector('.cname')||{}).textContent||'人物资料';
  const tags=[...info.querySelectorAll('.cmeta .chip')].map(x=>x.textContent).filter(Boolean);
  const full=(info.querySelector('.cdesc')||{}).textContent||'';
  const b=$('fullDescBody');if(!b)return;
  b.innerHTML='<div class="fdTop"><b id="fdName"></b><button class="fdClose" id="fdClose">✕ 关闭</button></div>'
    +'<div class="fdTags" id="fdTags"></div><div class="fdText" id="fdText"></div>'
    +'<div class="fdMeta">资料整理自公开资料与观众提交 · 如有错漏可在「资料勘误」反馈</div>';
  $('fdName').textContent=name;
  $('fdTags').innerHTML=tags.map(t=>'<span class="chip">'+esc(t)+'</span>').join('');
  $('fdText').textContent=full||'暂无详细资料';
  $('fdClose').onclick=e=>{e.stopPropagation();$('fullDescSheet').classList.remove('on')};
  $('fullDescSheet').classList.add('on');
}
/* 捕获阶段拦截，避免卡面翻转 / 360° 旋转手势把这次点击吃掉 */
document.addEventListener('click',e=>{
  const m=e.target&&e.target.closest&&e.target.closest('.descMore[data-more]');
  if(!m)return;
  e.preventDefault();e.stopPropagation();
  openFullDesc(m.closest('.card-info'));
},true);
function cardFaceHtml(c){
  const t=cardText(c);let art='';
  /* v12.1 SX 群口卡：整张同台剧照居中铺展（用户提供），不裁人 */
  if(c.type==='sx'&&t.sxPhotos&&t.sxPhotos.length){
    const ph=t.sxPhotos;
    art='<div class="sxStack sxScene"><img class="sxMain" src="'+ph[0]+'" alt="'+t.name+'" loading="lazy">'+
      '</div><div class="art-none" style="display:none"><div class="seal">'+t.seal+'</div><div class="vname">'+t.name+'</div><div class="none-tip">'+t.tip+'</div></div>';
    const fresh=!!c._fresh;
    return `<div class="card-art" data-frame="${frameOf(c)}" data-rare="${c.rare}" data-card="${c.key}">${art}<div class="rareChip">${rdisp(c.rare)}</div>
      ${fresh?'<div class="newTag">New！</div>':''}</div>
    <div class="card-info"><div class="cname">${t.name}</div>
      <div class="cmeta">${t.tags.map(x=>'<span class="chip">'+x+'</span>').join('')}</div>
      <div class="cdesc">${t.desc}</div>${descMoreHtml(t.desc)}<div class="watermark">仅供娱乐 · 非官方 · 图文整理自公开资料与观众上传 · 非商用 · 侵权请联系删除</div></div>
    ${fresh?'<div class="rareFx fx-SX fx-NEW"></div>':'<div class="rareFx fx-SX"></div>'}<div class="foilSkin"></div>`;
  }
  const stackPics=(typeof albumImgs==='function')?(albumImgs(c)||[]):[];
  if(t.img&&stackPics.length>1){
    /* v9.37 照片 3D 层叠：全部照片进栈（上限 6 张），bindArtSwipe 负责滑动切换与初始置顶 */
    const order=stackPics.slice(0,6);
    art=`<div class="artStack">${order.map((s)=>`<img src="${s}" alt="${t.name}" loading="lazy" onerror="this.style.display='none'">`).join('')}</div>
      <div class="artCnt">📷 1/${order.length}</div>
      <div class="art-none" style="display:none"><div class="seal">${t.seal}</div><div class="vname">${t.name}</div><div class="none-tip">${t.tip}</div></div>`;
  }else if(t.img){
    art=`<img src="${t.img}" alt="${t.name}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
      <div class="art-none" style="display:none"><div class="seal">${t.seal}</div><div class="vname">${t.name}</div><div class="none-tip">${t.tip}</div></div>`;
  }else{
    art=`<div class="art-none"><div class="seal">${t.seal}</div><div class="vname">${t.name}</div><div class="none-tip">${t.tip}</div></div>`;
  }
  const fresh=!!c._fresh;
  const _op='style="--opos:'+objPosOf(c)+'%"';
  return `<div class="card-art" ${_op} data-frame="${frameOf(c)}" data-rare="${c.rare}" data-card="${c.key}">${art}<div class="rareChip">${rdisp(c.rare)}</div>
      ${(c.shiny||c.rare==='UR')?'<div class="shinyTag">✨ 闪卡</div>':''}
      ${fresh?'<div class="newTag">New！</div>':''}</div>
    <div class="card-info"><div class="cname">${t.name}</div>
      <div class="cmeta">${t.tags.map(x=>'<span class="chip">'+x+'</span>').join('')}</div>
      <div class="cdesc">${t.desc}</div>${descMoreHtml(t.desc)}<div class="watermark">仅供娱乐 · 非官方 · 图文整理自公开资料与观众上传 · 非商用 · 侵权请联系删除</div></div>
    ${fresh?'<div class="rareFx fx-NEW'+(HI_RARE.includes(c.rare)||c.rare==='SH'?' fx-'+c.rare:'')+'"></div>':(HI_RARE.includes(c.rare)||c.rare==='SH'?`<div class="rareFx fx-${c.rare}"></div>`:'')}
    <div class="foilSkin"></div>`;
}
/* v9.37 卡面照片滑动切换：横向拖动顶层照片跟手位移，甩出后循环换张；轻点开大图。
   只接管照片区域的横向手势（stopPropagation 不干扰 360° 翻转），竖向让给页面滚动。 */
function bindArtSwipe(face,c){
  const stack=face.querySelector('.artStack');if(!stack||stack.__artswipe)return;
  stack.__artswipe=true;
  const imgs=[...stack.querySelectorAll('img')].filter(im=>im.getAttribute('src'));
  if(imgs.length<2)return;
  const al=albumImgs(c)||[];
  const cnt=face.querySelector('.artCnt');
  let top=Math.max(0,al.indexOf(cardText(c).img));if(top>=imgs.length)top=0;
  const apply=()=>{imgs.forEach((im,i)=>{const rel=(i-top+imgs.length)%imgs.length;
    im.className='st'+Math.min(rel,3);im.style.transform='';im.style.opacity='';im.style.zIndex='';im.style.transition=''})};
  apply();
  const updCnt=()=>{if(cnt)cnt.textContent='📷 '+(top+1)+'/'+imgs.length};
  updCnt();
  let drag=null,lastMoved=false;
  stack.addEventListener('pointerdown',e=>{
    drag={x0:e.clientX,t0:e.timeStamp,moved:false};
    try{stack.setPointerCapture(e.pointerId)}catch(_){}
    e.stopPropagation();
  });
  stack.addEventListener('pointermove',e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x0;
    if(Math.abs(dx)>10)drag.moved=true;
    const t=imgs[top];
    t.style.transition='none';
    t.style.transform=`translate3d(${dx*.55}px,${Math.abs(dx)*.06}px,0) rotate(${dx*.05}deg)`;
    t.style.zIndex='9';
  });
  const finish=e=>{
    if(!drag)return;const d=drag;drag=null;
    const dx=e.clientX-d.x0,dt=Math.max(1,e.timeStamp-d.t0),v=dx/dt;
    lastMoved=d.moved&&Math.abs(dx)>10;
    const t=imgs[top];
    if(d.moved&&(Math.abs(dx)>55||(Math.abs(v)>.6&&Math.abs(dx)>25))){
      const dir=dx<0?-1:1;
      t.style.transition='transform .28s ease-in,opacity .28s';
      t.style.transform=`translate3d(${dir*130}%,6px,0) rotate(${dir*14}deg)`;
      t.style.opacity='0';
      setTimeout(()=>{
        top=(top+dir+imgs.length)%imgs.length;
        apply();updCnt();
        const nt=imgs[top];
        nt.style.transition='transform .3s cubic-bezier(.2,1.3,.4,1)';
        nt.style.transform='scale(1.05)';
        setTimeout(()=>apply(),320);
      },170);
    }else apply();
  };
  stack.addEventListener('pointerup',finish);
  stack.addEventListener('pointercancel',finish);
  stack.addEventListener('click',e=>{
    e.stopPropagation();
    if(lastMoved){lastMoved=false;return}
    showPhotoViewer(al[top],c,top);
  });
}
function tenCardHtml(c){
  const t=cardText(c);let pic='';
  if(c.type==='sx'&&t.sxPhotos&&t.sxPhotos.length){pic=`<div class="sxStack sxScene"><img class="sxMain" src="${t.sxPhotos[0]}" alt="${t.name}" loading="lazy"></div>`}
  else if(t.img)pic=`<img src="${t.img}" alt="${t.name}" loading="lazy" onerror="this.style.display='none'">`;
  else pic=`<div class="art-none" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center"><div class="seal" style="font-size:24px;width:36px;height:36px">${t.seal}</div></div>`;
  return `<div class="tpic">${pic}<div class="trare">${rdisp(c.rare)}</div>${(c.shiny||c.rare==='UR')?'<div class="tfoil"></div>':''}${c._fresh?'<div class="tnew">New！</div>':''}</div><div class="tname2">${t.name}</div>`;
}

/* ============ 详情：退出键 + 左右翻卡 + 下滑关闭 ============ */
let DETAIL_CTX=[],DETAIL_IDX=0;
function showDetail(c,ctx){
  DETAIL_CTX=(ctx&&ctx.length>1)?ctx:[c];DETAIL_IDX=Math.max(0,DETAIL_CTX.findIndex(x=>x.key===c.key));
  renderDetail();
  $('detailSheet').classList.add('on');
}
/* v12.16 玩家本地调节卡面照片取景：滑块实时改 face 的 --opos，确认写本地存档 */
function openObjPosPanel(c,face){
  const mask=document.createElement('div');mask.className='cropMask';mask.style.zIndex=300;
  const start=objPosOf(c);
  mask.innerHTML=`<div class="cropBox"><div class="cropTitle">🎯 调整照片位置</div>
    <div class="anote" style="margin-bottom:8px">这张卡上半截照片显示图片的哪一段，只影响你这台手机。数值越大越靠下。</div>
    <div style="display:flex;align-items:center;gap:10px;margin:8px 4px;color:#c9b89a;font:12px var(--song)">
      <span>上</span><input type="range" id="opRange" min="0" max="100" value="${start}" style="flex:1;accent-color:#e0a544"><span>下</span>
      <b id="opVal" style="min-width:42px;text-align:right;color:#f6d67a">${start}%</b></div>
    <div class="cropBtns" style="grid-template-columns:1fr 1fr 1fr;margin-top:10px">
      <button class="abtn cropCancel" id="opReset">恢复默认</button>
      <button class="abtn cropCancel" id="opCancel">取消</button>
      <button class="abtn cropOK" id="opOk">确定</button>
    </div></div>`;
  document.body.appendChild(mask);
  const rg=$('opRange');
  const apply=v=>{
    if(face){face.style.setProperty('--opos',v+'%');const art=face.querySelector('.card-art');if(art)art.style.setProperty('--opos',v+'%')}
    $('opVal').textContent=v+'%';
  };
  rg.oninput=()=>apply(+rg.value);
  $('opCancel').onclick=()=>{apply(start);mask.remove()};
  $('opReset').onclick=()=>{setObjPosLocal(c,null);apply(18);mask.remove();try{renderDetail()}catch(e){}};
  $('opOk').onclick=()=>{setObjPosLocal(c,+rg.value);mask.remove();try{renderDetail()}catch(e){}toast('已保存这张卡的取景位置')};
}
function renderDetail(){
  const c=DETAIL_CTX[DETAIL_IDX];if(!c)return;
  const body=$('detailBody');body.innerHTML='';
  const head=document.createElement('div');head.className='dtHead';
  head.innerHTML=`<span class="dtNav">${DETAIL_CTX.length>1?(DETAIL_IDX+1)+' / '+DETAIL_CTX.length+' · 左右滑动翻卡':''}</span><button class="dtClose" id="dtClose">退 出</button>`;
  body.appendChild(head);
  const wrap=document.createElement('div');wrap.className='card-stage set-'+c.rare;wrap.style.cssText='width:220px;height:315px;position:relative;flex:none';
  const bt=brdTier(c.key);
  const flip=document.createElement('div');flip.className='dcard3d';
  const fx=fxClasses(c);
  const face=document.createElement('div');face.className='card-face'+(bt?' brd'+bt:'')+(fx?' '+fx:'');  face.style.cssText='position:absolute;inset:0;border-radius:14px;overflow:hidden;box-shadow:0 12px 30px #0005,inset 0 0 0 2px var(--edge)';
  face.innerHTML=cardFaceHtml(c);bindArtSwipe(face,c);
  const bk=document.createElement('div');bk.className='card-back dbk'+(c.rare==='SH'?' gold':'');bk.innerHTML='<img src="'+CBACK+'" alt="卡背">'+synthGateHtml(c)+'<div class="bkTag">'+(c.rare==='SH'?'万象神卡 · 相声江湖':'相声江湖 · 点卡翻转')+'</div>';
  flip.appendChild(face);flip.appendChild(bk);wrap.appendChild(flip);body.appendChild(wrap);
  /* v9.40 卡面特效入口：独立在卡下（之前塞进翻转体里被卡面盖死，等于没有），改为醒目长条按钮 */
  if(fxOpen()){
    const fxBtn=document.createElement('button');fxBtn.className='dtFxBtn2';
    const cur=fxClasses(c),now=(saveFx[c.key]||{}).fx||(saveFx[c.key]||{}).tex;
    fxBtn.innerHTML=`<span class="ic">✨</span> 卡面特效${now?' · 已装扮「'+((FX_LIST.find(x=>x.id===now)||TEX_LIST.find(x=>x.id===now)||{}).name||'')+'」':''}<span class="ar">›</span>`;
    if(!localStorage.getItem('xs_fxUsed'))fxBtn.classList.add('pulse');
    fxBtn.onclick=e=>{e.stopPropagation();localStorage.setItem('xs_fxUsed','1');openFxPanel(c)};
    body.appendChild(fxBtn);
  }
  /* v12.16 玩家本地调节卡面照片取景（只改自己手机的显示，不进云端） */
  if(coverImg(c)||albumImgs(c)){
    const posBtn=document.createElement('button');posBtn.className='dtFxBtn2';
    posBtn.innerHTML=`<span class="ic">🎯</span> 调整照片位置<span class="ar">›</span>`;
    posBtn.onclick=e=>{e.stopPropagation();openObjPosPanel(c,face)};
    body.appendChild(posBtn);
  }
  bindCardSpin(flip,0);bindSynthGate(flip,c);
  flip.onclick=()=>flip.classList.toggle('flipped');
  const gotN=save.got[c.key]||0,bn=brdNext(c.key);
  const note=document.createElement('div');note.style.cssText='text-align:center;font-size:10px;color:#9a8a72;margin-top:12px;font-family:var(--kai)';
  note.innerHTML='已抽到 '+gotN+' 次'+(bt?' · 边框「'+BRD_NAMES[bt]+'」'+(bn?' · 再集 '+bn.need+' 张升「'+bn.next+'」':' · 满阶彩虹'):' · 多余卡会自动升级边框');
  body.appendChild(note);
  /* v9.30 师承栏：actor 卡（朱绍文除外）显示全网共建师承 */
  if(c.type==='actor'&&c.key!=='actor:朱绍文'){
    body.appendChild(buildLinSlot(c));
    /* 只在云端数据真的更新时重渲染一次，否则 linLoad().then→renderDetail 会自旋死循环 */
    const _linT0=LIN_T;
    linLoad().then(()=>{if(LIN_T!==_linT0&&$('detailSheet').classList.contains('on')&&DETAIL_CTX[DETAIL_IDX]===c)renderDetail()});
  }
  /* 图集：多张照片可滑动；点开看大图，并可在弹层里设为封面 */
  const al=albumImgs(c);
  if(al){
    const strip=document.createElement('div');strip.className='albumStrip';
    const cur=coverImg(c);
    const row=document.createElement('div');row.className='albumRow';
    al.forEach((src,i)=>{
      const im=document.createElement('img');im.src=src;im.className='albumThumb'+(cur===src?' on':'');im.loading='lazy';
      im.onclick=()=>showPhotoViewer(src,c,i);
      row.appendChild(im);
    });
    strip.appendChild(row);
    const hint=document.createElement('div');hint.className='albumHint';hint.textContent='📷 图集 '+al.length+' 张 · 左右滑动查看，点开看大图并可设为封面 · 观众上传，仅供演绎';
    strip.appendChild(hint);body.appendChild(strip);
  }
  const fix=document.createElement('button');fix.className='fixBtn';fix.textContent='✍ 资料勘误 / 提交照片';
  fix.onclick=()=>{openFix(c)};
  body.appendChild(fix);
  const hint=document.createElement('div');hint.className='dtHint';hint.textContent='左右滑动翻卡 · 按住下拉关闭 · 点按空白处也可关闭';
  body.appendChild(hint);
  $('dtClose').onclick=()=>$('detailSheet').classList.remove('on');
}
/* v9.23 相册大图查看器：点开看大图 + 任意一张设为封面 */
function showPhotoViewer(src,c,i){
  let ov=document.getElementById('photoViewer');
  if(!ov){ov=document.createElement('div');ov.id='photoViewer';ov.className='pvMask';document.body.appendChild(ov)}
  ov.innerHTML='';
  const box=document.createElement('div');box.className='pvBox';
  const img=document.createElement('img');img.src=src;img.className='pvBig';img.alt=cardText(c).name;
  const bar=document.createElement('div');bar.className='pvBar';
  const set=document.createElement('button');set.className='pvBtn primary';set.textContent='⭐ 设为封面';
  set.onclick=()=>{_covers[c.name]=i;try{localStorage.setItem('xs_album_cover',JSON.stringify(_covers))}catch(e){};toast('✓ 已设为封面');ov.classList.remove('on');renderDetail()};
  const close=document.createElement('button');close.className='pvBtn';close.textContent='关闭';
  close.onclick=()=>ov.classList.remove('on');
  bar.appendChild(set);bar.appendChild(close);box.appendChild(img);box.appendChild(bar);ov.appendChild(box);
  ov.onclick=e=>{if(e.target===ov)ov.classList.remove('on')};
  ov.classList.add('on');
}
bindSwipe($('detailSheet'),{onLeft:()=>{if(DETAIL_CTX.length>1){DETAIL_IDX=(DETAIL_IDX+1)%DETAIL_CTX.length;renderDetail()}},
  onRight:()=>{if(DETAIL_CTX.length>1){DETAIL_IDX=(DETAIL_IDX-1+DETAIL_CTX.length)%DETAIL_CTX.length;renderDetail()}}});
$('detailSheet').addEventListener('click',e=>{if(e.target.id==='detailSheet')$('detailSheet').classList.remove('on')});

/* ============ v12.27 师承共创：全网共建师承总谱 ============
   数据源：xs_lineage（与无限画布同源）。所有人可查、可提交佐证材料；
   已关闭三人投票确认，所有新提交统一进入审查站师承板块人工核定。 */
const LIN_DEV=(()=>{let d='';try{d=localStorage.getItem('lin_dev_id')||''}catch(e){}
  if(!d){d='d'+Math.random().toString(36).slice(2)+Date.now().toString(36);try{localStorage.setItem('lin_dev_id',d)}catch(e){}}return d})();
const LIN_LABEL={shicheng:'师承',daila:'代拉师弟',tiaomen:'跳门',qingmen:'清门',fuzi:'父亲·家传',haiqing:'海清',bukao:'师承不可考'};
const LIN_LOCK=3,LIN_PSEUDO='haiqing';
let LIN_EDGES=[],LIN_T=0;
try{const c=JSON.parse(localStorage.getItem('xs_lin_cache')||'null');if(c&&c.d&&Date.now()-c.t<864e5){LIN_EDGES=(c.d||[]).filter(e=>e&&e.status!=='rejected');LIN_T=c.t}}catch(e){}
async function linLoad(force){
  if(!cloud)return;
  if(!force&&LIN_T&&Date.now()-LIN_T<6e4)return;
  try{
    /* v12.48 走 JSONB 全量 RPC：xs_lineage 已 1100+ 条，select('*') 会被 PostgREST 截断到 1000 行，
       最新关系在详情页永远看不到；同时统一过滤已驳回（软删除）的关系。 */
    const r=await cloud.database.rpc('xs_lin_graph_v1');
    let data=r&&!r.error?(Array.isArray(r.data)?r.data:(r.data&&r.data.data)):null;
    if(data&&data.length){
      data=data.filter(e=>e&&e.status!=='rejected');
      LIN_EDGES=data;LIN_T=Date.now();try{localStorage.setItem('xs_lin_cache',JSON.stringify({t:LIN_T,d:data}))}catch(e){}
      return;
    }
    const {data:d2,error}=await cloud.database.from('xs_lineage').select('*');
    if(!error&&d2){LIN_EDGES=d2.filter(e=>e&&e.status!=='rejected');LIN_T=Date.now();try{localStorage.setItem('xs_lin_cache',JSON.stringify({t:LIN_T,d:LIN_EDGES}))}catch(e){}}
  }catch(e){}
}
/* v12.48 跨页面师承同步：审查站/谱系页保存后，这里立即重新拉总谱并重绘当前界面 */
(function(){
  if(!window.XS_LIN_SYNC)return;
  window.XS_LIN_SYNC.listen(function(){
    LIN_T=0;
    linLoad(true).then(function(){
      try{buildGrid()}catch(e){}
      try{if(typeof renderDetail==='function'&&$('detailSheet')&&$('detailSheet').classList.contains('on')&&DETAIL_CTX.length)renderDetail()}catch(e){}
      try{if(typeof buildLinSlot==='function'&&$('codexSheet')&&$('codexSheet').classList.contains('on'))buildGrid()}catch(e){}
    });
  });
})();
function linBaseKey(c){if(c.type!=='actor')return c.key;const n=(c.key||'').split(':')[1]||'';return 'actor:'+(n.split('·')[0]||n)}
function linNameOfKey(k){const c=ALL.find(x=>x.key===k);if(c)return c.name;const n=(k||'').split(':')[1]||'';return n.split('·')[0]||k}
/* v12.9 票友（X 卡）不充当师父/父亲：其「子女」一侧的关系线一律不显示 */
/* v12.9 修复：bukao 边（伪父 __bukao__）此前漏过滤，图鉴小标会显示原文「__bukao__」；
   一并排除，不可考统一走「不可考」标识而非师父名 */
function linXParent(e){const p=ALL.find(x=>x.key===e.parent_key);return !!(p&&p.rare==='X')}
function linParentsOf(key){return LIN_EDGES.filter(e=>e.child_key===key&&e.parent_key!==LIN_PSEUDO&&e.parent_key!=='__bukao__'&&e.rel!=='fuzi'&&e.rel!=='bukao'&&!linXParent(e))
  .sort((a,b)=>((b.status==='confirmed')-(a.status==='confirmed'))||((b.yes||0)-(a.yes||0)))}
function linFathersOf(key){return LIN_EDGES.filter(e=>e.child_key===key&&e.rel==='fuzi'&&!linXParent(e))
  .sort((a,b)=>((b.status==='confirmed')-(a.status==='confirmed'))||((b.yes||0)-(a.yes||0)))}
function linHaiqingOf(key){return LIN_EDGES.find(e=>e.child_key===key&&e.parent_key===LIN_PSEUDO)}
function linEsc(s){return String(s==null?'':s).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]))}
/* ---- 详情页师承栏 ---- */
/* v12.9 票友（X 卡）不进家谱：师承栏整块不显示；柳秋行是真有师承的例外 */
const linTicket=c=>!!(c&&c.rare==='X'&&c.name!=='柳秋行');
function buildLinSlot(c){
  const el=document.createElement('div');el.className='linSlot';
  if(linTicket(c)){el.style.display='none';return el}
  const bk=linBaseKey(c);
  const all=LIN_EDGES.filter(e=>e.child_key===bk);
  const rank=e=>(e.status==='confirmed'?100:0)+(e.yes||0);
  const allP=all.filter(e=>e.parent_key!==LIN_PSEUDO&&e.rel!=='fuzi'&&e.rel!=='daila'&&e.rel!=='bukao'&&!linXParent(e)).sort((a,b)=>rank(b)-rank(a));
  const bks=all.filter(e=>e.rel==='bukao').sort((a,b)=>rank(b)-rank(a));
  const dailas=all.filter(e=>e.rel==='daila'&&!linXParent(e)).sort((a,b)=>rank(b)-rank(a));
  const fathers=all.filter(e=>e.rel==='fuzi'&&!linXParent(e)).sort((a,b)=>rank(b)-rank(a));
  const hq=all.find(e=>e.parent_key===LIN_PSEUDO)||null;
  const primary=allP[0]||null,others=allP.slice(1);
  const rl=e=>LIN_LABEL[e.rel]||'师承';
  const who=e=>e.parent_key===LIN_PSEUDO?'海清 · 无师承':linEsc(linNameOfKey(e.parent_key))+'<em class="linRel">（'+rl(e)+'）</em>';
  const stateTxt=e=>e.status==='confirmed'?'<span class="linOkT">已核定</span>':'<span class="linPend">待人工审核</span>';
  const bkLine=bks.length?`<div class="linVal"><span style="font-weight:700;color:#9aa4b8;font-family:var(--kai);margin-right:6px">📕 不可考</span><span class="linMaster">史料无载 · 暂无定论</span><span class="linTag" style="background:linear-gradient(145deg,#9aa4b8,#5c6678);color:#10151d">师承不可考</span>${stateTxt(bks[0])}</div>`:'';

  let valHtml;
  if(primary){
    valHtml=`<span class="linMaster">${linEsc(linNameOfKey(primary.parent_key))}</span>
      <span class="linTag">${rl(primary)}</span>${stateTxt(primary)}`;
  }else if(hq){
    valHtml=`<span class="linMaster">海清</span><span class="linTag" style="background:linear-gradient(145deg,#b9a1ff,#7a5cd0);color:#fff">无师承</span>${stateTxt(hq)}`;
  }else{
    valHtml=`<span class="linMaster unknown">？？？</span><span class="linPend">待考证</span>`;
  }
  /* v9.40 每类关系单独成行，名字后面永远带上「（关系种类）」，一眼看懂点的是什么 */
  const fLine=fathers.length?`<div class="linVal linFatherRow"><span style="font-weight:700;color:#c9a2ff;font-family:var(--kai);margin-right:6px">👨 父亲</span><span class="linMaster">${linEsc(linNameOfKey(fathers[0].parent_key))}</span><span class="linTag" style="background:linear-gradient(145deg,#8a6fd8,#5c3ba8);color:#fff">世家·家传</span>${stateTxt(fathers[0])}</div>`:'';
  const dLine=dailas.length?`<div class="linVal"><span style="font-weight:700;color:#7fd8f0;font-family:var(--kai);margin-right:6px">🤝 代拉</span><span class="linMaster">${linEsc(linNameOfKey(dailas[0].parent_key))}</span><span class="linTag" style="background:linear-gradient(145deg,#5ec8e8,#2a8fb0);color:#04222c">代拉师弟</span>${stateTxt(dailas[0])}</div>`:'';
  el.innerHTML=`<div class="linHead"><span>🔗 师承 · 全网共建</span><span style="font-weight:400;letter-spacing:0">佐证材料 · 人工审核</span></div>
    <div class="linVal">${valHtml}</div>
    ${fLine}${dLine}${bkLine}
    <div class="linSub">${primary&&primary.note?'📜 '+linEsc(primary.note)+'<br>':''}一人只记一位师父（已核定优先）；其他说法请提交佐证材料，由审核员人工核定。父亲＝血亲家传，不算师门；代拉＝平辈入门礼，与自有师父不冲突。</div>`;

  /* v12.27：三人投票确认已关闭。待审关系只展示状态，核定统一在审查站师承板块完成。 */
  const seen={},pendList=[];
  [...allP,...fathers,...dailas,...(hq?[hq]:[]),...(bks.length?[bks[0]]:[])].forEach(e=>{
    if(!e||e.status==='confirmed'||seen[e.id])return;
    seen[e.id]=1;pendList.push(e);
  });
  pendList.forEach(e=>{
    const vr=document.createElement('div');vr.className='linVotes';
    vr.innerHTML=`<div class="linVoteT">${who(e)} · ⏳ 待人工审核</div>`;
    el.appendChild(vr);
  });
  /* 操作 chips */
  const chips=document.createElement('div');chips.className='linChips';
  const mkChip=(txt,fn,warn)=>{const b=document.createElement('div');b.className='linChip'+(warn?' warn':'');b.textContent=txt;b.onclick=fn;chips.appendChild(b)};
  const lockedPrimary=primary&&primary.status==='confirmed';
  mkChip('✎ 修改师承',()=>{lockedPrimary?linLockHint(c,primary):linOpen('edit',c)});
  mkChip('👨 标父亲',()=>linOpen('fuzi',c));
  mkChip('🤝 代拉师弟',()=>linOpen('daila',c));
  mkChip('跳门',()=>linOpen('tiaomen',c));
  mkChip('清门',()=>linOpen('qingmen',c));
  mkChip('有争议',()=>linOpen('dispute',c));
  if(!hq)mkChip('标为海清',()=>linOpen('haiqing',c));
  mkChip('📕 师承不可考',()=>linOpen('bukao',c));
  el.appendChild(chips);
  if(lockedPrimary){
    const l=document.createElement('div');l.className='linLocked';
    l.textContent='🔒 此师承已人工核定；要修改请在上方提交佐证材料，由审查师承板块人工复核后发布。';
    el.appendChild(l);
  }
  return el;
}
function linLockHint(c,primary){
  openFix(c,'lin');
  $('fixMsg').value='【师承修改申请】'+c.name+' 现记师承：'+linNameOfKey(primary.parent_key)+'（已定格）。申请改为：';
  $('fixMsg').focus();
  toast('已填好「师承勘误」类型，请补充申请内容');
}
/* v9.38 伪造祖师拦截：东方朔是传说祖师（SH 纪念卡），张三禄只传朱绍文一人——
   其他任何「拜东方朔/张三禄为师」的提交一律拒绝，云端同步清理。 */
function linFakeMasterMsg(parentKey,childKey){
  const nm=linNameOfKey(parentKey);
  if(nm==='东方朔')return '⚠ 东方朔是西汉传说中的相声祖师（纪念卡），不能填为师父。祖师爷只是敬奉，不是拜师。';
  if(nm==='张三禄'&&childKey!=='actor:朱绍文')return '⚠ 张三禄只传了朱绍文一人——跟他攀师承没有依据。';
  return null;
}
function linVote(){
  toast('三人确认已关闭；师承申请需提交佐证材料，由审核员人工核定');
}
/* ---- 师承编辑弹层：搜索师父 → 选人 → 提交 ---- */
/* v12.31 佐证材料类型：要求明确材料种类，杜绝"就填8个字"的走过场 */
const LIN_EV_TYPES=[
  {id:'photo_bai',name:'拜师照片',needImg:true},
  {id:'photo_zu',name:'师徒合影',needImg:true},
  {id:'photo_jia',name:'家谱照片',needImg:true},
  {id:'text_detail',name:'详尽拜师信息',needImg:false},
  {id:'text_book',name:'书籍/史料出处',needImg:false},
  {id:'text_link',name:'可靠链接/访谈',needImg:false},
  {id:'other',name:'其他材料',needImg:false}
];
let linForm=null;
function linModeInfo(mode,c){
  switch(mode){
    case 'edit':return {t:'修改师承 · '+c.name,s:'搜索他的师父（拜师的先生）：搜到点选即可（没抽到也能选）。请附史料、访谈、著作或可靠链接作为佐证，提交后由审核员人工核定。',need:1};
    case 'fuzi':return {t:'标父亲 · '+c.name,s:'相声世家出身？搜索他的父亲点选即可。父亲是血亲家传，不算师父。请附家谱、回忆录或其他可靠佐证，提交后人工核定。',need:1};
    case 'daila':return {t:'代拉师弟 · '+c.name,s:'选择代拉他入门的那位师哥（代师），两人记为平辈。请附佐证材料后提交，由审核员人工核定。',need:1};
    case 'tiaomen':return {t:'跳门 · '+c.name,s:'写明之前的师父，再搜索现在的师父。请附佐证材料，提交后由审核员人工核定。',need:2};
    case 'qingmen':return {t:'清门 · '+c.name,s:'选择将他逐出师门的先生。请附佐证材料，提交后由审核员人工核定。',need:1};
    case 'dispute':return {t:'师承有争议 · '+c.name,s:'选择争议中提到的师父，写明争议理由，并附可核查的佐证材料，由审核员人工核定。',need:1};
    case 'haiqing':return {t:'标注海清 · '+c.name,s:'海清＝没有拜过师、无师承的艺人。请说明判断依据并附佐证，提交后由审核员人工核定。',need:0};
    case 'bukao':return {t:'师承不可考 · '+c.name,s:'史料确实查不到他拜过谁、专家之间也没定论。请说明已核查的资料范围，提交后由审核员人工核定。',need:0};
  }
}
function linOpen(mode,c){
  linForm={mode,c,sel:[null,null],q:['',''],evidence:'',evType:'',evImg:''};
  renderLinForm();
  $('linMask').classList.add('on');
}
function renderLinForm(){
  const {mode,c}=linForm,info=linModeInfo(mode,c);
  const panel=$('linPanel');panel.innerHTML='';
  panel.innerHTML=`<h2 class="linTitle">${linEsc(info.t)}</h2><div class="linSubT">${linEsc(info.s)}</div>`;
  if(info.need===0){
    panel.innerHTML+=`<button class="linGo" id="linGo">确认 · 标为海清</button>`;
  }else{
    for(let i=0;i<info.need;i++){
      if(mode==='tiaomen'&&i===0){
        panel.innerHTML+=`<div class="linLabel">之前的师父（直接填名字，不一定在卡池）</div>
          <input class="linSearch" data-f="0" placeholder="如：某某先生" value="${linEsc(linForm.q[0])}">`;
        continue;
      }
      const label=i===0?'这位的师父 / 相关人':'现在的师父（搜索卡池）';
      panel.innerHTML+=`<div class="linLabel">${label}</div>
        <input class="linSearch" data-f="${i}" placeholder="搜索卡池里的名字…" value="${linEsc(linForm.q[i])}">
        <div class="linGrid" data-g="${i}"></div>
        <div class="linMiss" data-m="${i}"></div>`;
    }
    if(mode==='dispute'){
      panel.innerHTML+=`<div class="linLabel">争议理由（必填）</div><textarea class="linArea" id="linReason" placeholder="如：史料对其师承记载不一，一说A一说B…"></textarea>`;
    }
  }
  /* v12.31 佐证材料严谨化：先选材料类型，照片类必须上传图片，再写明出处 */
  panel.innerHTML+=`<div class="linLabel">佐证类型（必选）</div>`+
    `<div class="linEvTypes" id="linEvTypes">`+LIN_EV_TYPES.map(t=>`<button type="button" class="linEvType${linForm.evType===t.id?' on':''}" data-ev="${t.id}">${t.name}</button>`).join('')+`</div>`+
    `<div class="linEvNeed" id="linEvNeed"></div>`+
    `<div class="linLabel">佐证说明（必填，写清出处 / 页码 / 来源）</div><textarea class="linArea" id="linEvidence" placeholder="请写清资料名称、作者、出处、页码或可靠链接，至少 8 个字；多位师父的关系请分别说明"></textarea>`+
    `<label class="linPicBtn">📷 上传佐证照片${linForm.evImg?'（已选，可重选）':''}<input type="file" id="linEvFile" accept="image/*" hidden></label>`+
    (linForm.evImg?`<img id="linEvPrev" src="${linForm.evImg}" alt="佐证预览">`:'')+
    `<button class="linGo" id="linGo">提交人工审核</button>`;
  panel.innerHTML+=`<button class="linCancel" id="linCancel">取消</button>`;
  const ev=$('linEvidence');if(ev){ev.value=linForm.evidence||'';ev.oninput=()=>{linForm.evidence=ev.value}}
  const evBox=$('linEvTypes');
  if(evBox)evBox.querySelectorAll('[data-ev]').forEach(b=>b.onclick=()=>{
    linForm.evType=b.dataset.ev;
    evBox.querySelectorAll('[data-ev]').forEach(x=>x.classList.toggle('on',x===b));
    const t=LIN_EV_TYPES.find(x=>x.id===linForm.evType);
    const nd=$('linEvNeed');if(nd)nd.textContent=t&&t.needImg?'⚠ 该类材料必须上传一张佐证照片':'请务必写明可核查的出处，空泛描述不予通过';
  });
  const evFile=$('linEvFile');
  if(evFile)evFile.onchange=e=>{
    const f=e.target.files&&e.target.files[0];if(!f)return;
    if(typeof openCrop==='function')openCrop(f,data=>{linForm.evImg=data;const p=$('linEvPrev');if(p){p.src=data;p.style.display='block'}else panel.insertAdjacentHTML('beforeend','<img id="linEvPrev" src="'+data+'" alt="佐证预览">');toast('佐证照片已压缩就绪')},'裁剪佐证照片 · 保留关键信息');
    else{const rd=new FileReader();rd.onload=()=>{linForm.evImg=rd.result;toast('佐证照片已就绪')};rd.readAsDataURL(f)}
  };
  panel.querySelectorAll('.linSearch').forEach(inp=>{
    inp.oninput=()=>{linForm.q[+inp.dataset.f]=inp.value;renderLinGrid(+inp.dataset.f)};
    renderLinGrid(+inp.dataset.f);
  });
  const go=$('linGo');if(go)go.onclick=linSubmit;
  $('linCancel').onclick=()=>$('linMask').classList.remove('on');
}
function renderLinGrid(f){
  const {mode,c}=linForm,q=(linForm.q[f]||'').trim();
  const grid=$('linPanel').querySelector(`[data-g="${f}"]`),miss=$('linPanel').querySelector(`[data-m="${f}"]`);
  if(!grid||!miss)return;/* 跳门字段0是自由文本，无搜索网格 */
  grid.innerHTML='';miss.innerHTML='';
  if(!q){miss.innerHTML='<span style="color:#9a8a6a">输入名字开始搜索（至少 1 个字）</span>';return}
  const base=linBaseKey(c);
  const list=ALL.filter(x=>x.type==='actor'&&x.name.includes(q)&&x.key!==base&&x.name!==c.name).slice(0,24);
  if(list.length){
    list.forEach(x=>{
      const d=document.createElement('div');d.className='linPick'+(linForm.sel[f]===x.key?' on':'');
      const img=coverImg(x);
      d.innerHTML=`${img?`<img src="${img}" loading="lazy">`:''}<div class="pn">${linEsc(x.name)}</div><div class="own${save.got[x.key]?'':' no'}">${save.got[x.key]?'已拥有':'未抽到'}</div>`;
      d.onclick=()=>{linForm.sel[f]=x.key;renderLinForm();};
      grid.appendChild(d);
    });
  }else{
    miss.innerHTML=`卡池里没有「${linEsc(q)}」——说明这位还没被收录。<button class="linChip warn" id="linToAdd" style="margin-top:6px">📮 去申卡把他加进来</button>`;
    const t=$('linToAdd');if(t)t.onclick=()=>{$('linMask').classList.remove('on');openAddSheet({n:q})};
  }
}
async function linSubmit(){
  const {mode,c}=linForm,bk=linBaseKey(c);
  const info=linModeInfo(mode,c);
  if(!cloud){toast('云端未连接');return}
  const evidence=(linForm.evidence||((document.getElementById('linEvidence')||{}).value)||'').trim();
  /* v12.31 严谨校验：类型必选、说明≥8字、照片类必须传图 */
  const evType=LIN_EV_TYPES.find(x=>x.id===linForm.evType);
  if(!evType){toast('请先选择佐证材料类型');return}
  if(evidence.length<8){toast('请写明佐证出处：资料名称、作者、页码或可靠链接，至少 8 个字');return}
  if(evType.needImg&&!linForm.evImg){toast('「'+evType.name+'」必须上传一张佐证照片');return}
  let p_parent='',p_rel='shicheng',p_note='';
  if(mode==='haiqing'){p_parent=LIN_PSEUDO;p_rel='haiqing';p_note='海清·无师承';}
  else if(mode==='bukao'){p_parent='__bukao__';p_rel='bukao';p_note='师承不可考·史料无载';}
  else{
    const sel=mode==='tiaomen'?linForm.sel[1]:linForm.sel[0];
    if(!sel){toast(mode==='tiaomen'?'请搜索并点选「现在的师父」':'请先搜索并点选一位');return}
    /* v9.38 禁止瞎攀祖师：东方朔（任何情况）/张三禄（仅朱绍文可记）不可填为师父 */
    const gmsg=linFakeMasterMsg(sel,bk);
    if(gmsg){toast(gmsg);return}
    /* v9.36 父亲 ≠ 师父：同一个人不能既是父亲又是师父 */
    if(mode==='fuzi'){
      const master=linParentsOf(bk)[0];
      if(master&&master.parent_key===sel){toast('⚠ 父亲和师父不能是同一个人——他是拜师的先生就记「修改师承」，是血亲父亲才标这里');return}
      const dup=linFathersOf(bk)[0];
      if(dup&&dup.parent_key===sel){toast('这位父亲已经有人标过了');return}
    }
    if(mode==='edit'||mode==='daila'||mode==='tiaomen'||mode==='qingmen'){
      const father=linFathersOf(bk)[0];
      if(father&&father.parent_key===sel){toast('⚠ 他已经是这个人标过的父亲——父亲不是师父，请另选拜师的先生');return}
    }
    p_parent=sel;
    if(mode==='fuzi'){p_rel='fuzi';p_note='父亲·世家家传（血亲，非师门）';}
    else if(mode==='edit'){
      const cur=linParentsOf(bk)[0];
      p_note=cur?'纠错：原记「'+linNameOfKey(cur.parent_key)+'」':'补充师承';
    }else if(mode==='daila'){p_rel='daila';p_note='代拉师弟：由 '+linNameOfKey(sel)+' 代拉';}
    else if(mode==='tiaomen'){
      const prev=(linForm.q[0]||'').trim();
      if(!prev){toast('请填写之前的师父');return}
      p_rel='tiaomen';p_note='由「'+prev+'」门下跳至「'+linNameOfKey(sel)+'」门下';
    }
    else if(mode==='qingmen'){p_rel='qingmen';p_note='清门：'+linNameOfKey(sel)+' 逐出师门';}
    else if(mode==='dispute'){
      const rs=$('linReason')?$('linReason').value.trim():'';
      if(!rs){toast('请填写争议理由');return}
      p_note='【争议】'+rs;
    }
  }
  /* 结构化佐证：EVJSON 标记包裹 {type,text,img}，审核端渲染为「类型徽章+出处+照片」 */
  const evJson=JSON.stringify({t:evType.name,d:evidence.slice(0,1200),img:linForm.evImg||''});
  p_note='EVJSON:'+evJson+'｜'+p_note;
  try{
    const {data,error}=await cloud.database.rpc('xs_lin_add_v2',{p_parent,p_child:bk,p_rel,p_owner:LIN_DEV,p_note});
    if(error)throw error;
    if(!data||!data.ok){toast(data&&data.msg==='dup'?'这条关系已经有人提交过了':'提交未成功');return}
    toast('✅ 已提交！请等待审核员核对佐证材料并人工核定');
    $('linMask').classList.remove('on');
    await linLoad(true);
    if($('detailSheet').classList.contains('on'))renderDetail();
    if(window.XS_LIN_SYNC)XS_LIN_SYNC.notify('index-submit');
  }catch(e){toast('提交失败：'+((e&&e.message)||'网络异常'))}
}
/* 弹层骨架（一次性注入 body） */
(function linBoot(){
  const m=document.createElement('div');m.id='linMask';m.className='linMask';
  m.innerHTML='<div class="linPanel" id="linPanel"></div>';
  m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('on')});
  document.body.appendChild(m);
})();

/* ============ 勘误 ============ */
const FIX_TYPES=[['data','资料错误'],['lin','师承勘误'],['rare','评级建议'],['photo','提交照片'],['del','删除卡面'],['other','其他']];
let fixState={type:'data',rare:'SR',card:null,img:null};
function openFix(c,presetType){
  fixState={type:presetType||'data',rare:'SR',card:c,img:null};
  /* v11.7b 脏卡 name 兜底：个别审核搭档卡缺 name 字段，避免显示 undefined / 提交异常 */
  if(typeof c.name!=='string'||!c.name)c.name=(Array.isArray(c.data)?[c.data[0],c.data[1]].filter(Boolean).join('·'):'')||(c.key||'').replace(/^[^:]+:/,'')||'未命名';
  $('fixTarget').textContent='关于：'+c.name+'（'+c.rare+'）';
  const tr=$('fixTypes');tr.innerHTML='';
  FIX_TYPES.forEach(([k,label])=>{const chip=document.createElement('div');chip.className='fchip'+(k===fixState.type?' on':'');chip.textContent=label;
    chip.onclick=()=>{fixState.type=k;tr.querySelectorAll('.fchip').forEach(x=>x.classList.remove('on'));chip.classList.add('on');
      $('fixRareRow').classList.toggle('on',k==='rare');$('fixMsg').placeholder=k==='photo'?'可简单说明照片来源或拍摄背景':k==='del'?'删除理由（必填）：请说明为什么该卡面不该收录，如查无此人/重复收录/信息严重错误':k==='lin'?'请写清师承问题：他是谁的徒弟、师承哪一门，父亲另用详情页「👨 标父亲」标注':'请描述具体问题，如年代、师承、所属团体、代表作品等'};
    tr.appendChild(chip)});
  const rr=$('fixRareChips');rr.innerHTML='';
  ['N','R','SR','SSR','UR','X','H'].forEach(r=>{const chip=document.createElement('div');chip.className='fchip'+(r===fixState.rare?' on':'');chip.textContent=rdisp(r);
    chip.onclick=()=>{fixState.rare=r;rr.querySelectorAll('.fchip').forEach(x=>x.classList.remove('on'));chip.classList.add('on')};rr.appendChild(chip)});
  $('fixRareRow').classList.toggle('on',fixState.type==='rare');
  $('fixMsg').value='';$('fixContact').value='';$('fixPrev').style.display='none';$('fixFile').value='';
  sheetErr('fixErr','');
  if(fixState.type==='lin')$('fixMsg').placeholder='请写清师承问题：他是谁的徒弟、师承哪一门，父亲另用详情页「👨 标父亲」标注';
  $('detailSheet').classList.remove('on');
  $('fixSheet').classList.add('on');
}
/* v9.41 上传照片先排版：固定 3:4.2（卡面比例）取景框，拖动 + 缩放，确定后直接烤成 JPEG。
   以前一律 drawImage 铺满再 object-fit:cover 硬裁，人像经常被砍掉半边脸。 */
function openCrop(file,cb,tip){
  if(!file)return;
  /* v12.3：入参可直接是 dataURI 字符串（审查站对已有照片重新构图），也可以是上传的 File */
  const run=(src)=>{
    const img=new Image();
    img.onload=()=>{
      const mask=document.createElement('div');mask.className='cropMask';
      mask.innerHTML=`<div class="cropBox">
        <div class="cropTitle">${tip||'调整构图'}</div>
        <div class="cropStage" id="cropStage"><img id="cropImg" src="${rd.result}" alt=""><div class="cropGrid"></div></div>
        <div class="cropHint">拖动照片摆正人像 · 滑杆或双指缩放 · 框内即卡面最终效果</div>
        <div class="cropRange"><span>缩放</span><input type="range" id="cropZoom" min="100" max="260" step="1" value="100"><b id="cropZv">100%</b></div>
        <div class="cropBtns"><button class="cropCancel" id="cropCancel">取消</button><button class="cropOK" id="cropOK">用这张</button></div>
      </div>`;
      document.body.appendChild(mask);
      const stage=mask.querySelector('#cropStage'),im=mask.querySelector('#cropImg'),
            zr=mask.querySelector('#cropZoom'),zv=mask.querySelector('#cropZv');
      let bw=stage.clientWidth||300,bh=stage.clientHeight||420,z=1,dx=0,dy=0;
      const base=Math.max(bw/img.width,bh/img.height);
      const clamp=()=>{
        const s=base*z,mx=Math.max(0,(img.width*s-bw)/2),my=Math.max(0,(img.height*s-bh)/2);
        dx=Math.max(-mx,Math.min(mx,dx));dy=Math.max(-my,Math.min(my,dy));
      };
      const paint=()=>{const s=base*z;
        im.style.width=(img.width*s)+'px';im.style.height=(img.height*s)+'px';
        im.style.transform=`translate(-50%,-50%) translate(${dx}px,${dy}px)`;};
      const fit=()=>{bw=stage.clientWidth||bw;bh=stage.clientHeight||bh;clamp();paint()};
      requestAnimationFrame(fit);
      let drag=null;
      stage.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,dx:dx,dy:dy};try{stage.setPointerCapture(e.pointerId)}catch(_){}});
      stage.addEventListener('pointermove',e=>{if(!drag)return;dx=drag.dx+(e.clientX-drag.x);dy=drag.dy+(e.clientY-drag.y);clamp();paint()});
      stage.addEventListener('pointerup',()=>{drag=null});
      stage.addEventListener('pointercancel',()=>{drag=null});
      let pinch=null;
      stage.addEventListener('touchmove',e=>{
        if(e.touches.length!==2)return;e.preventDefault();
        const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
        if(!pinch){pinch={d:d,z:z};return}
        z=Math.max(1,Math.min(2.6,pinch.z*(d/pinch.d)));
        zr.value=Math.round(z*100);zv.textContent=Math.round(z*100)+'%';clamp();paint();
      },{passive:false});
      stage.addEventListener('touchend',()=>{pinch=null});
      zr.oninput=()=>{z=Math.max(1,parseInt(zr.value,10)/100);zv.textContent=Math.round(z*100)+'%';clamp();paint()};
        mask.querySelector('#cropCancel').onclick=()=>{mask.remove();toast('已取消，未添加照片')};
      mask.querySelector('#cropOK').onclick=()=>{
        /* v12.8 自适应压缩：600×840 q0.8 太大时逐档降到 ~150KB 内（部分玩家反馈照片一直传不上去，
           收紧体积既提速又稳）；三档肉眼几乎无差 */
        const enc=(W,H,q)=>{
          const f=W/bw,s=base*z*f;
          const cv=document.createElement('canvas');cv.width=W;cv.height=H;
          const ctx=cv.getContext('2d');
          ctx.fillStyle='#0b1220';ctx.fillRect(0,0,W,H);
          ctx.drawImage(img,W/2+dx*f-(img.width*s)/2,H/2+dy*f-(img.height*s)/2,img.width*s,img.height*s);
          return cv.toDataURL('image/jpeg',q);
        };
        let d=enc(600,840,.8);
        if(d.length>170*1024)d=enc(520,728,.62);
        if(d.length>170*1024)d=enc(440,616,.5);
        mask.remove();
        cb(d);
      };
    };
    img.onerror=()=>toast('这张图读不出来（可能是 iPhone 原图 HEIC 格式）· 请先截图保存，再选截图上传');
    img.src=src;
  };
  if(typeof file==='string'){run(file);return}
  if(file.size>8*1024*1024){toast('照片太大，请小于 8MB');return}
  const rd=new FileReader();
  rd.onload=()=>run(rd.result);
  rd.readAsDataURL(file);
}
$('fixFile').onchange=e=>{
  const file=e.target.files&&e.target.files[0];if(!file)return;
  window._fixFile=file;
  openCrop(file,data=>{fixState.img=data;$('fixPrev').src=data;$('fixPrev').style.display='block';toast('构图已应用')},'调整构图 · 勘误附图');
};
/* v12.8 勘误提交加固：旧版无防重入守卫、无禁用态——玩家点一下发一次请求，
   没有明确反馈就连点（云端实锤：3 秒连发 9 条同一勘误）。现加守卫 + 提交中态 + 成功必弹确认框。 */
let fixBusy=false;
$('fixSubmit').onclick=async()=>{
  if(fixBusy)return;
  const _btn=$('fixSubmit'),_orig=_btn.textContent;
  const err=m=>{toast(m);sheetErr('fixErr',m)};
  const msg=$('fixMsg').value.trim(),contact=$('fixContact').value.trim();
  if(fixState.type==='del'&&!msg){err('删除卡面必须填写理由');return}
  if(fixState.type==='del'&&msg.length<10){err('删除理由请写详细一点（至少10字），方便作者判断');return}
  if(!msg&&!fixState.img){err('请填写问题或附上照片');return}
  const payload={v:1,t:fixState.card.key,n:fixState.card.name,ty:fixState.type,cur:fixState.card.rare,dev:(typeof LIN_DEV!=='undefined'?LIN_DEV:'')};
  if(fixState.type==='rare')payload.to=fixState.rare;
  if(msg)payload.msg=msg;
  if(contact)payload.ct=contact;
  if(fixState.img)payload.img=fixState.img;
  const code='XSQW1:'+btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  const outbox=()=>{try{localStorage.setItem('xs_fix_outbox',JSON.stringify((JSON.parse(localStorage.getItem('xs_fix_outbox')||'[]')).concat([{t:Date.now(),n:payload.n,code:code.slice(0,80)+'…'}])))}catch(e){}};
  /* v12.53 照片待传队列：cloud=null 时把照片完整存本机，联网后自动补传。
     旧逻辑两路都失败却谎报「已送作者审核台，不丢」，而 outbox 只存了 code 前 80 字、
     没存 img —— 照片其实彻底丢了。这里改成真存图 + 真补传，文案不再骗人。 */
  const queuedPhoto=fixState.img?queuePhoto(fixState.card.key,fixState.card.name,fixState.img,msg):false;
  /* v9.35 照片全站直发：有照片就先直写图集全站立即生效，再照常投递勘误流水 */
  const direct=async()=>{
    if(fixState.img){
      const err=await directPhotoUpload(fixState.card.key,fixState.card.name,fixState.img,msg);
      if(!err){try{OVR_ON=false;await loadOverrides()}catch(e){}return ''}
      return err;
    }
    return '';
  };
  fixBusy=true;_btn.disabled=true;_btn.textContent='提交中…';
  /* v12.16 照片直发不进审核台：纯上传照片（ty=photo 且没写文字问题）只写 status=pass 的直发图，
     不再写 pending 勘误——作者审核台不再收到这类"传照片"通知，玩家上传即全站可见（约1秒）。
     只有真正带文字勘误/改级/删除/谱系等问题才进审核台。照片仍可被作者全站下架（拉黑 hash）。 */
  const photoOnly=fixState.type==='photo'&&!msg;
  try{
    let photoErr='';
    if(photoOnly){
      /* 纯照片：只直发，不投递 pending 勘误 */
      photoErr=await direct();
      outbox();
    }else{
      await cloudInsert('corr',fixState.card.key,payload);
      outbox();
      photoErr=await direct();
    }
    $('fixSheet').classList.remove('on');
    if(photoOnly&&!photoErr){
      showDone('照片已全站上线','全站玩家约1秒后即可看到 · 无需审核 · 作者仍可下架');
      try{renderDetail()}catch(e){}
    }else if(photoOnly&&photoErr){
      /* v12.53 根因修复：旧文案谎称「已送作者审核台、不丢」，但人工通道 cloudInsert 也因
         !cloud 抛错，outbox 又只存 code 前 80 字没存 img —— 照片实际彻底丢了。
         现在改为：照片完整存本机待传队列，联网后自动补传；如实说明，不再骗人。 */
      const why=esc(String(photoErr||'').slice(0,80));
      showDone(queuedPhoto?'照片已存本机 · 联网后自动上传':'照片上传失败',
        (why?why+'<br>':'')+(queuedPhoto
          ?'当前未连上云端，照片已完整保存在本机，联网后会自动补传到全站，不会丢。'
          :'当前未连上云端，本机存储也失败，请检查浏览器存储权限后重试。'));
    }else if(fixState.img&&!photoErr){
      showDone('照片已全站上线','全站玩家打开这张卡即可看到 · 作者审核后可下架');
      try{renderDetail()}catch(e){}
    }else if(fixState.img&&photoErr){
      showDone(queuedPhoto?'勘误已送达 · 照片待联网上传':'勘误已送达 · 照片上传失败',
        esc(photoErr)+'<br>'+(queuedPhoto
          ?'文字勘误已送达作者审核台；照片已存本机，联网后自动补传，不丢。'
          :'文字勘误已送达；照片未能保存，请检查网络后重新上传照片。'));
    }else{
      showDone('勘误已提交成功','作者审核台已收到 · 通过后全站更新');
    }
  }catch(e){
    /* 云端失败回退为勘误码复制（老通道保留） */
    const fallback=()=>{
      const done=()=>{showDone('已生成勘误码','云端暂不可用 · 勘误码已复制<br>请粘贴发给作者，内容不会丢');$('fixSheet').classList.remove('on')};
      if(navigator.clipboard&&navigator.clipboard.writeText){
        navigator.clipboard.writeText(code).then(done).catch(()=>{showCodeManually(code)});
      }else showCodeManually(code);
    };
    fallback();
  }
  finally{fixBusy=false;_btn.disabled=false;_btn.textContent=_orig}
  function showCodeManually(code){
    const body=$('fixSheet').querySelector('.sheetBody');
    let ta=$('fixCode');
    if(!ta){ta=document.createElement('textarea');ta.id='fixCode';ta.readOnly=true;
      body.insertBefore(ta,$('fixSubmit'))}
    ta.style.display='block';ta.value=code;ta.focus();ta.select();
    $('fixSubmit').textContent='已生成 · 请长按全选复制发给作者';
  }
};

/* ============ 申卡：线上申请添加卡面 ============ */
let addRare='R',addType='actor';
const ADD_TYPES=[['actor','演员'],['duo','搭档'],['work','作品'],['spring','春晚'],['master','师徒'],['history','事件'],['region','地区']];
function buildAddTypes(){
  const tr=$('addTypeChips');tr.innerHTML='';
  ADD_TYPES.forEach(([k,label])=>{const chip=document.createElement('span');chip.className='fchip'+(k===addType?' on':'');chip.textContent=label;
    chip.onclick=()=>{addType=k;buildAddTypes();$('addName').placeholder=k==='duo'?'两位搭档，如：张三·李四':k==='master'?'师徒两人，如：师父·徒弟':k==='spring'?'节目名，如：如此家长':k==='history'?'事件名，如：启明茶社创办':k==='region'?'地区名，如：云南':k==='work'?'作品名，如：报菜名':'姓名（必填）'};
    tr.appendChild(chip)});
  /* v9.37 年代/地区/师承团体仅演员/搭档/师徒卡需要 */
  const af=$('addActorFields');
  if(af)af.style.display=(addType==='actor'||addType==='duo'||addType==='master')?'':'none';
  /* v11.2 女相声演员勾选只对演员卡显示 */
  const fr=$('addFemaleRow');
  if(fr)fr.style.display=addType==='actor'?'flex':'none';
}
function buildAddRare(){
  const rr=$('addRareChips');rr.innerHTML='';
  ['N','R','SR','SSR','UR'].forEach(r=>{const chip=document.createElement('div');chip.className='fchip'+(r===addRare?' on':'');chip.textContent=rdisp(r);
    chip.onclick=()=>{addRare=r;buildAddRare()};rr.appendChild(chip)});
}
let addImg=null;
$('fixPrev').onclick=()=>{if(window._fixFile)openCrop(window._fixFile,data=>{fixState.img=data;$('fixPrev').src=data},'重新调整构图 · 勘误附图')};
$('addPrev').onclick=()=>{if(window._addFile)openCrop(window._addFile,data=>{addImg=data;$('addPrev').src=data},'重新调整构图 · 随卡上图')};
$('addFile').onchange=e=>{
  const file=e.target.files&&e.target.files[0];if(!file)return;
  window._addFile=file;
  openCrop(file,data=>{addImg=data;$('addPrev').src=data;$('addPrev').style.display='block';toast('构图已应用')},'调整构图 · 随卡上图');
};
/* v12.8 提交结果确认弹窗：过去只有 2 秒 toast，玩家经常没看到就以为没提交成功，
   反复重按导致重复提交（云端勘误表已出现 3 秒连发 9 条的实锤）。现在成功必弹确认框。 */
/* v12.13 提交反馈增强：过去 toast 层级(130)低于弹层(190)，申卡/勘误弹层打开时一切校验提示都被挡住，
   玩家只能连点；重名拦截还用原生 confirm()（部分内置浏览器静默吞掉）→ 表现为"按好多次也不管用"。
   现在：toast 提层 + 弹层内联错误条 + 重名改两段式按钮确认。 */
function sheetErr(id,msg){
  const el=$(id);if(!el)return;
  if(msg){el.innerHTML=msg;el.classList.remove('on');void el.offsetWidth;el.classList.add('on');
    try{el.scrollIntoView({block:'nearest',behavior:'smooth'})}catch(e){}}
  else el.classList.remove('on');
}
function showDone(title,sub,onOk){
  const old=document.getElementById('doneMask');if(old)old.remove();
  const m=document.createElement('div');m.id='doneMask';
  m.style.cssText='position:fixed;inset:0;z-index:420;background:rgba(8,13,22,.62);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:24px';
  m.innerHTML=`<div style="width:min(320px,86vw);background:linear-gradient(160deg,#fffdf6,#f7ecd2);border:1px solid #d9c5a0;border-radius:18px;padding:22px 20px;text-align:center;box-shadow:0 18px 48px #00000059">
    <div style="width:46px;height:46px;margin:0 auto 10px;border-radius:50%;background:linear-gradient(145deg,#69c98a,#2f9d63);display:grid;place-items:center;font-size:24px;color:#fff">✓</div>
    <div style="font:700 16px var(--kai);color:#3a2500;letter-spacing:1px">${title}</div>
    <div style="font:12px/1.8 var(--song);color:#6b5a3a;margin-top:8px">${sub||''}</div>
    <button id="doneOk" style="margin-top:14px;width:100%;height:40px;border:0;border-radius:20px;font:800 13px var(--kai);letter-spacing:2px;color:#3a2500;background:linear-gradient(180deg,#f6d67a,#c9963c);cursor:pointer">知 道 了</button>
  </div>`;
  document.body.appendChild(m);
  const close=()=>{m.remove();if(onOk)try{onOk()}catch(e){}};
  m.querySelector('#doneOk').onclick=close;
  m.onclick=e=>{if(e.target===m)close()};
}
function openAddSheet(preset){
  /* v12.6 兜底：无论上次如何退出（重复申请/异常/强关），打开时都复位提交按钮，杜绝残留禁用态 */
  $('addSubmit').disabled=false;$('addSubmit').textContent='云端提交申请';
  addDupOk=false;sheetErr('addErr','');
  $('addName').value=preset&&preset.n||'';$('addMsg').value='';$('addContact').value='';$('addFile').value='';$('addPrev').style.display='none';addImg=null;
  $('addEra').value='';$('addRegion').value='';$('addOrg').value='';$('addTags').value='';
  if($('addFemale'))$('addFemale').checked=false;
  if(window.resetApplyExtras)resetApplyExtras('add');
  addRare='R';addType='actor';buildAddRare();buildAddTypes();$('addSheet').classList.add('on');
}
/* v9.37 申卡入口已移入「更多」菜单；linToAdd 直呼 openAddSheet 预填名字
   v12.6 主页打赏旁新增 📮 申卡快捷入口 */
if($('addBtn'))$('addBtn').onclick=()=>openAddSheet();
if($('addTopBtn'))$('addTopBtn').onclick=()=>openAddSheet();
/* v12.15 玩家群入口：开屏入口条 + 顶栏 👥，共用一个二维码弹窗 */
/* v12.49 群码有效期守卫：微信群二维码 7 天失效，过期后自动收起入口，
   避免玩家扫到废码还以为是游戏的问题。换码后把 data-expire 改成新日期即可。 */
(function(){var el=document.getElementById('grpAudience');if(!el)return;var ex=el.getAttribute('data-expire');if(!ex)return;
  var t=new Date(ex+'T23:59:59+08:00').getTime();if(isNaN(t)||Date.now()<=t)return;
  el.innerHTML='<div class="grpExpire">群码已到期</div>'+
    '<div class="grpItemName">观众群</div>'+
    '<div class="grpItemSub">微信码 7 天一轮<br>新码上来会换这里</div>';
})();
if($('grpTopBtn'))$('grpTopBtn').onclick=()=>$('groupSheet').classList.add('on');
if($('grpEntry'))$('grpEntry').onclick=()=>$('groupSheet').classList.add('on');
let addDupOk=false;
$('addSubmit').onclick=async()=>{
  /* v12.6 防连点重入：已在提交中直接忽略，避免多次点击重复 insert */
  if($('addSubmit').disabled)return;
  const _btn=$('addSubmit'),_orig=_btn.textContent;
  const err=m=>{toast(m);sheetErr('addErr',m)};
  const name=$('addName').value.trim(),msg=$('addMsg').value.trim(),ct=$('addContact').value.trim();
  const era=$('addEra').value.trim(),region=$('addRegion').value.trim(),org=$('addOrg').value.trim(),tags=$('addTags').value.trim();
  if(!name){err('请填写姓名');return}
  if(!msg){err('请写一点介绍（代表作/师承/特色），方便作者核实');return}
  /* v11.7b 防脏数据：个别审核卡 name 字段缺失（如李昂 张云帆· / 陈淞·李玉强），
     直接 c.name.split 会抛 TypeError 让整个提交崩溃——申卡/勘误都进不去。统一安全取值。 */
  const dup=ALL.find(c=>{
    const nm=(typeof c.name==='string'&&c.name)?c.name:((c.type==='duo'&&Array.isArray(c.data))?[c.data[0],c.data[1]].filter(Boolean).join('·'):(c.key||'').replace(/^[^:]+:/,''));
    if(nm===name)return true;
    return c.type==='duo'&&nm.split('·').some(s=>s===name);
  });
  /* v12.13 重名不再用原生 confirm()（部分内置浏览器静默吞掉导致点了没反应），
     改两段式按钮确认：第一次点显示原因，再点一次才按「更新这张卡」提交 */
  if(dup&&!addDupOk){
    addDupOk=true;
    err('「'+name+'」已有卡面（'+dup.rare+'）· 将按<b>「更新这张卡」</b>提交：作者通过后直接修改现有卡面信息，不会多出新卡。<br>确认无误请<b>再点一次提交</b>；想换人就改上面的姓名再点。');
    _btn.textContent='⚠ 已有同名卡（'+dup.rare+'）· 再点一次按更新提交';
    setTimeout(()=>{if(!$('addSubmit').disabled&&addDupOk){addDupOk=false;$('addSubmit').textContent='云端提交申请'}},6000);
    return;
  }
  if(!dup)addDupOk=false;
  if(!cloud){err('云端暂不可用，请稍后再试');return}
  /* v12.6 根因修复：旧代码在 disabled=true 后若命中「重复申请」分支的 return，
     会跳过末尾的 disabled=false → 按钮永久卡死。现用 try/finally 保证任意退出路径都恢复，
     并把校验/查重也纳入受保护流程，禁用态同时给出「提交中…」视觉反馈。 */
  _btn.disabled=true;_btn.textContent='提交中…';
  let submitted=false;
  try{
    const {data:cnt,error:e0}=await cloud.database.rpc('xs_add_check',{p_name:name});
    if(e0)throw e0;
    if((cnt||0)>0&&!dup){err('「'+name+'」已有申请在审核中 · 请勿重复提交，审核结果会通知你');return}
    const payload={v:1,ty:addType,n:name,rare:addRare,msg,dev:(typeof LIN_DEV!=='undefined'?LIN_DEV:'')};
    if(dup)payload.update=1;
    if(era)payload.era=era;
    if(region)payload.region=region;
    if(org)payload.org=org;
    if(window.collectApplyExtras){const ex=collectApplyExtras('add');if(ex.orgs.length)payload.orgs=ex.orgs;if(ex.lineage.length)payload.lineage=ex.lineage}
    /* v11.2 女相声演员勾选 → 并入 tags 标记（巾帼包靠 _tags 动态识别） */
    const femaleOn=addType==='actor'&&$('addFemale')&&$('addFemale').checked;
    if(tags||femaleOn)payload.tags=((tags?tags+',':'')+(femaleOn?'女相声演员':''));
    if(ct)payload.ct=ct;
    if(addImg)payload.img=addImg;
    const {error}=await cloud.database.from('xs_feedback').insert({kind:'add',target:name,payload});
    if(error)throw error;
    submitted=true;
    $('addSheet').classList.remove('on');
    /* v12.8 成功必弹确认框：过去只有 2 秒 toast + 直接弹打赏，玩家常误以为没提交成功 */
    showDone(dup?'「更新卡面」申请已提交':'申请已提交成功',
      dup?'作者通过后这张卡的卡面直接刷新<br>不会多出新卡':'作者审核通过后全站上新<br>通过或驳回都会提醒你本人',
      ()=>{try{rewardOpen(true)}catch(e){}});
  }catch(e){err('提交失败：'+((e&&e.message)||'网络异常')+' · 请稍后再试')}
  finally{_btn.disabled=false;_btn.textContent=_orig}
};

/* ============ 图鉴：类型 + 稀有度双过滤、分组吸顶 ============ */
const FILTERS=[['all','全部'],['actor','演员'],['duo','双人'],['work','作品'],['spring','春晚'],['master','师徒'],['history','事件'],['region','地区']];
const RORDER=['SH','SX','H','ZR','X','UR','SSR','SR','R','N'];
let curFilter='all',curRareFilter='all';
function buildFilters(){
  const fr=$('filterRow');fr.innerHTML='';
  FILTERS.forEach(([k,label])=>{const chip=document.createElement('div');chip.className='fchip'+(k===curFilter?' on':'');chip.textContent=label;
    chip.onclick=()=>{curFilter=k;buildFilters();buildGrid()};fr.appendChild(chip)});
  const rr=$('rareRow');rr.innerHTML='';
  [['all','全部稀有度']].concat(RORDER.map(r=>[r,rdisp(r)])).forEach(([k,label])=>{
    const chip=document.createElement('div');chip.className='fchip'+(k===curRareFilter?' on':'');chip.textContent=label;
    chip.onclick=()=>{curRareFilter=k;buildFilters();buildGrid()};rr.appendChild(chip)});
}
/* v12.45 搜索容错：字形记错（曲涵璋/曲翰璋）、少打一个字也要能搜到。
   严格包含找不到时退化到「滑窗编辑距离」，代价极小（名字大多 2-5 字）。 */
function xsLev(a,b){
  a=String(a);b=String(b);if(a===b)return 0;
  const n=a.length,m=b.length;if(!n||!m)return n||m;
  let prev=new Array(m+1);for(let j=0;j<=m;j++)prev[j]=j;
  for(let i=1;i<=n;i++){
    const cur=[i],ca=a.charCodeAt(i-1);
    for(let j=1;j<=m;j++){
      const cost=ca===b.charCodeAt(j-1)?0:1;
      cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+cost);
    }
    prev=cur;
  }
  return prev[m];
}
function xsFuzzyScore(text,q){
  const t=String(text||'').toLowerCase().trim();
  if(!t||!q)return 9;
  if(t.includes(q))return 0;
  const L=q.length;let best=9;
  for(const w of [L-1,L,L+1]){
    if(w<1||w>t.length)continue;
    for(let i=0;i+w<=t.length;i++){
      const d=xsLev(t.substr(i,w),q);
      if(d<best){best=d;if(best===0)return 0}
    }
  }
  return best;
}
function buildGrid(){
  const grid=$('grid');grid.innerHTML='';CODEX_ALL=codexAll();
  const frag=document.createDocumentFragment();
  const q=(curSearch||'').toLowerCase().trim();
  const pass=c=>(c.rare!=='SH'||(save.got[c.key]||0)>0)&&c.rare!=='ki'&&(curFilter==='all'||c.type===curFilter)&&(curRareFilter==='all'||c.rare===curRareFilter)
    &&!EXCL_KEYS.includes(c.key)&&(!curBlOnly||isBlacked(c));
  const hay=c=>[(c.name||''),(c.type==='actor'&&typeof c.data[4]==='string'?c.data[4]:''),
    (typeof c.data[3]==='string'?c.data[3]:''),(typeof c.data[2]==='string'?c.data[2]:''),
    (typeof c.data[5]==='string'?c.data[5]:'')].join(' ').toLowerCase();
  let list=ALL.filter(c=>pass(c)&&(!q||hay(c).includes(q)));
  let nearN=0;
  if(q&&!list.length&&q.length>=3){
    /* 只对姓名做容错，不拿简介/团体去模糊匹配，否则 2 字查询会命中一堆无关卡 */
    const th=q.length<=4?1:2;
    list=ALL.filter(c=>pass(c)&&xsFuzzyScore(c.name,q)<=th);
    nearN=list.length;
  }
  const groups={};list.forEach(c=>{(groups[c.rare]=groups[c.rare]||[]).push(c)});
  if(nearN){
    const tip=document.createElement('div');
    tip.style.cssText='grid-column:1/-1;padding:8px 10px;margin:0 0 6px;border:1px dashed #c9b89a;border-radius:9px;background:#fffaf0;color:#7a6440;font:12px var(--kai);line-height:1.7';
    tip.textContent='没有完全匹配「'+curSearch+'」的卡，以下是字形相近的 '+nearN+' 张（例如「涵」与「翰」这类同音形近字）。';
    frag.appendChild(tip);
  }
  RORDER.forEach(rare=>{
    if(!groups[rare]||!groups[rare].length)return;
    const title=document.createElement('div');title.className='secRare set-'+rare;title.innerHTML='<span class="rb">'+rdisp(rare)+'</span> '+({SH:'神·彩蛋秘藏',SX:'秘境·群口',H:'隐藏·变体',ZR:'作者·特权',X:'名票·场外',UR:'传说·宗师',SSR:'史诗·大家',SR:'稀有·名家',R:'普通·演员',N:'常规·艺人'}[rare])+' · '+groups[rare].filter(c=>save.got[c.key]).length+'/'+groups[rare].length;
    frag.appendChild(title);
    groups[rare].sort((a,b)=>{
      if(curPy||curSearch)return a.name.localeCompare(b.name,'zh-Hans-CN-u-co-pinyin');
      return (save.got[b.key]?1:0)-(save.got[a.key]?1:0);
    });
    groups[rare].forEach(c=>{
      const got=!!save.got[c.key],d=c.data;
      const bt=got?brdTier(c.key):0;
      const cell=document.createElement('div');cell.className='cell set-'+c.rare+(got?'':' locked')+(got&&isBlacked(c)?' blacked':'')+(bt?' brd'+bt:'')+((got&&!isBlacked(c))?(' '+fxClasses(c)):'');
      let thumb='';
      if(got&&isBlacked(c)){
        thumb=`<div class="art-none" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center"><div class="seal" style="font-size:26px;width:40px;height:40px">🚫</div></div>`;
      }else if(got){
        const ci=coverImg(c);
        /* v12.41 根治移动端图鉴预览空白：不再把 base64 大图塞进 innerHTML 的 src 属性
           （部分 iOS/微信 WebView 解析超长属性会失败），也不再用 decoding="async"
           （data URI 异步解码在 WKWebView 上常不触发 → 格子空白、点进详情才有图）。
           改为 innerHTML 后用 DOM 属性赋值 + 同步解码，并保留加载失败的名帖兜底。 */
        const noneInner='<div class="seal" style="font-size:26px;width:40px;height:40px">'+esc((c.name||'笑')[0])+'</div>';
        thumb='<div class="thumb"></div>'
          +`<div class="art-none" style="${ci?'display:none':'display:flex'};position:absolute;inset:0;align-items:center;justify-content:center">`+noneInner+`</div>`;
        cell.__ci=ci;
      }else thumb=`<div class="art-none" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center"><div class="seal" style="font-size:26px;width:40px;height:40px">?</div></div>`;
      const cnt=got&&save.got[c.key]>1?'<div class="cnt">×'+save.got[c.key]+'</div>':'';
      const btg=bt?'<div class="brdTag t'+bt+'">'+BRD_NAMES[bt]+'</div>':'';
      /* v9.30 图鉴格子师承小标（actor 卡，朱绍文除外；v12.9 票友 X 卡不显示） */
      let clin='';
      if(c.type==='actor'&&c.key!=='actor:朱绍文'&&!linTicket(c)){
        const bk=linBaseKey(c),ps=linParentsOf(bk),hq=linHaiqingOf(bk);
        const mt=ps[0]?linNameOfKey(ps[0].parent_key)+(ps[0].status==='confirmed'?'':'？'):(hq?'海清（无师承）':'？？？');
        clin='<div class="clin">师承:'+mt+'</div>';
      }
      const fxCls=(got&&!isBlacked(c))?fxClasses(c):'';
      const fxDot=fxCls?'<div class="fxDot">✨</div>':'';
      /* v12.45 搜索时显示真实姓名：否则搜到未拥有的卡也只是一格「未收录」，
         搜「曲翰璋」看着像没搜到（这就是"审查站能搜到、图鉴搜不到"的观感来源）。 */
      const nmTxt=got?(isBlacked(c)?'已屏蔽':c.name):(q?c.name+(got?'':'<span class="nmUn" style="font-size:9px;color:#9a8b74;font-weight:400"> 未收录</span>'):'未收录');
      cell.innerHTML=thumb+`<div class="nm">${nmTxt}</div><div class="rt">${rdisp(c.rare)}</div>${cnt}${btg}${clin}${fxDot}${(got&&(c.shiny||c.rare==='UR'))?'<div class="sh">✨</div>':''}`;
      /* v12.41 src 走 DOM 属性赋值，绕开 HTML 解析器对超长 base64 属性的兼容问题 */
      if(cell.__ci){
        const _im=document.createElement('img');
        _im.alt='';_im.decoding='sync';
        _im.onerror=()=>{_im.style.display='none';const fb=cell.querySelector('.art-none');if(fb)fb.style.display='flex'};
        _im.src=cell.__ci;
        const th=cell.querySelector('.thumb');if(th)th.appendChild(_im);
        delete cell.__ci;
      }
      if(got&&isBlacked(c)){bindTap(cell,()=>toast('该卡已屏蔽 · 长按可解除拉黑'),()=>toggleBlack(c))}
      else if(got){bindTap(cell,()=>showDetail(c,[c]),()=>toggleBlack(c))}
      else cell.addEventListener('click',()=>toast('抽到这张卡才能查看介绍'));
      frag.appendChild(cell);
    });
  });
  // 分批挂载：先显示前 120 格，其余点「加载更多」再挂载，避免一次渲染上千格卡顿
  const nodes=Array.from(frag.childNodes),CAP=120;
  nodes.slice(0,CAP).forEach(n=>grid.appendChild(n));
  let rest=nodes.slice(CAP);
  if(rest.length){
    const more=document.createElement('div');
    more.className='moreCells';
    more.style.cssText='grid-column:1/-1;text-align:center;padding:14px;margin:6px 0;color:#8a7a62;font:14px var(--kai);border:1px dashed #c9b89a;border-radius:10px';
    const load=()=>{rest.splice(0,CAP).forEach(n=>grid.insertBefore(n,more));
      if(rest.length)more.textContent='加载更多 · 还有 '+rest.length+' 张';
      else more.remove()};
    more.textContent='加载更多 · 还有 '+rest.length+' 张';more.onclick=load;grid.appendChild(more);
  }
  if(!list.length)grid.innerHTML='<div class="emptyTip" style="grid-column:1/-1">'+(curSearch?'没有匹配「'+curSearch+'」的卡片':'该分类下暂无卡片')+'</div>';
  const gotCount=CODEX_ALL.filter(c=>save.got[c.key]).length;
  $('codexCount').textContent=gotCount+'/'+CODEX_ALL.length;
  const rs=$('rareStat');rs.innerHTML='';
  RORDER.forEach(r=>{const span=document.createElement('span');span.className='set-'+r;span.textContent=rdisp(r)+' '+ALL.filter(c=>c.rare===r&&save.got[c.key]).length;rs.appendChild(span)});
}
$('codexBtn').onclick=()=>{buildFilters();buildGrid();$('codexSheet').classList.add('on')};
/* v12.8 谱系入口全面开放：长按 logo 直达（旧口令门移除）；作者模式在谱系页内解锁 */
$('lineageEntry').onclick=()=>{location.href='lineage.html'+location.search};
let _brandTimer=null,_brandT=0;
function brandDown(e){_brandT=setTimeout(()=>{location.href='lineage.html'+location.search},1500)}
function brandUp(){clearTimeout(_brandT)}
const _brand=document.querySelector('.brand');
if(_brand){
  _brand.addEventListener('pointerdown',brandDown);
  ['pointerup','pointerleave','pointercancel'].forEach(ev=>_brand.addEventListener(ev,brandUp));
  _brand.style.cursor='default';
}
/* 图鉴搜索 + 拼音排序 */
let curSearch='',curPy=false;
let searchTimer=null;
$('codexSearch').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{curSearch=$('codexSearch').value.trim();buildGrid()},200)});
$('sortChip').onclick=()=>{curPy=!curPy;$('sortChip').textContent=curPy?'按拼音排序：开':'按拼音排序';$('sortChip').classList.toggle('on',curPy);buildGrid()};
/* 拉黑屏蔽：拥有后长按卡可拉黑（最多5张），拉黑后不再入卡池；再长按解除 */
const BL_MAX=5;
let curBlOnly=false;
function isBlacked(c){return (save.blacklist||[]).includes(c.key)}
function renderBlChip(){const n=(save.blacklist||[]).length;const el=$('blChip');if(el)el.textContent='🚫 '+n+'/'+BL_MAX}
function toggleBlack(c){
  if(!save.got[c.key]){toast('要先抽到这张卡才能拉黑哦');return}
  const bl=save.blacklist||[];
  if(bl.includes(c.key)){
    if(!confirm('解除拉黑「'+c.name+'」？解除后会重新出现在卡池里。'))return;
    save.blacklist=bl.filter(k=>k!==c.key);save.blkRm[c.key]=Date.now();persistNow();renderBlChip();buildGrid();toast('✓ 已解除拉黑');
  }else{
    if(bl.length>=BL_MAX){toast('最多拉黑 '+BL_MAX+' 张，长按已拉黑的卡可解除');return}
    if(!confirm('拉黑「'+c.name+'」？\n拉黑后：不再抽到这张卡，图鉴中变灰显示。\n随时可再长按解除（最多 '+BL_MAX+' 张）。'))return;
    save.blacklist=[...bl,c.key];delete save.blkRm[c.key];persistNow();renderBlChip();buildGrid();toast('🚫 已拉黑，不再抽到这张卡');
  }
}
$('blChip').onclick=()=>{const bl=save.blacklist||[];toast(bl.length?('已拉黑 '+bl.length+' 张，图鉴中显示为灰色「已屏蔽」（长按灰卡可解除）'):'还没拉黑任何卡：长按图鉴中已拥有的卡即可拉黑，最多 '+BL_MAX+' 张')};
renderBlChip();
/* Snap式重复卡边框：多余张数决定边框阶，阶越高边框越帅（v9.35 扩到 8 档） */
const BRD_T=[2,5,10,20,35,55,80,120];
const BRD_NAMES=['','翠玉','海蓝','紫电','鎏金','彩虹','龙鳞','星河','万象'];
function brdTier(key){const e=(save.got[key]||0)-1;let t=0;BRD_T.forEach((th,i)=>{if(e>=th)t=i+1});return t}
function brdNext(key){const e=(save.got[key]||0)-1,t=brdTier(key);return t>=BRD_T.length?null:{need:BRD_T[t]-e,next:BRD_NAMES[t+1]}}

/* ============ 万象融铸 · v9.26 新配方：11 隐藏变体 + 1 张 UR 宗师 → 随机神卡 ============ */
let CODEX_ALL=codexAll();
const SYNTH_CARDS=ALL.filter(c=>c.rare==='SH');            /* 东方朔 / 穷不怕:朱绍文 两张神卡 */
const SYNTH_H=ALL.filter(c=>c.rare==='H');                 /* 11 张隐藏变体 */
const SYNTH_GATE_KEYS=['actor:郭德纲','actor:朱绍文'];      /* 两张 UR 宗师：卡背藏融铸入口 */
function synthGateAvail(){return SYNTH_GATE_KEYS.filter(k=>(save.got[k]||0)>0)}
function synthReady(){return SYNTH_H.length>0&&SYNTH_H.every(c=>(save.got[c.key]||0)>0)&&synthGateAvail().length>0}
function renderSynth(){
  const ready=synthReady();
  /* 图鉴页旧「重铸」入口不再显示：入口藏进 UR 郭德纲/朱绍文 卡背，翻过去才见 */
  const e=$('synthEntry');if(e)e.style.display='none';
  const h=SYNTH_H.filter(c=>(save.got[c.key]||0)>0).length;
  $('synthProg').innerHTML=ready?'<b style="color:#8a5a00">⚒ 万象已齐 · 融铸之门开启</b>':('隐藏变体 '+h+'/'+SYNTH_H.length+' · UR 宗师 '+(synthGateAvail().length?'已备 ✓':'需郭德纲或朱绍文'));
  const list=$('synthList');list.innerHTML='';
  if(ready){
    SYNTH_CARDS.forEach(c=>{
      const n=save.got[c.key]||0;
      const el=document.createElement('div');el.className='synthCard';
      el.innerHTML=`<div class="scChip">神</div><div class="scInfo"><b>${c.name}</b><span>${c.data[4]}</span></div>${n?'<div class="scOwn">已铸 ×'+n+'</div>':''}<button class="scBtn">${n?'再次融铸':'融铸（随机神卡）'}</button>`;
      el.querySelector('.scBtn').onclick=ev=>{ev.stopPropagation();doSynth()};
      if(n)el.addEventListener('click',()=>showDetail(c,[c]));
      list.appendChild(el);
    });
  }else{
    list.innerHTML='<div style="font-size:12px;color:#9a8a72;font-family:var(--kai);text-align:center;padding:18px 0">融铸之门未开 · 需集齐 11 张隐藏变体，并持有 1 张 UR 郭德纲 或 朱绍文</div>';
  }
}
function doSynth(){
  if(!synthReady()){toast('融铸材料不足');return}
  SYNTH_H.forEach(x=>{const n=(save.got[x.key]||0)-1;if(n>0)save.got[x.key]=n;else delete save.got[x.key]});
  const g=synthGateAvail()[0];const gn=(save.got[g]||0)-1;if(gn>0)save.got[g]=gn;else delete save.got[g];
  const c=SYNTH_CARDS[Math.floor(Math.random()*SYNTH_CARDS.length)];
  save.got[c.key]=(save.got[c.key]||0)+1;
  save.man+=MAN_GAIN.SH;gainExpByRarity('SH',true);
  persistNow();renderLevel();renderPacks();checkAch();
  $('synthSheet').classList.remove('on');$('codexSheet').classList.remove('on');
  $('shName').textContent=c.name;$('shTag').textContent=c.data[4];$('shDesc').textContent=c.data[5];
  $('shMask').classList.add('on');
}
function openSynthGate(){renderSynth();$('synthSheet').classList.add('on')}
$('shOk').onclick=()=>{$('shMask').classList.remove('on');renderSynth()};
$('synthEntry').onclick=openSynthGate;
$('shopBtn').onclick=()=>{renderShop();renderGiftClaim();$('shopSheet').classList.add('on')};

/* ============ 概率/说明/免责 ============ */
function renderProb(){
  const o=odds(save.lv),list=$('probList');list.innerHTML='';const max=Math.max(...Object.values(o));
  ['X','UR','SSR','SR','R','N'].forEach(k=>{const row=document.createElement('div');row.className='probRow set-'+k;
    row.innerHTML=`<div class="pr-chip">${k}</div><div class="pr-bar"><i style="width:${(o[k]/max*100).toFixed(1)}%"></i></div><div class="pr-pct">${o[k].toFixed(3)}%</div>`;list.appendChild(row)});
}
$('probBtn').onclick=$('probBtn2').onclick=()=>{renderProb();$('probSheet').classList.add('on')};
$('ruleBtn')&&0;/* v9.37 玩法按钮移入更多菜单 */
$('moreBtn').onclick=()=>$('moreSheet').classList.add('on');
$('mRule').onclick=()=>{$('moreSheet').classList.remove('on');renderBetaEntry();$('ruleSheet').classList.add('on')};
$('mAdd').onclick=()=>{$('moreSheet').classList.remove('on');openAddSheet()};
$('mReward').onclick=()=>{$('moreSheet').classList.remove('on');rewardOpen()};
$('mProb').onclick=()=>{$('moreSheet').classList.remove('on');renderProb();$('probSheet').classList.add('on')};
$('mDisc').onclick=()=>{$('moreSheet').classList.remove('on');$('mask').classList.remove('hidden')};
/* 添加排行榜菜单项 */
$('mLeaderboard').onclick=()=>{$('moreSheet').classList.remove('on');showLeaderboard();};

/* v9.37 体验服入口（只在玩法面板）：一键进出，正式服不沾任何体验服状态 */
function renderBetaEntry(){
  const el=$('betaEntry');if(!el)return;
  if(!XS_BETA_BUILD){el.style.display='none';return}/* 正式服：不显示体验服入口 */
  const inBeta=betaFxOn();
  el.style.display='';
  if(inBeta){
    el.innerHTML=`<div style="border-radius:14px;padding:12px 14px;border:1px solid #c9a2ff99;background:linear-gradient(160deg,#4a2a70f0,#2a1840f0);color:#f3e6ff;font-family:var(--kai)">
      <div style="font-size:14px;font-weight:800;letter-spacing:1px">🧪 你正在体验服</div>
      <div style="font-size:11px;line-height:1.8;margin-top:4px;color:#d9c2ff">抽到的卡点开详情，卡面下沿有「✨ 卡面特效」按钮：流光/极光/滤镜/质感随便试。此模式与正式服互不影响。</div>
      <button class="abtn agray" id="betaExit" style="width:100%;margin-top:8px">← 返回正式服</button></div>`;
    $('betaExit').onclick=()=>location.href=betaUrl(false);
  }else{
    el.innerHTML=`<div style="border-radius:14px;padding:12px 14px;border:1px solid #d5cab2;background:linear-gradient(160deg,#fffdf8,#f3ecdc)">
      <div style="font-size:14px;font-weight:800;letter-spacing:1px;color:#5d5442;font-family:var(--kai)">🧪 体验服 · 卡面特效试玩场</div>
      <div style="font-size:11px;line-height:1.8;margin-top:4px;color:#9a8a72;font-family:var(--kai)">流光、极光、滤镜、质感……新卡面玩法先在这里试，成熟后再进正式服。你的存档、蔓、卡完全通用，随时可退出。</div>
      <button class="btnGold" id="betaGo" style="width:100%;margin-top:8px">进入体验服 →</button></div>`;
    $('betaGo').onclick=()=>location.href=betaUrl(true);
  }
}
/* ===== v12.53 全国排行榜（多指标并列 + 昵称） ===== */
const LB_METRICS=[{k:'cards',n:'集卡数',u:'张'},{k:'lv',n:'等级',u:'级'},{k:'draws',n:'抽卡数',u:'抽'}];
let LB_METRIC='cards';
function lbMyCode(){return (save.cloud&&save.cloud.on&&save.cloud.code)||''}
function showLeaderboard() {
  let m=document.getElementById('leaderboardModal');if(m)m.remove();
  const el=document.createElement('div');el.id='leaderboardModal';
  el.style.cssText='position:fixed;inset:0;z-index:1000;background:rgba(8,13,22,.72);display:flex;align-items:center;justify-content:center;padding:16px';
  const myCode=lbMyCode();
  el.innerHTML=`<div style="width:min(430px,94vw);max-height:86vh;display:flex;flex-direction:column;background:#f4eede;border-radius:18px;overflow:hidden;box-shadow:0 20px 60px #0009">
    <div style="padding:13px 15px;background:linear-gradient(180deg,#b8503a,#8f2419);color:#fff;display:flex;justify-content:space-between;align-items:center">
      <div style="font:800 17px var(--kai);letter-spacing:2px">🏆 全国排行榜</div>
      <button id="lbClose" style="background:none;border:0;color:#fff;font-size:26px;cursor:pointer;line-height:1">×</button>
    </div>
    <div id="lbTabs" style="display:flex;gap:6px;padding:10px 12px 4px"></div>
    <div id="lbNick" style="padding:4px 12px"></div>
    <div id="leaderboardContent" style="flex:1;overflow-y:auto;padding:8px 12px 12px">
      <div style="text-align:center;padding:20px;color:#8a6a3a;font:13px var(--kai)">正在加载排行榜…</div>
    </div>
  </div>`;
  document.body.appendChild(el);
  el.querySelector('#lbClose').onclick=closeLeaderboard;
  el.onclick=e=>{if(e.target===el)closeLeaderboard()};
  renderLbTabs();renderLbNick();loadLeaderboardData();
}
function closeLeaderboard(){const m=document.getElementById('leaderboardModal');if(m)m.remove()}
function renderLbTabs(){
  const box=document.getElementById('lbTabs');if(!box)return;
  box.innerHTML=LB_METRICS.map(x=>`<button data-m="${x.k}" style="flex:1;padding:8px 4px;border:0;border-radius:10px;font:800 13px var(--kai);cursor:pointer;background:${x.k===LB_METRIC?'linear-gradient(180deg,#f0d68c,#d3a23e)':'#e6dcc4'};color:#5a3a08">${x.n}</button>`).join('');
  box.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{LB_METRIC=b.dataset.m;renderLbTabs();loadLeaderboardData()});
}
function renderLbNick(){
  const box=document.getElementById('lbNick');if(!box)return;
  const code=lbMyCode();
  if(!code){box.innerHTML='<div style="font:11px/1.6 var(--kai);color:#9a7a4a;background:#fbf3dd;border:1px dashed #d9c08a;border-radius:9px;padding:7px 9px">想上榜并设昵称？先在「⋯更多 → 玩法说明 → 云端存档」设个存档码。</div>';return}
  const nick=(save.cloud&&save.cloud.nick)||'';
  box.innerHTML=`<div style="display:flex;gap:6px;align-items:center">
    <input id="lbNickIn" maxlength="12" placeholder="设昵称（1~12字，上榜显示）" value="${esc(nick)}" style="flex:1;min-width:0;padding:7px 9px;border:1px solid #d9c5a0;border-radius:9px;background:#fffdf6;font:13px var(--kai);color:#3a2500">
    <button id="lbNickSave" style="padding:7px 12px;border:0;border-radius:9px;font:800 12px var(--kai);color:#3a2500;background:linear-gradient(180deg,#f0d68c,#d3a23e);cursor:pointer">保存</button>
  </div>`;
  document.getElementById('lbNickSave').onclick=async()=>{
    const v=document.getElementById('lbNickIn').value.trim();
    if(!v){toast('昵称不能为空');return}
    if(!cloud){toast('未连上云端，稍后再试');return}
    const btn=document.getElementById('lbNickSave');btn.disabled=true;btn.textContent='保存中…';
    try{
      const r=await cloud.database.rpc('xs_nick_set_v1',{p_code:code,p_nick:v});
      if(r&&r.error)throw r.error;
      save.cloud.nick=v;persistNow();toast('✓ 昵称已保存');loadLeaderboardData();
    }catch(e){toast('保存失败：'+((e&&e.message)||'稍后再试').slice(0,30))}
    finally{if(document.getElementById('lbNickSave')){btn.disabled=false;btn.textContent='保存'}}
  };
}
async function loadLeaderboardData() {
  const content=document.getElementById('leaderboardContent');if(!content)return;
  if(!cloud){content.innerHTML='<div style="text-align:center;padding:20px;color:#b8503a;font:13px var(--kai)">未连上云端，排行榜暂不可用<br><span style="color:#8a6a3a;font-size:11px">联网后重试即可</span></div>';return}
  content.innerHTML='<div style="text-align:center;padding:20px;color:#8a6a3a;font:13px var(--kai)">正在加载排行榜…</div>';
  try{
    const metric=LB_METRICS.find(x=>x.k===LB_METRIC)||LB_METRICS[0];
    const code=lbMyCode();
    const {data,error}=await cloud.database.rpc('xs_leaderboard_v2',{p_metric:LB_METRIC,p_limit:50,p_code:code||'__none__'});
    if(error)throw error;
    if(!data||!data.rows||!data.rows.length){content.innerHTML='<div style="text-align:center;padding:20px;color:#8a6a3a;font:13px var(--kai)">暂无榜单数据</div>';return}
    const myRank=data.me&&data.me.rank;
    let h=`<div style="font:11px var(--kai);color:#9a7a4a;text-align:center;margin:2px 0 8px">共 ${data.total||0} 人上榜 · 按${metric.n}排名</div>`;
    h+='<div style="display:grid;gap:6px">';
    data.rows.forEach(r=>{
      const isMe=r.code===code;
      const medal=r.rank===1?'🥇':r.rank===2?'🥈':r.rank===3?'🥉':'';
      h+=`<div style="display:grid;grid-template-columns:38px 1fr auto;gap:8px;align-items:center;padding:8px 10px;border-radius:9px;font:13px var(--kai);background:${isMe?'#fbe6a8':(r.rank<=3?'#f7efd8':'#fffdf8')};${isMe?'outline:1px solid #d3a23e':''}">
        <div style="font-weight:800;color:${r.rank<=3?'#b8503a':'#8a6a3a'}">${medal||'#'+r.rank}</div>
        <div style="color:#5d5442;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(String(r.nick||r.code))}${isMe?' <span style="color:#b8503a;font-size:11px">(你)</span>':''}</div>
        <div style="color:#8a6a3a;font-weight:700">${Number(r.val).toLocaleString()}${metric.u}</div>
      </div>`;
    });
    h+='</div>';
    if(myRank&&myRank>50)h+=`<div style="text-align:center;padding:10px;color:#8a6a3a;font:11px var(--kai)">你的排名：第 ${myRank} 名</div>`;
    if(!code)h+='<div style="text-align:center;padding:10px;color:#9a7a4a;font:11px var(--kai)">设存档码后，你的名次和昵称会显示在这里</div>';
    content.innerHTML=h;
  }catch(err){console.error('排行榜加载失败',err);content.innerHTML='<div style="text-align:center;padding:20px;color:#b8503a;font:13px var(--kai)">加载失败，请稍后重试</div>'}
}
$('discBtn').onclick=()=>$('mask').classList.remove('hidden');
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('.sheet').classList.remove('on'));
function dismissDisclaimer(){
  save.seen=true;
  try{persist()}catch(e){}
  /* 立即落盘：persist() 是 120ms 防抖，刚关弹窗就刷新会看到声明又弹一次 */
  try{localStorage.setItem(SKEY,JSON.stringify(save))}catch(e){}
  $('mask').classList.add('hidden');
  /* 公告错峰：免责声明关掉后再单独弹。此前两层全屏遮罩同时显示，公告(z130)的
     「知道了」按钮正好压在免责声明(z100)的「我已阅读」上，用户点第一下关的是公告、
     看着弹窗还在，才觉得「点不掉」。 */
  setTimeout(()=>{
    try{
      const a=$('annMask');
      if(a&&location.hash!=='#admin'){
        let read=false;try{read=localStorage.getItem(ANN_KEY)==='1'}catch(e){}
        if(!read)a.style.display='block';
      }
    }catch(e){}
  },650);
}
$('okBtn').onclick=dismissDisclaimer;

/* ============ 星空（v9.24 性能修复：30fps + 页面隐藏暂停 + 离屏缓存星光） ============ */
function initSky(){
  const c=$('sky'),ctx=c.getContext('2d');
  if(!ctx)return;
  let stars=[],raf=null,last=0;
  const dpr=Math.min(2,window.devicePixelRatio||1);
  function resize(){
    c.width=Math.floor(innerWidth*dpr);c.height=Math.floor(innerHeight*dpr);
    c.style.width=innerWidth+'px';c.style.height=innerHeight+'px';
    stars=Array.from({length:Math.min(48,Math.floor(innerWidth*innerHeight/16000))},()=>({x:Math.random()*c.width,y:Math.random()*c.height,r:(Math.random()*1.2+.3)*dpr,a:Math.random()*.5+.15}));
  }
  resize();addEventListener('resize',resize,{passive:true});
  /* 只有可见时跑；后台/锁屏彻底停帧，避免长时间游玩累积耗电与掉帧 */
  function frame(ts){
    raf=requestAnimationFrame(frame);
    if(document.hidden)return;                 /* 后台跳过绘制，不累积 */
    if(ts-last<33)return;                       /* 限 30fps，星空无需 60fps */
    last=ts;
    ctx.clearRect(0,0,c.width,c.height);
    ctx.fillStyle='rgba(184,142,76,.22)';
    ctx.beginPath();
    for(const s of stars){s.y-=.12*dpr;if(s.y<0)s.y=c.height;ctx.moveTo(s.x,s.y);ctx.arc(s.x,s.y,s.r,0,6.283)}
    ctx.fill();                                 /* 一次 fill 代替 48 次逐星 fill */
  }
  function start(){if(raf==null){last=0;raf=requestAnimationFrame(frame)}}
  function stop(){if(raf!=null){cancelAnimationFrame(raf);raf=null}}
  document.addEventListener('visibilitychange',()=>{document.hidden?stop():start()});
  if(!document.hidden)start();
}
initSky();
if(!save.seen)$('mask').classList.remove('hidden');else $('mask').classList.add('hidden');
/* v9.28 打赏情感弹窗：单次游玩 ≥10 分钟后首次点「打赏」先弹心意弹窗；每会话只弹一次，可关闭或选「本日不再显示」 */
const RW_POP_MIN=3*60*1000,RW_TODAY_KEY='xs_rw_hide_day';
const _bootT=Date.now();
let _rwPopped=false;
const _rwToday=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
const _rwHiddenToday=()=>{try{return localStorage.getItem(RW_TODAY_KEY)===_rwToday()}catch(e){return false}};
/* v9.37 打赏入口移入「更多」菜单，逻辑抽成函数共用
   v12.6 force=true（申卡成功后主动引导）：直接开打赏面板，跳过情感弹窗的时间/单次门槛——
   这是用户主动完成申卡后的流程内引导，非后台骚扰，低频且合理；仍走同一面板保持体验一致。 */
function rewardOpen(force){
  if(!force&&!_rwPopped&&!_rwHiddenToday()&&Date.now()-_bootT>=RW_POP_MIN){
    _rwPopped=true;$('rwPopMask').classList.add('on');return;
  }
  $('rewardSheet').classList.add('on');
}
if($('rewardBtn'))$('rewardBtn').onclick=rewardOpen;
if($('rwTopBtn'))$('rwTopBtn').onclick=rewardOpen;
/* v9.40 打赏弹窗更容易触发：出好卡 / 升到 3 分钟 / 每次开包后都可能被问一句，
   但 8 小时内最多一次，且「今天不再提示」永远优先——不作恶地提醒，不烦人 */
const RW_GAP=8*3600*1000;
function rwMaybePop(){
  try{
    if(_rwHiddenToday())return;
    if($('rwPopMask').classList.contains('on')||$('rewardSheet').classList.contains('on'))return;
    if($('opResult')&&$('opResult').classList.contains('on'))return;
    const last=+(localStorage.getItem('xs_rw_last')||0);
    if(Date.now()-last<RW_GAP)return;
    localStorage.setItem('xs_rw_last',String(Date.now()));
    $('rwPopMask').classList.add('on');
  }catch(e){}
}
setTimeout(()=>{if(!_rwHiddenToday())rwMaybePop()},3*60*1000);
$('rwPopClose').onclick=()=>$('rwPopMask').classList.remove('on');
$('rwPopGo').onclick=()=>{$('rwPopMask').classList.remove('on');$('rewardSheet').classList.add('on')};
$('rwPopToday').onclick=()=>{try{localStorage.setItem(RW_TODAY_KEY,_rwToday())}catch(e){}$('rwPopMask').classList.remove('on')};
/* 打赏收款码：真实文件优先（带页面 sharecode 绕过资源鉴权，微信长按识别兼容性最佳），失败回退内联 base64 */
function rwImg(src){
  const img=new Image();
  img.onerror=()=>{const d=typeof FP==='function'?FP(src):'';if(d&&img.src!==d){img.onerror=null;img.src=d}};
  img.alt='打赏二维码';
  img.src=src+(location.search||'');
  return img;
}
[['rwWx','rw_wx.png'],['rwAli','rw_ali.png']].forEach(([box,src])=>{$(box).appendChild(rwImg(src))});
/* 一键打赏：支付宝码直链唤起 App；微信码全屏放大后长按识别 */
const RQ_ALI='https://qr.alipay.com/fkx134659s7sii5uqego5d9';
const IN_WX=/MicroMessenger/i.test(navigator.userAgent);
/* 快捷金额专属链接：作者生成支付宝固定金额收款码后填入，如 {0.9:'https://qr.alipay.com/xxx'}；未填则打开基础收款页手输金额 */
const RW_AMT={};
function rwGo(amt){
  const url=(amt>0&&RW_AMT[amt])?RW_AMT[amt]:RQ_ALI;
  if(IN_WX){toast('微信内无法直达支付宝：请点右上角 ··· 选「在浏览器打开」后再点金额');return}
  toast(amt>0?('正在打开支付宝 · 付款金额 '+amt+' 元'):'正在打开支付宝 · 金额自填');
  setTimeout(()=>{location.href=url},350);
}
document.querySelectorAll('#rwAmts .rwAmt').forEach(b=>b.onclick=()=>rwGo(parseFloat(b.dataset.amt)));
function rwOpen(kind){
  const box=$('rwzImgBox');box.innerHTML='';
  const file=kind==='wx'?'rw_wx.png':'rw_ali.png';
  const im=rwImg(file);box.appendChild(im);
  const act=$('rwzAct');act.classList.remove('on');
  const steps=$('rwzSteps');
  const raw=$('rwzRaw');
  const abs=new URL(file+(location.search||''),location.href).href;
  raw.href=abs;raw.target='_blank';raw.style.display='';
  if(kind==='wx'){
    /* v11.4 微信官方禁止个人收款码长按识别/网页唤起，唯一可行路径：保存图片→微信扫一扫→从相册识别 */
    $('rwzTitle').textContent='微信付款 · 3 步走';
    steps.style.display='';
    steps.innerHTML=
      '<div class="st"><span class="n">1</span><span>长按下方收款码 → 点 <b>「保存图片」</b></span></div>'+
      '<div class="st"><span class="n">2</span><span>打开微信右上角 <b>「+」→「扫一扫」</b></span></div>'+
      '<div class="st"><span class="n">3</span><span>点扫一扫 <b>右下角「相册」</b> → 选刚存的图 → 付款</span></div>'+
      '<div class="warn">微信不支持直接识别个人收款码，必须用「扫一扫 → 相册」这条路，不是没设置好 🙏</div>';
    $('rwzTip').innerHTML=IN_WX?'按上面 3 步操作即可付款 · 保存不了就点上方「打开原图」再长按 🍵':'把图片保存到手机 → 打开微信扫一扫 → 从相册选图识别付款';
  }else{
    steps.style.display='none';
    $('rwzTitle').textContent='支付宝收款码';
    if(IN_WX){
      $('rwzTip').innerHTML='微信内无法直达支付宝：<br>点右上角 ··· 选「在浏览器打开」<br>再回来点「一键打开支付宝」即可';
    }else{
      $('rwzTip').innerHTML='手机点击下方按钮直达支付宝付款页<br>电脑打开会显示付款二维码，扫码即可';
      act.textContent='⚡ 一键打开支付宝';act.classList.add('on');
      act.onclick=()=>{location.href=RQ_ALI};
    }
  }
  $('rwZoom').classList.add('on');
}
$('rwzClose').onclick=()=>$('rwZoom').classList.remove('on');
$('rwWx').onclick=()=>rwOpen('wx');
$('rwAli').onclick=()=>rwOpen('ali');

/* ============ 访问量统计（云端 xs_visit）============ */
async function visitStat(){
  if(!cloud)return;
  try{
    let uid=localStorage.getItem('xs_uid');
    if(!uid){uid='u'+Math.random().toString(36).slice(2,10)+Date.now().toString(36);localStorage.setItem('xs_uid',uid)}
    const {data,error}=await cloud.database.rpc('xs_visit',{p_uid:uid});
    if(error||!data)return;
    const el=$('visitStat');
    if(el)el.innerHTML=`<b>访问量 ${data.pv}</b><b>访客 ${data.uv}</b><b>今日 ${data.pv_today}</b>`;
  }catch(e){}
}

ensureShop();renderLevel();renderPacks();renderQuick();renderSynth();renderCloudSave();visitStat();checkMyReview();setTimeout(()=>checkWanxiang(true),600);
/* 空存档提示找回：换微信/换设备后进度全空时提醒一次 */
if(location.hash!=='#admin'&&!(Object.keys(save.got||{}).length)&&!save.draws&&!localStorage.getItem('xs_restoreHint')){
  localStorage.setItem('xs_restoreHint','1');
  setTimeout(()=>toast('丢了存档？点底部 ⋯更多 → 玩法说明 → 云端存档，输原存档码找回'),1800);
}
/* 抽过卡但没开云备份的玩家：提醒开启，防丢档 */
if(location.hash!=='#admin'&&save.draws>=10&&!(save.cloud&&save.cloud.on)&&!localStorage.getItem('xs_cloudHint')){
  localStorage.setItem('xs_cloudHint','1');
  setTimeout(()=>toast('怕丢卡？⋯更多 → 玩法说明 底部 ☁ 云端存档，设个存档码自动备份'),2600);
}
/* v9.38 体验服新手引导：测试服卡面特效不再藏起来，首次进入直接告诉你按钮在哪 */
if(betaFxOn()&&location.hash!=='#admin'&&!localStorage.getItem('xs_betaFxHint')){
  localStorage.setItem('xs_betaFxHint','1');
  setTimeout(()=>toast('🧪 体验服：图鉴里点开任意一张卡，卡上有「✨ 卡面特效」按钮，流光/极光/滤镜随便试'),2000);
}

/* ============ ⚔ 抽卡对战 · 田忌赛马（v9.37）============
   规则：入场 5000 蔓，各开一个「对战包」（10 张 SR/SSR/UR 相声演员卡，无作品无搭档）。
   前 3 局每局各选 3 张按阵位暗排对位，赢一局 +1 分；第 4 局只剩最后一张，权重 ×2。
   前 3 局全胜直接赢；只要丢过一局，终局这张牌就能翻盘。
   战力 = 稀有度 + 辈分 + 羁绊，全部本地预推演计算（无服务器 AI 参与）：
   辈分：从祖师爷（朱绍文/张三禄）沿师承谱 BFS 出代数，辈分越高越压场；
   羁绊：同队黄金搭档 +20 / 师徒同心 +18 / 同门师兄弟 +12；
   对位克制：压住对面的徒弟 +30，对上自己的师父 −12，同门对位 +6。 */
const BT_FEE=5000,BT_PRIZE=10000;
const BT_BASE={SR:90,SSR:105,UR:120};/* v9.40 档位收窄：稀有度不再是碾压项 */
const BT_MASTER_OF={},BT_CHILD={},BT_PARTNERS={};
(function btBuildRel(){
  (typeof MASTERS!=='undefined'?MASTERS:[]).forEach(p=>{const m=p[0],a=p[1];if(!m||!a)return;
    if(!BT_MASTER_OF[a])BT_MASTER_OF[a]=m;(BT_CHILD[m]=BT_CHILD[m]||[]).push(a)});
  (typeof PAIRS!=='undefined'?PAIRS:[]).forEach(p=>{const a=p[0],b=p[1];if(!a||!b)return;
    (BT_PARTNERS[a]=BT_PARTNERS[a]||[]).push(b);(BT_PARTNERS[b]=BT_PARTNERS[b]||[]).push(a)});
})();
const BT_GEN={};
(function btGenBFS(){
  const roots=[];
  Object.keys(BT_CHILD).forEach(m=>{if(!BT_MASTER_OF[m])roots.push(m)});
  ['朱绍文','张三禄'].forEach(n=>roots.push(n));
  const seen={},q=roots.map(n=>[n,0]);
  while(q.length){
    const it=q.shift(),n=it[0],g=it[1];
    if(seen[n])continue;seen[n]=1;
    if(BT_GEN[n]==null||g<BT_GEN[n])BT_GEN[n]=g;
    (BT_CHILD[n]||[]).forEach(c=>{if(!seen[c])q.push([c,g+1])});
  }
})();
function btGenOf(name){const g=BT_GEN[name];return g==null?7:g}
function btPack(){
  const pool=ALL.filter(c=>c.type==='actor'&&['SR','SSR','UR'].includes(c.rare)&&!EXCL_KEYS.includes(c.key)&&!(save.blacklist||[]).includes(c.key));
  const used={},out=[];let guard=0;
  const roll=()=>{const r=Math.random();return r<.75?'SR':r<.95?'SSR':'UR'};/* v9.38 SSR/UR 下调：75/20/5 */
  while(out.length<10&&guard++<600){
    const rare=roll();
    let cand=pool.filter(c=>c.rare===rare&&!used[c.key]);
    if(!cand.length)cand=pool.filter(c=>!used[c.key]);
    if(!cand.length)break;
    const c=cand[Math.floor(Math.random()*cand.length)];used[c.key]=1;out.push(c);
  }
  return out;
}
function btSquad(cards,oppCards){
  const n=cards.length;
  const base=cards.map(c=>BT_BASE[c.rare]||100);
  const genB=cards.map(c=>Math.max(0,(12-btGenOf(c.name))*3));/* v9.40 辈分最高 +33、最低 +6，一眼看懂 */
  const gen=cards.map(c=>btGenOf(c.name));
  const bond=cards.map(()=>0),clash=cards.map(()=>0);
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    const A=cards[i].name,B=cards[j].name;
    if((BT_PARTNERS[A]||[]).indexOf(B)>=0){bond[i]+=16;bond[j]+=16}          /* 黄金搭档同队 */
    else if(BT_MASTER_OF[A]===B||BT_MASTER_OF[B]===A){bond[i]+=14;bond[j]+=14}/* 师徒同心 */
    else if(BT_MASTER_OF[A]&&BT_MASTER_OF[A]===BT_MASTER_OF[B]){bond[i]+=9;bond[j]+=9}/* 同门师兄弟 */
  }
  for(let i=0;i<n;i++){
    const A=cards[i].name;
    (oppCards||[]).forEach(o=>{const B=o.name;
      if(BT_MASTER_OF[B]===A)clash[i]+=22;               /* 我是对面这张的师父：压徒弟 */
      else if(BT_MASTER_OF[A]===B)clash[i]-=10;          /* 对面是我师父：畏手畏脚 */
      else if(BT_MASTER_OF[A]&&BT_MASTER_OF[A]===BT_MASTER_OF[B])clash[i]+=5; /* 同门知根知底 */
    });
  }
  /* v9.38 拆项返回：base/genB/bond/clash 分项展示，p 仍为总战力，b 为羁绊+克制合计（兼容旧引用） */
  return cards.map((c,i)=>({p:base[i]+genB[i]+bond[i]+clash[i],gen:gen[i],b:bond[i]+clash[i],base:base[i],genB:genB[i],bond:bond[i],clash:clash[i]}));
}
/* btFight 永远以「a 侧」视角返回每阵位 a 是否获胜；平战力时辈分高（代数小）者胜，再平按名字序（双方各自本地计算结果一致） */
function btFight(aCards,bCards){
  const A=btSquad(aCards,bCards),B=btSquad(bCards,aCards),r=[];
  for(let i=0;i<aCards.length;i++){
    let aw;
    if(A[i].p!==B[i].p)aw=A[i].p>B[i].p;
    else if(A[i].gen!==B[i].gen)aw=A[i].gen<B[i].gen;
    else aw=String(aCards[i].name)<=String(bCards[i].name);
    r.push(aw);
  }
  return {A,B,r};
}
function btMiniCell(c,selNo,dis){
  return `<div class="tenCell set-${c.rare}${selNo?' sel':''}${dis?'':''}" style="opacity:${dis?'.45':'1'}">${tenCardHtml(c)}${selNo?`<div class="selNo">${selNo}</div>`:''}</div>`;
}
/* ---------- 控制器 ---------- */
const BT={mode:null,rowId:null,room:null,side:null,myHand:[],st:null,timer:null,sel:[],busy:false,revealSeen:{},queueRowId:null,queueT0:0,bag:false};
const btOther=()=>BT.side==='p1'?'p2':'p1';
function battleOpen(){BT.mode=null;stopPoll();renderBattleLobby();$('battleSheet').classList.add('on')}
$('battleBtn').onclick=battleOpen;
if(!XS_BETA_BUILD){const bb=$('battleBtn');if(bb)bb.style.display='none'}/* 正式服：对战入口下线 */
function stopPoll(){if(BT.timer){clearInterval(BT.timer);BT.timer=null}}
function startPoll(fn){stopPoll();BT.timer=setInterval(fn||btPollOnce,1800)}
function btPay(){
  if((save.man|0)<BT_FEE){toast('入场费 5000 蔓还不够，先去蔓市攒一攒');return false}
  save.man-=BT_FEE;persist();renderLevel();toast('已付入场费 5000 蔓');return true;
}
function btRefund(){save.man+=BT_FEE;persist();renderLevel();toast('入场费已退回');save.battle=null;persist()}
function btSaveLocal(){
  save.battle=BT.mode==='pvp'?{rowId:BT.rowId,room:BT.room,side:BT.side,hand:BT.myHand.map(c=>c.key)}:null;
  persist();
}
function btNewSt(dev){return {v:1,round:1,final:false,phase:'pick',reveal:null,winner:null,
  p1:{dev:dev||null,commit:null,commitAt:0,score:0,used:[],bag:false,hand:null},
  p2:{dev:null,commit:null,commitAt:0,score:0,used:[],bag:false,hand:null}}}
/* ---------- 大厅 ---------- */
function renderBattleLobby(){
  stopPoll();BT.mode='lobby';
  const b=$('battleBody');
  const resume=save.battle&&save.battle.rowId;
  b.innerHTML=`<div class="btWrap" style="text-align:center">
    <div class="sheetHead" style="justify-content:space-between"><h2>⚔ 卡牌对战 · 田忌赛马</h2><div class="closeBtn" data-close>×</div></div>
    <div class="btHero">双方各花 <b style="color:#9e2b20">5000 蔓</b> 入场，各开一个<b>对战包</b>：10 张 SR 及以上相声演员卡（SR/SSR/UR，全是角儿，无作品无搭档）。<br>
    前 3 局每局各挑 3 张、按阵位暗排对位厮杀，赢一局 +1 分；<b>第 4 局只剩最后一张，权重 ×2</b>。前 3 局全胜直接获胜；只要丢过一局，终局这张牌就能翻盘。<br>
    <b>场力</b>（游戏化设定，<b>不代表任何演员的艺术水平</b>）＝稀有度 + 辈分 + 羁绊：<b>黄金搭档</b>同队 +16、<b>师徒同心</b> +14、<b>同门师兄弟</b> +9；对位时压住自己的徒弟 +22，撞上自己的师父 −10。辈分越靠前越压场。<br>
    胜者赢走双方入场费共 <b style="color:#8a5a12">10000 蔓</b>。</div>
    ${resume?`<button class="abtn" id="btResume" style="width:100%;height:44px;margin-bottom:9px">↩ 继续上次对局（房间 ${save.battle.room}）</button>`:''}
    <div style="display:grid;gap:9px">
      <button class="btnGold" id="btBot" style="height:46px">🤖 免费对练 · 人机（不出蔓不赢蔓）</button>
      <button class="btnGold" id="btMatch" style="height:46px">🎯 匹配对战 · 5000 蔓入场</button>
      <button class="btnGray" id="btHost" style="height:44px">👥 好友码 · 开房间（5000 蔓）</button>
      <button class="btnGray" id="btJoin" style="height:44px">🔑 好友码 · 加入房间（5000 蔓）</button>
    </div>
    <div id="btLobbyMsg" style="margin-top:10px"></div>
  </div>`;
  b.querySelector('[data-close]').onclick=()=>{$('battleSheet').classList.remove('on');stopPoll()};
  $('btBot').onclick=()=>{BT.mode='bot';BT.myHand=btPack();BT.st=btBotSt();BT.revealSeen={};BT.wordSeen={};showVs(()=>renderBattlePick())};
  $('btMatch').onclick=btMatchmake;
  $('btHost').onclick=btHost;
  $('btJoin').onclick=btJoinUI;
  const rs=$('btResume');if(rs)rs.onclick=btResume;
}
function btBotSt(){
  return {v:1,round:1,final:false,phase:'pick',reveal:null,winner:null,
    myHand:BT.myHand.map(c=>c.key),oppHand:btPack().map(c=>c.key),
    myUsed:[],oppUsed:[],myCommit:null,oppCommit:null,myScore:0,oppScore:0,myCommitAt:0,myBag:false,oppBag:false};
}
/* ---------- 匹配对战 ---------- */
async function btMatchmake(){
  if(!btPay())return;
  const msg=$('btLobbyMsg');
  try{
    const {data:qs,error}=await cloud.database.from('xs_battle').select('*').eq('status','queue').order('id',{ascending:true}).limit(15);
    if(error)throw error;
    const cand=(qs||[]).find(r=>r.p1_dev!==LIN_DEV);
    if(cand){
      msg.textContent='发现正在排队的对手，进入中…';
      const {data:up,error:e2}=await cloud.database.from('xs_battle').update({p2_dev:LIN_DEV,status:'playing',updated_at:new Date().toISOString()}).eq('id',cand.id).is('p2_dev',null).select();
      if(!e2&&up&&up.length){
        const row=up[0],st=row.st||btNewSt();
        st.p2.dev=LIN_DEV;
        try{await cloud.database.from('xs_battle').update({st}).eq('id',row.id)}catch(_){}
        BT.mode='pvp';BT.side='p2';BT.rowId=row.id;BT.room=row.room;BT.myHand=btPack();BT.st=st;BT.revealSeen={};BT.wordSeen={};
        btSaveLocal();showVs(()=>renderBattlePick());startPoll();return;
      }
    }
    /* 无人排队：自己挂进队列 */
    const st=btNewSt(LIN_DEV);
    const {data,error:e3}=await cloud.database.from('xs_battle').insert({room:'MM'+Date.now().toString(36).slice(-5).toUpperCase(),status:'queue',p1_dev:LIN_DEV,st}).select();
    if(e3)throw e3;
    BT.queueRowId=data[0].id;BT.queueT0=Date.now();
    renderQueueWaiting();startPoll(btQueuePoll);
  }catch(e){btRefund();toast('匹配失败：'+((e&&e.message)||'网络异常'))}
}
function renderQueueWaiting(){
  const b=$('battleBody');
  b.innerHTML=`<div class="btWrap" style="text-align:center">
    <div class="sheetHead" style="justify-content:space-between"><h2>🎯 匹配对战</h2><div class="closeBtn" data-close>×</div></div>
    <div style="padding:36px 0 24px"><span class="spin" style="width:28px;height:28px;border-width:3px"></span>
      <div style="margin-top:16px;font:700 14px var(--kai);color:#5d5442">正在全网匹配对手…</div>
      <div style="margin-top:6px;font-size:11px;color:#9a8a72;font-family:var(--kai)">对手加入后立即开战 · 等太久可取消退款</div></div>
    <button class="abtn ared" id="btQueueCancel" style="width:100%;height:42px">✕ 取消匹配（退回 5000 蔓）</button>
  </div>`;
  b.querySelector('[data-close]').onclick=()=>{$('battleSheet').classList.remove('on')};
  $('btQueueCancel').onclick=async()=>{
    stopPoll();
    try{await cloud.database.from('xs_battle').delete().eq('id',BT.queueRowId)}catch(_){}
    btRefund();BT.mode=null;renderBattleLobby();
  };
}
async function btQueuePoll(){
  if(!BT.queueRowId)return;
  try{
    const {data,error}=await cloud.database.from('xs_battle').select('*').eq('id',BT.queueRowId).limit(1);
    if(error||!data||!data.length)return;
    const row=data[0];
    if(row.status==='playing'&&row.p2_dev){
      BT.mode='pvp';BT.side='p1';BT.rowId=row.id;BT.room=row.room;
      BT.myHand=btPack();BT.st=row.st||btNewSt(LIN_DEV);BT.st.p1.dev=LIN_DEV;BT.revealSeen={};BT.wordSeen={};
      try{await cloud.database.from('xs_battle').update({st:BT.st}).eq('id',row.id)}catch(_){}
      btSaveLocal();showVs(()=>renderBattlePick());startPoll();toast('🎯 对手已匹配，开战！');
    }else if(Date.now()-BT.queueT0>120000){
      stopPoll();
      try{await cloud.database.from('xs_battle').delete().eq('id',BT.queueRowId)}catch(_){}
      btRefund();BT.mode=null;renderBattleLobby();toast('匹配超时（2 分钟无人加入），入场费已退回');
    }
  }catch(_){}
}
/* ---------- 好友码 ---------- */
function btHost(){
  if(!btPay())return;
  const code=Array.from({length:4},()=>'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*31)]).join('');
  BT.mode='pvp';BT.side='p1';BT.room=code;BT.myHand=btPack();BT.st=btNewSt(LIN_DEV);BT.revealSeen={};BT.wordSeen={};
  (async()=>{
    try{
      const {data,error}=await cloud.database.from('xs_battle').insert({room:code,status:'waiting',p1_dev:LIN_DEV,st:BT.st}).select();
      if(error)throw error;
      BT.rowId=data[0].id;btSaveLocal();
      renderBattleWaitFriend();
    }catch(e){BT.mode=null;btRefund();toast('创建房间失败：'+((e&&e.message)||'网络异常'))}
  })();
}
function renderBattleWaitFriend(){
  const b=$('battleBody');
  b.innerHTML=`<div class="btWrap" style="text-align:center">
    <div class="sheetHead" style="justify-content:space-between"><h2>👥 好友码对战</h2><div class="closeBtn" data-close>×</div></div>
    <div style="font-size:12px;color:#5d5442;font-family:var(--kai)">把好友码发给朋友，他点「加入房间」输入即可开战</div>
    <div class="btCode">${BT.room}</div>
    <button class="abtn" id="btCopyCode" style="width:100%;height:40px;margin-bottom:10px">📋 复制好友码</button>
    <div style="padding:10px 0 18px"><span class="spin" style="width:24px;height:24px;border-width:3px"></span>
      <div style="margin-top:12px;font:700 13px var(--kai);color:#5d5442">等待对手加入…</div></div>
    <button class="abtn ared" id="btHostCancel" style="width:100%;height:42px">✕ 取消房间（退回 5000 蔓）</button>
  </div>`;
  b.querySelector('[data-close]').onclick=()=>{$('battleSheet').classList.remove('on')};
  $('btCopyCode').onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(BT.room).then(()=>toast('好友码已复制')).catch(()=>toast(BT.room))};
  $('btHostCancel').onclick=async()=>{
    stopPoll();
    try{await cloud.database.from('xs_battle').delete().eq('id',BT.rowId)}catch(_){}
    btRefund();BT.mode=null;renderBattleLobby();
  };
  startPoll(async()=>{
    try{
      const {data,error}=await cloud.database.from('xs_battle').select('*').eq('id',BT.rowId).limit(1);
      if(error||!data||!data.length)return;
      const row=data[0];
      if(row.p2_dev&&row.status!=='waiting'){
        BT.st=row.st||BT.st;BT.st.p2.dev=row.p2_dev;
        showVs(()=>renderBattlePick());startPoll();toast('⚔ 对手已就位，开战！');
      }
    }catch(_){}
  });
}
function btJoinUI(){
  const box=$('btLobbyMsg');
  box.innerHTML=`<div style="display:flex;gap:8px;justify-content:center">
    <input id="btJoinCode" placeholder="输入 4 位好友码" maxlength="4" style="width:150px;height:40px;border:1px solid #c9b28a;border-radius:10px;background:#fffdf6;font:800 16px var(--kai);text-align:center;letter-spacing:4px;text-transform:uppercase">
    <button class="abtn" id="btJoinGo" style="height:40px">加入</button></div>`;
  $('btJoinGo').onclick=()=>btJoin($('btJoinCode').value.trim().toUpperCase());
  $('btJoinCode').addEventListener('keydown',e=>{if(e.key==='Enter')btJoin($('btJoinCode').value.trim().toUpperCase())});
  $('btJoinCode').focus();
}
async function btJoin(code){
  if(!code||code.length<3){toast('请输入好友码');return}
  if(!btPay())return;
  try{
    const {data,error}=await cloud.database.from('xs_battle').select('*').eq('room',code).order('id',{ascending:false}).limit(1);
    if(error)throw error;
    const row=data&&data[0];
    if(!row){btRefund();toast('没有找到这个房间，检查一下好友码');return}
    if(row.p1_dev===LIN_DEV){btRefund();toast('这是你自己开的房间');return}
    if(row.p2_dev&&row.p2_dev!==LIN_DEV){btRefund();toast('房间已满（2 人）');return}
    if(row.phase_done||(row.st&&row.st.phase==='done')){btRefund();toast('这局已经结束了');return}
    const {data:up,error:e2}=await cloud.database.from('xs_battle').update({p2_dev:LIN_DEV,status:'playing',updated_at:new Date().toISOString()}).eq('id',row.id).is('p2_dev',null).select();
    if(e2||!up||!up.length){btRefund();toast('手慢了，房间刚被人加入');return}
    const st=row.st||btNewSt(row.p1_dev);
    st.p2.dev=LIN_DEV;
    try{await cloud.database.from('xs_battle').update({st}).eq('id',row.id)}catch(_){}
    BT.mode='pvp';BT.side='p2';BT.rowId=row.id;BT.room=code;BT.myHand=btPack();BT.st=st;BT.revealSeen={};BT.wordSeen={};
    btSaveLocal();showVs(()=>renderBattlePick());startPoll();toast('⚔ 已加入房间，开战！');
  }catch(e){btRefund();toast('加入失败：'+((e&&e.message)||'网络异常'))}
}
async function btResume(){
  const sv=save.battle;if(!sv)return;
  try{
    const {data,error}=await cloud.database.from('xs_battle').select('*').eq('id',sv.rowId).limit(1);
    if(error||!data||!data.length){toast('对局已不存在');save.battle=null;persist();renderBattleLobby();return}
    const row=data[0];
    if(row.st&&row.st.phase==='done'){toast('这局已经结束了');save.battle=null;persist();renderBattleLobby();return}
    BT.mode='pvp';BT.side=sv.side;BT.rowId=sv.rowId;BT.room=sv.room;
    BT.myHand=(sv.hand||[]).map(k=>ALL.find(x=>x.key===k)).filter(Boolean);
    BT.st=row.st;BT.revealSeen={};BT.wordSeen={};
    if(!BT.myHand.length){toast('本地手牌丢失，无法继续');return}
    renderBattlePick();startPoll();toast('↩ 已回到对局');
  }catch(e){toast('恢复失败：'+((e&&e.message)||'网络异常'))}
}
/* ---------- 云端同步 ---------- */
async function btWriteCommit(keys,bag){
  BT.pendingCommit=keys;/* 提交在途标记：被并发写覆盖丢失时由轮询自动重写 */
  BT.busy=true;
  try{
    const {data,error}=await cloud.database.from('xs_battle').select('*').eq('id',BT.rowId).limit(1);
    if(error||!data||!data.length)throw new Error('读档失败');
    const remote=data[0].st||btNewSt();
    if(remote.round!==BT.st.round){BT.pendingCommit=null;BT.st=remote;BT.busy=false;btRender();return}
    const merged=JSON.parse(JSON.stringify(remote));
    merged[BT.side].commit=keys;merged[BT.side].commitAt=Date.now();merged[BT.side].bag=!!bag;
    await cloud.database.from('xs_battle').update({st:merged,updated_at:new Date().toISOString()}).eq('id',BT.rowId);
    BT.st=merged;
  }catch(e){toast('同步失败：'+((e&&e.message)||'网络异常')+' · 请重试出阵')}
  BT.busy=false;btRender();
}
async function btResolveIfBoth(){
  /* 只有 p1（房主/匹配发起方）执行结算，双方读同一份结果，天然一致 */
  if(BT.side!=='p1'||!BT.st||BT.st.phase!=='pick')return;
  const a=BT.st.p1.commit,b=BT.st.p2.commit;
  if(!a||!b)return;
  const ca=a.map(k=>ALL.find(x=>x.key===k)).filter(Boolean);
  const cb=b.map(k=>ALL.find(x=>x.key===k)).filter(Boolean);
  if(ca.length!==cb.length)return;
  const f=btFight(ca,cb);
  /* v9.40 修正：终局只出 1 张牌，胜线不能还是「赢 2 阵」——否则最后一局战力再高也必输 */
  const winThr=Math.ceil(ca.length/2);
  const p1Round=f.r.filter(Boolean).length>=winThr;
  const st=JSON.parse(JSON.stringify(BT.st));
  const isFinal=st.final;
  const p1Bag=!!st.p1.bag,p2Bag=!!st.p2.bag;
  st.reveal={round:st.round,final:isFinal,slots:ca.map((c,i)=>({a:c,b:cb[i],ap:f.A[i].p,bp:f.B[i].p,
    abr:[f.A[i].base,f.A[i].genB,f.A[i].bond,f.A[i].clash],bbr:[f.B[i].base,f.B[i].genB,f.B[i].bond,f.B[i].clash],aw:f.r[i]}))};
  st.p1.used=st.p1.used.concat(a);st.p2.used=st.p2.used.concat(b);
  st.hist=(st.hist||[]).concat(p1Round?'p1':'p2');
  const basePts=isFinal?2:1;
  if(p1Round)st.p1.score+=basePts*(p1Bag?2:1);else st.p2.score+=basePts*(p2Bag?2:1);
  st.p1.commit=null;st.p2.commit=null;st.p1.commitAt=0;st.p2.commitAt=0;st.p1.bag=false;st.p2.bag=false;
  if(isFinal||st.p1.score>=3||st.p2.score>=3){st.phase='done';st.winner=st.p1.score>st.p2.score?'p1':'p2'}
  else{st.round++;st.final=st.round===4}
  BT.st=st;BT.pendingCommit=null;
  try{await cloud.database.from('xs_battle').update({st,updated_at:new Date().toISOString()}).eq('id',BT.rowId)}catch(e){}
  btRender();
}
async function btPollOnce(){
  if(BT.mode!=='pvp'||!BT.rowId||BT.busy)return;
  try{
    const {data,error}=await cloud.database.from('xs_battle').select('*').eq('id',BT.rowId).limit(1);
    if(error||!data||!data.length)return;
    const remote=data[0].st;
    if(!remote)return;
    if(!BT.st||remote.round!==BT.st.round||remote.phase!==BT.st.phase){
      /* 局数/阶段前进：采纳云端，清掉本地在途提交 */
      if(remote.round!==BT.st.round)BT.pendingCommit=null;
      BT.st=remote;
      if(remote.phase==='done')btSettle();
      btRender();
      if(remote.phase==='pick')setTimeout(btResolveIfBoth,300);
    }else if(remote.phase==='pick'&&remote.p1.commit&&remote.p2.commit){
      BT.st=remote;setTimeout(btResolveIfBoth,300);
    }else if(remote.phase==='pick'&&BT.pendingCommit&&!remote[BT.side].commit){
      /* 我的提交被对方并发写覆盖 → 自动重写 */
      BT.st=remote;btWriteCommit(BT.pendingCommit);
    }
  }catch(_){}
}
function btJudgeTimeout(){
  /* 对方 60 秒不出阵可判胜 */
  const my=BT.st[BT.side],op=BT.st[btOther()];
  return my&&my.commit&&!op.commit&&my.commitAt&&Date.now()-my.commitAt>60000;
}
async function btClaimWin(){
  if(!btJudgeTimeout())return;
  const st=JSON.parse(JSON.stringify(BT.st));
  st.phase='done';st.winner=BT.side;st.judged=true;
  BT.st=st;
  try{await cloud.database.from('xs_battle').update({st,updated_at:new Date().toISOString()}).eq('id',BT.rowId)}catch(_){}
  btSettle();btRender();
}
function btSettle(){
  const st=BT.st;
  if(!st||st.phase!=='done'||BT.settled)return;
  BT.settled=true;
  save.battle=null;persist();
  if(st.winner===BT.side){
    save.man+=BT_PRIZE;persist();renderLevel();
    setTimeout(()=>toast('🏆 胜利！赢走双方入场费 +10000 蔓'),400);
    checkAch();
  }
}
/* ---------- 渲染 ---------- */
function btMyRemaining(){
  if(BT.mode==='bot')return BT.myHand.filter(c=>BT.st.myUsed.indexOf(c.key)<0);
  return BT.myHand.filter(c=>BT.st[BT.side].used.indexOf(c.key)<0);
}
function btMyScore(){return BT.mode==='bot'?BT.st.myScore:BT.st[BT.side].score}
function btOppScore(){return BT.mode==='bot'?BT.st.oppScore:BT.st[btOther()].score}
function btRender(){
  if(!BT.st){renderBattleLobby();return}
  if(BT.st.phase==='done'){btSettle();renderBattleDone()}
  else if(BT.st.reveal&&!BT.revealSeen[BT.st.reveal.round])renderBattleReveal();
  else renderBattlePick();
}
function renderBattlePick(){
  const st=BT.st,b=$('battleBody');
  const isFinal=BT.mode==='bot'?st.round===4:st.final;
  const need=isFinal?1:3;
  const remaining=btMyRemaining();
  if(isFinal&&remaining.length===1&&!BT.sel.filter(Boolean).length)BT.sel=[remaining[0].key];
  const committed=BT.mode==='bot'?st.myCommit:st[BT.side].commit;
  const oppCommit=BT.mode==='bot'?st.oppCommit:(st[btOther()]?st[btOther()].commit:null);
  const head=`<div class="sheetHead" style="justify-content:space-between"><h2>⚔ 对战 <span class="btRound">第 ${st.round}/4 局${isFinal?' · 终局 ×2':''}</span></h2><div class="closeBtn" data-close>×</div></div>
    <div class="btScore"><span class="btPill me">我 ${btMyScore()}</span><span class="btRound">VS</span><span class="btPill">对方 ${btOppScore()}</span></div>`;
  const boardHtml=(myKeys,oppKeys,myFace)=>{
    const oppReady=!!oppKeys&&oppKeys.filter(Boolean).length>0;
    return `<div class="btBoard">
      <div class="btRowLab">对 方${oppReady?' · 已出阵':''}</div>
      <div class="btRow">${Array.from({length:need},(_,i)=>oppKeys&&oppKeys[i]
        ?`<div class="btSlot oppFilled"><img src="${CBACK}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:8px"></div>`
        :`<div class="btSlot">？</div>`).join('')}</div>
      <div class="btMid"></div>
      <div class="btRowLab">我 方 · 把卡拖上桌（阵位＝对位）</div>
      <div class="btRow">${Array.from({length:need},(_,i)=>{
        const k=myKeys&&myKeys[i],c=k?(remaining.find(x=>x.key===k)||ALL.find(x=>x.key===k)):null;
        return `<div class="btSlot${c?' filled':''}" data-i="${i}">${c?btMiniCell(c,i+1):['一','二','三'][i]}</div>`}).join('')}</div>
    </div>`;
  };
  if(committed){
    /* 已出阵等待对方：我方亮牌可见，对方未亮则显示卡背/问号 */
    const myKeys=committed;
    const wait=`${head}
      ${boardHtml(myKeys,oppCommit,true)}
      <div style="text-align:center;padding:10px 0"><span class="spin"></span>
        <div style="margin-top:10px;font:700 13px var(--kai);color:#5d5442">已出阵 · 等待对方亮牌…</div></div>
      ${btJudgeTimeout()?'<button class="abtn ared" id="btJudge" style="width:100%;height:42px">⏱ 对方超时 60 秒 · 判我获胜</button>':''}`;
    b.innerHTML=`<div class="btWrap">${wait}</div>`;
    b.querySelector('[data-close]').onclick=()=>{$('battleSheet').classList.remove('on')};
    const j=$('btJudge');if(j)j.onclick=btClaimWin;
    return;
  }
  const revealBar=st.reveal?`<div class="btLog">上一局：${st.reveal.slots.filter(s=>s.aw).length} : ${st.reveal.slots.filter(s=>!s.aw).length} · 当前比分 ${btMyScore()} : ${btOppScore()}</div>`:'';
  const slots=Array.from({length:need},(_,i)=>{const k=BT.sel[i];return k&&remaining.some(c=>c.key===k)?k:null});
  const sel=slots.filter(Boolean);
  /* v9.40 情报：对方手里公开的一张牌（双方各自公开一张底牌，田忌赛马才有得算） */
  const oppUsedKeys=(BT.mode==='bot'?st.oppUsed:((st[btOther()]||{}).used||[]));
  const oppHandAll=(BT.mode==='bot'?st.oppHand:((st[btOther()]||{}).hand||[]));
  const oppHandKeys=(oppHandAll||[]).filter(k=>oppUsedKeys.indexOf(k)<0);
  const peekC=oppHandKeys.length?ALL.find(c=>c.key===oppHandKeys[Math.min(st.round-1,oppHandKeys.length-1)]):null;
  const intel=`<div class="btIntel">
    <div class="btIntelT">👁 对方情报 · 已亮出的一张底牌</div>
    ${peekC?`<div class="btIntelC"><div class="tenCell set-${peekC.rare}">${tenCardHtml(peekC)}</div><span>${ovEsc(peekC.name)} · ${peekC.rare} · 第${btGenOf(peekC.name)}代</span></div>`
      :`<div class="btIntelC dim">对方还没亮牌 · 先按自己的牌排阵</div>`}
    <div class="btIntelT" style="margin-top:6px">对方已出 ${oppUsedKeys.length} 张${oppHandKeys.length?' · 手里还有 '+oppHandKeys.length+' 张':''}</div>
  </div>`;
  b.innerHTML=`<div class="btWrap">${head}${revealBar}
    ${boardHtml(slots,oppCommit,false)}
    <div class="btHint" style="text-align:center;font-size:10px;color:#9a8a72;font-family:var(--kai);margin-bottom:6px">${isFinal?'终局：最后一张自动出战，权重 ×2':'按住卡拖到桌上阵位，或点卡上阵（一阵对一阵 · 田忌赛马排阵是胜负关键）'}</div>
    ${intel}
    <div class="btHand">${remaining.map(c=>{const i=slots.indexOf(c.key);return btMiniCell(c,i>=0?i+1:null,sel.length>=need&&i<0)}).join('')}</div>
    <button class="btBagBtn${BT.bag?' on':''}" id="btBag">${BT.bag?'💥 已押包袱 · 本局得分×2（输了对面也×2）':'💥 押包袱 · 本局得分×2（赌一把，输了对面也×2）'}</button>
    <button class="btnGold" id="btGo" style="width:100%;height:46px;margin-top:8px">${sel.length>=need?'⚔ 出阵':'选满 '+need+' 张后出阵'}</button>
  </div>`;
  b.querySelector('[data-close]').onclick=()=>{$('battleSheet').classList.remove('on')};
  const bagBtn=$('btBag');if(bagBtn)bagBtn.onclick=()=>{BT.bag=!BT.bag;renderBattlePick();toast(BT.bag?'💥 押上包袱：本局得分×2':'已撤下包袱')};
  /* v9.38 拖卡上阵：按住卡拖到棋盘阵位（幽灵卡跟手），松手落位；轻点=依次上阵 */
  let dg=null,btTapLock=0;
  const clearHot=()=>document.querySelectorAll('.btSlot.hot').forEach(s=>s.classList.remove('hot'));
  const placeInSlot=(key,si)=>{
    const evicted=BT.sel[si]||null;
    const ki=BT.sel.indexOf(key);
    if(ki>=0)BT.sel.splice(ki,1);
    while(BT.sel.length<need)BT.sel.push(null);
    BT.sel[si]=key;
    if(evicted&&evicted!==key){
      const free=BT.sel.indexOf(null);
      if(free>=0)BT.sel[free]=evicted;
    }
    renderBattlePick();
  };
  const tapToggle=key=>{
    const idx=BT.sel.indexOf(key);
    if(idx>=0)BT.sel.splice(idx,1);
    else{
      let pos=BT.sel.indexOf(null);
      if(pos<0){if(BT.sel.filter(Boolean).length>=need)BT.sel.shift();pos=BT.sel.length}
      BT.sel[pos>=need?need-1:pos]=key;
    }
    renderBattlePick();
  };
  b.querySelectorAll('.btHand .tenCell').forEach((cell,i)=>{
    const c=remaining[i];
    cell.addEventListener('pointerdown',ev=>{
      if(ev.button!==0&&ev.pointerType==='mouse')return;
      dg={key:c.key,cell,sx:ev.clientX,sy:ev.clientY,moved:false,ghost:null};
      try{cell.setPointerCapture(ev.pointerId)}catch(e){}
    });
    cell.addEventListener('pointermove',ev=>{
      if(!dg||dg.cell!==cell)return;
      if(!dg.moved&&Math.abs(ev.clientX-dg.sx)+Math.abs(ev.clientY-dg.sy)>9){
        dg.moved=true;
        const g=document.createElement('div');g.className='btGhost';g.innerHTML=cell.innerHTML;
        document.body.appendChild(g);dg.ghost=g;
      }
      if(dg.moved){
        dg.ghost.style.left=ev.clientX+'px';dg.ghost.style.top=ev.clientY+'px';
        clearHot();
        const t=document.elementFromPoint(ev.clientX,ev.clientY);
        const slot=t&&t.closest('.btSlot');
        if(slot)slot.classList.add('hot');
      }
    });
    cell.addEventListener('pointerup',ev=>{
      if(!dg||dg.cell!==cell)return;
      if(dg.ghost)dg.ghost.remove();
      const wasMoved=dg.moved,key=dg.key;dg=null;clearHot();
      if(wasMoved){
        btTapLock=Date.now();/* 拖拽松手后的合成 click 不再触发选卡 */
        const t=document.elementFromPoint(ev.clientX,ev.clientY);
        const slot=t&&t.closest('.btSlot');
        if(slot)placeInSlot(key,+slot.dataset.i);
      }
    });
    cell.addEventListener('pointercancel',()=>{if(dg){dg.ghost&&dg.ghost.remove();dg=null;clearHot()}});
    cell.addEventListener('click',()=>{if(Date.now()-btTapLock<450)return;tapToggle(c.key)});
  });
  $('btGo').onclick=()=>{
    const keys=BT.sel.filter(k=>k&&remaining.some(c=>c.key===k));
    if(keys.length<need){toast('还没选满 '+need+' 张');return}
    if(BT.mode==='bot'){
      st.myCommit=keys;st.myCommitAt=Date.now();
      st.myBag=!!BT.bag;st.oppBag=Math.random()<0.3;BT.bag=false;
      const remBot=BT.myHand&&BT.st.oppHand.filter(k=>st.oppUsed.indexOf(k)<0);
      const pool=(remBot||[]).map(k=>ALL.find(x=>x.key===k)).filter(Boolean);
      const n=need;const picks=[];
      const cp=pool.slice();
      for(let i=0;i<n&&cp.length;i++)picks.push(cp.splice(Math.floor(Math.random()*cp.length),1)[0]);
      st.oppCommit=picks.map(c=>c.key);
      btBotResolve();
    }else{
      BT.sel=[];const bag=!!BT.bag;BT.bag=false;
      btWriteCommit(keys,bag).then(()=>setTimeout(btResolveIfBoth,400));
    }
  };
}
function btBotResolve(){
  const st=BT.st,isFinal=st.round===4;
  const ca=st.myCommit.map(k=>ALL.find(x=>x.key===k)).filter(Boolean);
  const cb=st.oppCommit.map(k=>ALL.find(x=>x.key===k)).filter(Boolean);
  const f=btFight(ca,cb);
  const winThr=Math.ceil(ca.length/2);   /* v9.40 同上：终局 1 张牌赢 1 阵即胜 */
  const meRound=f.r.filter(Boolean).length>=winThr;
  st.reveal={round:st.round,final:isFinal,slots:ca.map((c,i)=>({a:c,b:cb[i],ap:f.A[i].p,bp:f.B[i].p,
    abr:[f.A[i].base,f.A[i].genB,f.A[i].bond,f.A[i].clash],bbr:[f.B[i].base,f.B[i].genB,f.B[i].bond,f.B[i].clash],aw:f.r[i]}))};
  st.myUsed=st.myUsed.concat(st.myCommit);st.oppUsed=st.oppUsed.concat(st.oppCommit);
  st.hist=(st.hist||[]).concat(meRound?'me':'bot');
  const basePts=isFinal?2:1;
  if(meRound)st.myScore+=basePts*(st.myBag?2:1);else st.oppScore+=basePts*(st.oppBag?2:1);
  st.myCommit=null;st.oppCommit=null;st.myBag=false;st.oppBag=false;
  if(isFinal||st.myScore>=3||st.oppScore>=3){st.phase='done';st.winner=st.myScore>st.oppScore?'me':'bot'}
  else{st.round++;st.final=st.round===4}
  BT.revealSeen={};BT.wordSeen={};
  btRender();
}
/* ---------- v9.38 特效字 / 金色纸屑 / VS 开场 ---------- */
function btWord(txt,cls){
  const d=document.createElement('div');d.className='btWord'+(cls?' '+cls:'');d.textContent=txt;
  document.body.appendChild(d);setTimeout(()=>d.remove(),1900);
}
function btConfetti(n){
  const box=document.createElement('div');box.className='btGlows';
  const cols=['#f6d67a','#e8c982','#fff3cf','#a8f0d2','#ffd9ec'];
  for(let i=0;i<(n||26);i++){
    const s=document.createElement('i');
    s.style.left=(Math.random()*100)+'vw';
    s.style.background=cols[i%cols.length];
    s.style.animationDelay=(Math.random()*.5)+'s';
    s.style.animationDuration=(1.2+Math.random()*.9)+'s';
    box.appendChild(s);
  }
  document.body.appendChild(box);setTimeout(()=>box.remove(),2600);
}
async function btPublishHand(){
  if(BT.mode!=='pvp'||!BT.rowId||!BT.side)return;
  try{
    const {data}=await cloud.database.from('xs_battle').select('*').eq('id',BT.rowId).limit(1);
    if(!data||!data.length)return;
    const st=data[0].st;if(!st||!st[BT.side])return;
    st[BT.side].hand=BT.myHand.map(c=>c.key);
    await cloud.database.from('xs_battle').update({st}).eq('id',BT.rowId);
    BT.st=st;
  }catch(_){}
}
function showVs(cb){
  const b=$('battleBody');
  const opName=BT.mode==='bot'?'江湖人机':'对手';
  b.innerHTML=`<div class="btWrap">
    <div class="btVs"><div class="vsSide me">我方</div><div class="vsTag">VS</div><div class="vsSide op">${opName}</div></div>
    <div style="text-align:center;font:700 12px var(--kai);color:#8a7a62">双方各开对战包 · 田忌赛马开始</div></div>`;
  b.querySelector('[data-close]')&&0;
  if(BT.mode==='pvp')btPublishHand();
  setTimeout(cb,1500);
}
function renderBattleReveal(){
  const st=BT.st,r=st.reveal,b=$('battleBody');
  const meFirst=BT.mode==='bot'||BT.side==='p1';
  const myScore=btMyScore(),oppScore=btOppScore();
  const isFinal=r.final;
  /* 场力加减明细：基础 / 辈分 / 羁绊 / 克制 */
  const breakHtml=br=>{
    const seg=[`基础${br[0]}`];
    if(br[1])seg.push(`<span class="up">辈分+${br[1]}</span>`);
    if(br[2])seg.push(`<span class="${br[2]>0?'up':'dn'}">${br[2]>0?'羁绊':'内耗'}${br[2]>0?'+':''}${br[2]}</span>`);
    if(br[3])seg.push(`<span class="${br[3]>0?'up':'dn'}">克制${br[3]>0?'+':''}${br[3]}</span>`);
    return seg.join(' · ');
  };
  const pairHtml=(mine,opp,mp,op,mb,ob,iWin,slotIdx)=>`
    <div class="btPair ${iWin?'winSide':'lose'}" style="animation-delay:${slotIdx*.22}s">
      <div><div class="btFace">${btMiniCell(mine)}</div>
        <div class="btBreak"><b>${mp}</b><br>${breakHtml(mb)}</div></div>
      <div style="text-align:center;min-width:0">
        <div style="font:700 12px var(--kai);color:#8a5a12;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${ovEsc(mine.name)}</div>
        <div style="font:800 24px var(--kai);line-height:1.2;margin:4px 0">${iWin?'✅':'❌'}</div>
        <div style="font:700 12px var(--kai);color:#4a5a72;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${ovEsc(opp.name)}</div>
        <div style="font:600 9px var(--kai);color:#9a8a72;margin-top:3px">${isFinal?'终局 ×2':(slotIdx+1)+' 阵'}</div>
      </div>
      <div><div class="btFace">${btMiniCell(opp)}</div>
        <div class="btBreak"><b>${op}</b><br>${breakHtml(ob)}</div></div>
    </div>`;
  let cardsHtml='';
  if(isFinal){
    /* 终局牌大展示：真实卡面放大呈现 */
    const mine=meFirst?r.slots[0].a:r.slots[0].b,opp=meFirst?r.slots[0].b:r.slots[0].a;
    const mp=meFirst?r.slots[0].ap:r.slots[0].bp,op=meFirst?r.slots[0].bp:r.slots[0].ap;
    const iWin=meFirst?r.slots[0].aw:!r.slots[0].aw;
    cardsHtml=`<div style="font:800 13px var(--kai);color:#9e2b20;letter-spacing:3px;margin-top:6px">—— 终局牌 · 权重 ×2 ——</div>
      <div class="btFinalCard">${btMiniCell(mine)}</div>
      <div class="btBreak" style="font-size:12px">我的终局牌 <b>${ovEsc(mine.name)}</b> 场力 <b>${mp}</b> · ${breakHtml(meFirst?r.slots[0].abr:r.slots[0].bbr)}</div>
      <div class="btBreak" style="font-size:12px">对方终局牌 <b>${ovEsc(opp.name)}</b> 场力 <b>${op}</b> · ${breakHtml(meFirst?r.slots[0].bbr:r.slots[0].abr)}</div>
      <div style="font:900 26px var(--kai);margin-top:8px;color:${iWin?'#8a5a12':'#5d6672'}">${iWin?'✅ 终局获胜':'❌ 终局失利'}</div>`;
  }else{
    cardsHtml=`<div class="btReveal">${r.slots.map((s,i)=>{
      const mine=meFirst?s.a:s.b,opp=meFirst?s.b:s.a;
      const mp=meFirst?s.ap:s.bp,op=meFirst?s.bp:s.ap;
      const mb=meFirst?s.abr:s.bbr,ob=meFirst?s.bbr:s.abr;
      const iWin=meFirst?s.aw:!s.aw;
      return pairHtml(mine,opp,mp,op,mb,ob,iWin,i);
    }).join('')}</div>`;
  }
  const finalTag=isFinal?'<span class="btRound" style="color:#9e2b20">终局 ×2</span>':'';
  b.innerHTML=`<div class="btWrap" style="text-align:center">
    <div class="sheetHead" style="justify-content:space-between"><h2>⚔ 第 ${r.round} 局结算 ${finalTag}</h2><div class="closeBtn" data-close>×</div></div>
    <div class="btScore"><span class="btPill me">我 ${myScore}</span><span class="btRound">${isFinal?'终局':'第 '+r.round+' 局'}</span><span class="btPill">对方 ${oppScore}</span></div>
    ${cardsHtml}
    <div class="btLog">${st.phase==='done'?'':'胜负已分 · 点继续排下一阵'}</div>
    <button class="btnGold" id="btNext" style="width:100%;height:46px">${st.phase==='done'?'查看战报':'继续 →'}</button>
  </div>`;
  b.querySelector('[data-close]').onclick=()=>{$('battleSheet').classList.remove('on')};
  /* v9.38 特效字：羁绊大COMBO / 连胜 / 翻盘 / 终局取胜（每局只放一次） */
  if(!BT.wordSeen)BT.wordSeen={};
  if(!BT.wordSeen[r.round]){
    BT.wordSeen[r.round]=1;
    const myWinSide=BT.mode==='bot'?'me':BT.side;
    const oppWinSide=BT.mode==='bot'?'bot':btOther();
    const hist=st.hist||[];
    const iWonRound=hist[hist.length-1]===myWinSide;
    if(iWonRound){
      if(isFinal){
        const myBefore=myScore-2;
        if(myBefore<oppScore)btWord('惊天翻盘！','comeback');
        else if(hist.length===4&&hist.every(h=>h===myWinSide))btWord('横扫全胜！','combo');
        else btWord('终局取胜！','');
      }else{
        const arr=r.slots.map(s=>meFirst?s.abr:s.bbr);
        if(r.slots.length===3&&arr.every(x=>x&&x[2]>=12))btWord('羁绊大COMBO！','combo');
        else{
          let streak=0;for(let i=hist.length-1;i>=0;i--){if(hist[i]===myWinSide)streak++;else break}
          if(streak>=2)btWord('连胜 '+streak+' 局！','');
        }
      }
    }else if(isFinal){
      btWord('终局惜败…','loseW');
    }
  }
  $('btNext').onclick=()=>{BT.revealSeen[r.round]=1;if(BT.mode==='bot')btBotAdvance();else btRender()};
}
function btBotAdvance(){
  const st=BT.st;
  if(st.phase==='pick')btRender();
}
function renderBattleDone(){
  const st=BT.st,b=$('battleBody');
  const iWin=BT.mode==='bot'?st.winner==='me':st.winner===BT.side;
  const myScore=btMyScore(),oppScore=btOppScore();
  const judged=st.judged?'（对方超时判胜）':'';
  /* v9.38 终局牌展示：双方最后一张真实卡面 */
  const lastReveal=st.reveal&&st.reveal.final?st.reveal:null;
  const lastSlot=lastReveal?lastReveal.slots[0]:null;
  const meFirst=BT.mode==='bot'||BT.side==='p1';
  const finalHtml=lastSlot?(()=>{
    const mine=meFirst?lastSlot.a:lastSlot.b,opp=meFirst?lastSlot.b:lastSlot.a;
    return `<div style="font:800 12px var(--kai);color:#9e2b20;letter-spacing:3px;margin-top:10px">—— 双方终局牌 ——</div>
      <div style="display:flex;gap:14px;justify-content:center;align-items:center;margin:8px 0">
        <div style="width:104px"><div class="btFinalCard" style="width:100px;margin:0;animation:none"><div class="btFace" style="width:100px;height:138px">${btMiniCell(mine)}</div></div>
          <div style="font:700 12px var(--kai);color:#8a5a12;margin-top:6px">${ovEsc(mine.name)} · ${lastSlot.ap}</div></div>
        <div style="font:900 20px var(--kai);color:#c9963c">VS</div>
        <div style="width:104px"><div class="btFinalCard" style="width:100px;margin:0;animation:none"><div class="btFace" style="width:100px;height:138px">${btMiniCell(opp)}</div></div>
          <div style="font:700 12px var(--kai);color:#4a5a72;margin-top:6px">${ovEsc(opp.name)} · ${lastSlot.bp}</div></div>
      </div>`;
  })():'';
  b.innerHTML=`<div class="btWrap" style="text-align:center">
    <div class="sheetHead" style="justify-content:space-between"><h2>⚔ 战报</h2><div class="closeBtn" data-close>×</div></div>
    <div class="${iWin?'btDoneWin':'btDoneLose'}" style="font-size:52px;margin:14px 0 4px">${iWin?'🏆':'💪'}</div>
    <div style="font:900 24px var(--kai);letter-spacing:4px;color:${iWin?'#8a5a12':'#5d6672'}">${iWin?'胜利！':'惜败'}${BT.mode!=='bot'&&st.winner===BT.side&&(st.p1.score===3||st.p2.score===3)&&(st.p1.score===0||st.p2.score===0)?' · 横扫':''}</div>
    ${finalHtml}
    <div class="btScore" style="margin-top:10px"><span class="btPill me">我 ${myScore}</span><span class="btRound">终局${judged}</span><span class="btPill">对方 ${oppScore}</span></div>
    <div class="btLog">${iWin?(BT.mode==='bot'?'人机对练 · 不结算蔓':'赢走双方入场费 <b style="color:#8a5a12">+10000 蔓</b>！'):(BT.mode==='bot'?'再练一局，翻盘就在最后一张牌':'5000 蔓入场费敬对手，下把翻盘！')}</div>
    <div style="display:grid;gap:9px;margin-top:12px">
      <button class="btnGold" id="btAgain" style="height:46px">${BT.mode==='bot'?'🤖 再来一局':'⚔ 再战一局（5000 蔓）'}</button>
      <button class="btnGray" id="btBack" style="height:42px">返回大厅</button>
    </div>
    <div id="btDispute" style="margin-top:14px;text-align:left"></div>
  </div>`;
  b.querySelector('[data-close]').onclick=()=>{$('battleSheet').classList.remove('on')};
  if(iWin)btConfetti(30);
  /* v9.38 赛后异议：辈分有误 / 算法不对 / 其他问题，直达后台记录 */
  const dbox=$('btDispute');
  dbox.innerHTML=`<div style="border-top:1px dashed #c9b89a;padding-top:10px">
    <div style="font:600 12px var(--kai);color:#8a7a62;margin-bottom:6px">⚖ 对这局有异议？（辈分有误 / 算法不对 / 判定不公…）</div>
    <div id="btDisputeOpen"><button class="abtn agray" id="btDisputeBtn" style="width:100%;height:38px">提出异议</button></div>
    <div id="btDisputeForm" style="display:none">
      <textarea id="btDisputeMsg" placeholder="例：岳云鹏的师父写错了 / 压徒弟的 +30 不该这么算 / 对面超时没判…" style="width:100%;min-height:64px;border:1px solid #c9b89a;border-radius:10px;background:#fffdf6;font:13px var(--song);padding:9px"></textarea>
      <button class="abtn" id="btDisputeGo" style="width:100%;height:40px;margin-top:8px">提交异议（后台核对后修正谱系/算法）</button>
    </div></div>`;
  $('btDisputeBtn').onclick=()=>{$('btDisputeOpen').style.display='none';$('btDisputeForm').style.display='';$('btDisputeMsg').focus()};
  $('btDisputeGo').onclick=async()=>{
    const msg=($('btDisputeMsg').value||'').trim();
    if(!msg){toast('写一句异议内容再提交');return}
    if(!cloud){toast('云端未连接，稍后再试');return}
    try{
      const {error}=await cloud.database.from('xs_battle_dispute').insert({room:BT.room||'',dev:LIN_DEV,msg:msg.slice(0,300),score:myScore+' : '+oppScore,mode:BT.mode||''});
      if(error)throw error;
      $('btDisputeForm').innerHTML='<div style="font:600 12px var(--kai);color:#3fae7a">✓ 异议已提交，作者会核对谱系与算法并修正，谢谢共建！</div>';
    }catch(e){toast('提交失败：'+((e&&e.message)||'网络异常'))}
  };
  $('btAgain').onclick=()=>{BT.settled=false;BT.sel=[];BT.revealSeen={};BT.wordSeen={};BT.wordSeen={};
    if(BT.mode==='bot'){BT.myHand=btPack();BT.st=btBotSt();showVs(()=>renderBattlePick())}
    else{BT.mode=null;stopPoll();renderBattleLobby()}};
  $('btBack').onclick=()=>{BT.settled=false;stopPoll();renderBattleLobby()};
}

/*ADMIN-JS2-START*/
const ADMIN_KEY='';
const A_TYPES={actor:'演员',duo:'双人',work:'作品',spring:'春晚',master:'师徒',history:'事件',region:'地区',ten:'十连',data:'资料勘误',lin:'师承勘误',rare:'评级建议',photo:'照片提交',del:'删除卡面',other:'其他'};
let aItems=[];
try{aItems=JSON.parse(localStorage.getItem('xs_admin_items')||'[]')}catch(e){aItems=[]}
function aPersist(){localStorage.setItem('xs_admin_items',JSON.stringify(aItems))}
function aDecode(line){
  const m=line.trim().match(/^XSQW1:(.+)$/);if(!m)return null;
  try{return JSON.parse(decodeURIComponent(escape(atob(m[1]))))}catch(e){return null}
}
function aRender(){
  const p=aItems.filter(x=>x.st==='pending').length,pa=aItems.filter(x=>x.st==='pass').length,rj=aItems.filter(x=>x.st==='rej').length;
  $('aStat').innerHTML=`<b>待审核 ${p}</b><b>已通过 ${pa}</b><b>已驳回 ${rj}</b>`;
  const list=$('aList');list.innerHTML='';
  if(!aItems.length){list.innerHTML='<div class="aempty">暂无勘误记录 · 等观众提交吧</div>';return}
  aItems.slice().reverse().forEach(it=>{
    const d=it.d||{};
    const el=document.createElement('div');el.className='aitem '+(it.st==='pass'?'pass':it.st==='rej'?'rej':'');
    const rare=d.ty==='rare'?`<div class="arow">评级建议：<b>${d.cur||'?'} → ${d.to||'?'}</b></div>`:'';
    const imgHtml=d.img?`<div class="aph"><img src="${d.img}"></div>`:`<div class="aph">无照片</div>`;
    el.innerHTML=`${imgHtml}<div class="abd">
      <div class="anm">${d.n||'未知卡'} <span class="arar">${A_TYPES[d.ty]||d.ty}</span> <span class="arar" style="background:#9e2b20">${d.cur||''}</span></div>
      ${rare}
      ${d.msg?`<div class="arow"><b>内容：</b>${d.msg}</div>`:''}
      ${d.ct?`<div class="arow"><b>联系方式：</b>${d.ct}</div>`:''}
      ${d.img?`<div class="anote">附带照片（长按可保存，确认后替换 data.js 中 FP 引用）</div>`:''}
      <div class="anote">卡ID ${d.t||'?'} · ${new Date(it.ts).toLocaleString('zh-CN')}</div>
      <div class="arow acts">
        ${it.st==='pending'?`<button class="abtn asmall" data-a="pass">通过</button><button class="abtn asmall ared" data-a="rej">驳回</button>`:`<span style="font-size:11px;color:#8a7a62;font-family:var(--kai)">${it.st==='pass'?'已通过':'已驳回'}</span>`}
        <button class="abtn asmall agray" data-a="copy">复制详情</button>
      </div></div>`;
    el.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{
      const a=b.dataset.a;
      if(a==='pass'||a==='rej'){it.st=a;aPersist();aRender()}
      if(a==='copy'){
        let txt='勘误 · '+d.n+'（'+d.cur+'）\n卡ID: '+d.t+'\n类型: '+(A_TYPES[d.ty]||d.ty);
        if(d.ty==='rare')txt+='\n评级: '+d.cur+' → '+d.to;
        if(d.msg)txt+='\n内容: '+d.msg;
        if(d.ct)txt+='\n联系: '+d.ct;
        if(d.img)txt+='\n[含照片，见审核台]';
        navigator.clipboard.writeText(txt).then(()=>toast('已复制')).catch(()=>toast('复制失败，请手动记录'));
      }
    });
    list.appendChild(el);
  });
}
let lastCloudRows=[],aOvRows=[];
const ovEsc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
/* ============ v9.33 审查站可视化：发布前/后卡面 + 字段差异，一眼看清改没改 ============ */
const OV_LABELS={
  actor:{n:'姓名',era:'年代',rare:'评级',region:'地区',org:'团体/师承',desc:'介绍',img:'主图',tags:'标签'},
  duo:{a:'甲',b:'乙',rare:'评级',desc:'介绍',img:'主图',tags:'标签'},
  master:{a:'师父',b:'徒弟',rare:'评级',desc:'介绍',tags:'标签'},
  spring:{year:'年份',n:'段目',who:'表演者',rare:'评级'},
  history:{year:'年代',n:'事件',rare:'评级',desc:'介绍',img:'主图',tags:'标签'},
  work:{n:'作品',who:'表演者',desc:'介绍',rare:'评级',tags:'标签'},
  region:{n:'地区',desc:'介绍',rare:'评级',tags:'标签'}
};
function ovShort(v,len){
  if(v==null||v==='')return '（空）';
  const s=String(v);
  if(s.indexOf('data:')===0)return '图片 '+(s.length/1024).toFixed(1)+'KB';
  const L=len||42;
  return s.length>L?s.slice(0,L)+'…':s;
}
function ovFieldsOf(c){
  if(!c)return {};
  const d=c.data||[];
  if(c.type==='actor')return {n:d[0],era:d[1],rare:c.rare,region:d[3],org:d[4],desc:d[5],img:d[6]||'',tags:(c._tags||[]).join('，')};
  if(c.type==='duo')return {a:d[0],b:d[1],rare:c.rare,desc:d[2],img:d[3]||'',tags:(c._tags||[]).join('，')};
  if(c.type==='master')return {a:d[0],b:d[1],rare:c.rare,desc:d[2],tags:(c._tags||[]).join('，')};
  if(c.type==='spring')return {year:d[0],n:d[1],who:d[2],rare:c.rare};
  if(c.type==='history')return {year:d[0],n:d[1],rare:c.rare,desc:d[2],img:d[3]||'',tags:(c._tags||[]).join('，')};
  if(c.type==='work')return {n:d[0],who:d[2],desc:d[3],rare:c.rare,tags:(c._tags||[]).join('，')};
  if(c.type==='region')return {n:d[0],desc:d[2],rare:c.rare,tags:(c._tags||[]).join('，')};
  return {};
}
function ovBaseCard(key){
  if(!key)return null;
  const NAMED={actor:ACTORS,duo:PAIRS,master:MASTERS};
  let m=/^([a-z]+):(.+)$/.exec(key);
  if(m&&NAMED[m[1]]){
    const ty=m[1],nm=m[2],arr=NAMED[ty];
    const d=arr.find(x=>(ty==='actor'?x[0]:x[0]+'·'+x[1])===nm);
    if(d)return {type:ty,data:d.slice(),key,name:nm,rare:ty==='actor'?d[2]:((RARE_OVR[ty]&&RARE_OVR[ty][nm])||TYPE_RARE[ty])};
  }
  m=/^([a-z]+)-(\d+)$/.exec(key);
  if(m){
    const arr={work:WORKS,spring:SPRING,history:EVENTS,region:REGIONS}[m[1]],i=+m[2];
    if(arr&&arr[i]){
      const ty=m[1],d=arr[i].slice();
      const nm=ty==='spring'?d[1]:(ty==='history'?d[1]:d[0]);
      return {type:ty,data:d,key,name:nm,rare:(RARE_OVR[ty]&&RARE_OVR[ty][nm])||TYPE_RARE[ty]};
    }
  }
  return null;
}
function ovAddCard(row){
  const r=row||{},ty=r.ty||'actor';let data=null;
  if(ty==='actor')data=[r.n, r.era||'当代', r.rare||'R', r.region||'各地', r.org||'青年演员', r.desc||'', r.img||''];
  else if(ty==='duo'||ty==='master')data=[r.a||'',r.b||'',r.desc||''];
  else if(ty==='spring')data=[r.year||'2026',r.n||r.who||'',r.who||''];
  else if(ty==='history')data=[r.year||'当代',r.n||'',r.desc||'',r.img||''];
  else if(ty==='work')data=[r.n||'',r.cat||'新作品',r.who||'',r.desc||''];
  else if(ty==='region')data=[r.n||'',r.tag||'地方相声',r.desc||''];
  if(!data)return null;
  const nm=r.n||((r.a||'')+'·'+(r.b||''));
  return {type:ty,data,key:ty+'-new',name:nm,rare:r.rare||(ty==='actor'?'R':TYPE_RARE[ty]||'R'),_tags:r.tags?String(r.tags).split(/[,，、;；\s]+/).filter(Boolean):[],_previewImg:r.img||''};
}
function ovApplyRow(c,row,isAdd){
  const r=row||{};
  if(isAdd||!c)return ovAddCard(r);
  const ty=c.type,f=ovFieldsOf(c),m={...f,...r};
  const n={...c,data:(c.data||[]).slice(),_tags:c._tags&&c._tags.slice()};
  /* 预览专用：把审核里勾选/上传的照片直接喂给卡面，绕开只认 key 的 coverImg。
     只用 r.img（本次提交的值），不用 m.img（后者可能是原卡的图 key，塞进 src 反而显示不出） */
  if(r.img)n._previewImg=r.img;
  if(r.rare)n.rare=r.rare;
  if(r.tags)n._tags=String(r.tags).split(/[,，、;；\s]+/).filter(Boolean);
  if(ty==='actor'){n.data=[m.n,m.era,m.rare,m.region,m.org,m.desc,m.img||''];n.name=m.n}
  else if(ty==='duo'||ty==='master'){n.data=ty==='duo'?[m.a,m.b,m.desc,m.img||'']:[m.a,m.b,m.desc];n.name=(m.a||'')+'·'+(m.b||'')}
  else if(ty==='spring'){n.data=[m.year,m.n,m.who];n.name=m.n}
  else if(ty==='history'){n.data=[m.year,m.n,m.desc,m.img||''];n.name=m.n}
  else if(ty==='work'){n.data[0]=m.n;n.data[2]=m.who;n.data[3]=m.desc;n.name=m.n}
  else if(ty==='region'){n.data[0]=m.n;n.data[2]=m.desc;n.name=m.n}
  return n;
}
function ovDiffRows(c,row,ty,isAdd){
  const r=row||{},from=ovFieldsOf(c),to={...from,...r};
  const labels=OV_LABELS[ty]||OV_LABELS.actor,out=[];
  Object.keys(labels).forEach(k=>{
    if(!isAdd&&!(k in r))return;
    const a=from[k]||'',b=to[k]||'';
    if(isAdd&&(b===''||b==null)&&k!=='n'&&k!=='rare')return;
    if(isAdd||String(a)!==String(b))out.push({k,label:labels[k],from:a,to:b});
  });
  return out;
}
function ovMiniCard(c,label){
  if(!c)return `<div class="ovMiniBox"><div class="ovMiniTitle">${ovEsc(label||'')}</div><div class="ovMiniStage"><div class="ovMiniEmpty">发布前<br>无此卡</div></div></div>`;
  let inner='';
  try{inner=cardFaceHtml(c)}catch(e){inner='<div class="ovMiniEmpty">卡面<br>预览失败</div>'}
  return `<div class="ovMiniBox"><div class="ovMiniTitle">${ovEsc(label||'')}</div><div class="ovMiniStage"><div class="ovMiniScaled"><div class="card-face">${inner}</div></div></div></div>`;
}
function ovVisualHtml(before,after,rows,opt){
  const o=opt||{};
  const diff=(rows&&rows.length)?rows.map(r=>`<div class="ovDiffRow"><b>${ovEsc(r.label)}</b><span class="ovDiffOld">${ovEsc(ovShort(r.from))}</span><span>→</span><span class="ovDiffNew">${ovEsc(ovShort(r.to))}</span></div>`).join(''):'<div class="ovDiffRow"><span class="ovDiffSame">本次没有字段变化（仅刷新发布时间）</span></div>';
  return `<div class="ovVisual"><div class="ovVisualPair">${ovMiniCard(before,'发布前')}<div class="ovArrow">→</div>${ovMiniCard(after,'发布后')}</div><div class="ovDiffList">${diff}</div>${o.note?`<div class="anote" style="margin-top:6px">${ovEsc(o.note)}</div>`:''}</div>`;
}
function ovDiffChips(rows,fallback){
  if(!rows||!rows.length)return `<span class="ovDiffChip">${ovEsc(fallback||'无字段变化')}</span>`;
  return rows.map(r=>`<span class="ovDiffChip ${r.k==='rare'?'hot':''}">${ovEsc(r.label)} <s>${ovEsc(ovShort(r.from))}</s> → ${ovEsc(ovShort(r.to))}</span>`).join('');
}
function ovPhotoVisual(o){
  const key=o.okey,c=ALL.find(x=>x.key===key)||ovBaseCard(key),base=ovBaseCard(key)||c;
  let before=base?cardImgKey(base):null;
  const r=o.row||{},al=(r.album&&r.album.length)?r.album:(OVR_ALBUM[key]||[]);
  const ci=r.cover!=null?r.cover:(OVR_COVER[key]!=null?OVR_COVER[key]:0);
  const after=al[ci]||coverImg(c)||before;
  const pic=(src,t)=>`<div class="ovMiniBox"><div class="ovMiniTitle">${t}</div><div class="ovMiniStage"><div class="ovPhotoCompare">${src?`<img src="${ovEsc(src)}" loading="lazy">`:'<span class="ovMiniEmpty">暂无照片</span>'}</div></div></div>`;
  const rows=[{label:'封面',from:'第 '+((r.cover!=null?r.cover:(OVR_COVER[key]||0))+1)+' 张',to:'第 '+((r.cover!=null?r.cover:0)+1)+' 张'},{label:'图集',from:'内置 '+(before?'1':'0')+' 张',to:'云端 '+(al.length||0)+' 张'}];
  return `<div class="ovVisual"><div class="ovVisualPair">${pic(before,'发布前封面')}<div class="ovArrow">→</div>${pic(after,'发布后封面')}</div><div class="ovDiffList">${rows.map(x=>`<div class="ovDiffRow"><b>${x.label}</b><span class="ovDiffOld">${ovEsc(x.from)}</span><span>→</span><span class="ovDiffNew">${ovEsc(x.to)}</span></div>`).join('')}</div></div>`;
}
function ovOverrideVisual(o){
  if(o.kind==='photos'||o.kind==='cover')return ovPhotoVisual(o);
  if(o.kind==='del'){
    const b=ovBaseCard(o.okey)||ALL.find(x=>x.key===o.okey);
    return ovVisualHtml(b,null,[{label:'状态',from:'全站可见',to:'已下架 · 玩家看不到'}],{note:'随时可在「实时改动」里恢复生效'});
  }
  if(o.kind==='pack'){
    const r=o.row||{},pk=PACKS.find(x=>x.id===o.okey),rows=[];
    if(r.name)rows.push({label:'包名',from:pk?pk.name:'',to:r.name});
    if(r.size)rows.push({label:'每包',from:(pk&&pk.size)||1,to:r.size});
    if(r.tier)rows.push({label:'tier',from:(pk&&pk.tier)||1,to:r.tier});
    rows.push({label:'白名单',from:(pk&&pk._keys||[]).length+' 张',to:(r.keys||[]).length+' 张'});
    return `<div class="ovVisual"><div class="ovDiffList">${rows.map(x=>`<div class="ovDiffRow"><b>${ovEsc(x.label)}</b><span class="ovDiffOld">${ovEsc(x.from)}</span><span>→</span><span class="ovDiffNew">${ovEsc(x.to)}</span></div>`).join('')}</div></div>`;
  }
  const isAdd=o.kind==='add',base=ovBaseCard(o.okey)||ALL.find(x=>x.key===o.okey),ty=isAdd?((o.row&&o.row.ty)||'actor'):(base?base.type:o.kind);
  const after=ovApplyRow(base,o.row||{},isAdd),rows=ovDiffRows(base,o.row||{},ty,isAdd);
  return ovVisualHtml(base,after,rows);
}
function ovOverrideChips(o){
  if(o.kind==='photos'||o.kind==='cover'){
    const r=o.row||{};
    return `<span class="ovDiffChip">图集 ${(r.album||[]).length} 张</span><span class="ovDiffChip ok">封面 第 ${((r.cover!=null?r.cover:OVR_COVER[o.okey]||0)+1)} 张</span>`;
  }
  if(o.kind==='pack'){
    const r=o.row||{};
    return `<span class="ovDiffChip">${ovEsc(r.name||o.okey)}</span><span class="ovDiffChip ok">白名单 ${(r.keys||[]).length} 张</span>`;
  }
  if(o.kind==='del')return '<span class="ovDiffChip hot">全站下架</span>';
  const isAdd=o.kind==='add',base=ovBaseCard(o.okey)||ALL.find(x=>x.key===o.okey),ty=isAdd?((o.row&&o.row.ty)||'actor'):(base?base.type:o.kind);
  return ovDiffChips(ovDiffRows(base,o.row||{},ty,isAdd),'无字段变化');
}
function ovFbVisual(r){
  const d=r.payload||{},isAdd=r.kind==='add';
  const c=isAdd?ovAddCard({...d,ty:d.ty||'actor'}):(ALL.find(x=>x.key===d.t)||ovBaseCard(d.t));
  const ask=[];
  if(isAdd){ask.push(`<span class="ovDiffChip ok">申卡 ${ovEsc(d.n||'')}</span><span class="ovDiffChip">建议评级 ${ovEsc(d.rare||'?')}</span>`)}
  else{
    if(d.ty==='rare')ask.push(`<span class="ovDiffChip hot">评级 <s>${ovEsc(d.cur||'?')}</s> → ${ovEsc(d.to||'?')}</span>`);
    else ask.push(`<span class="ovDiffChip">${ovEsc(A_TYPES[d.ty]||('勘误 '+(d.ty||'内容')))}</span>`);
    if(d.msg)ask.push(`<span class="ovDiffChip">${ovEsc(ovShort(d.msg))}</span>`);
  }
  if(d.img)ask.push('<span class="ovDiffChip ok">附照片</span>');
  /* v9.36 师承勘误可视化：当前师承 vs 观众诉求，一眼分清 */
  let linAsk='';
  if(!isAdd&&d.ty==='lin'&&c&&typeof linParentsOf==='function'){
    const bk=linBaseKey(c);
    const master=linParentsOf(bk)[0],father=linFathersOf(bk)[0],hq=linHaiqingOf(bk);
    const curM=master?linNameOfKey(master.parent_key)+(master.status==='confirmed'?'（已定格）':'（待定）'):(hq?'海清·无师承':'？？？');
    const curF=father?linNameOfKey(father.parent_key):'未标';
    linAsk=`<div class="ovLinCompare">
      <div class="ovLinRow"><span class="k">当前师承</span><span class="v">${ovEsc(curM)}</span></div>
      <div class="ovLinRow"><span class="k">当前父亲</span><span class="v">${ovEsc(curF)}</span></div>
      <div class="ovLinRow hot"><span class="k">观众诉求</span><span class="v">${ovEsc(d.msg?ovShort(d.msg,120):'（未写明）')}</span></div>
    </div>`;
  }
  return `<div class="ovFbVisual">${ovMiniCard(c,'当前卡面')}<div class="ovFbAsk"><div class="t">${isAdd?'观众申卡':'观众诉求'}</div><div class="ovDiffChips">${ask.join('')}</div>${linAsk}</div></div>`;
}
function ovNoteOf(rows,fallback){
  const s=(rows||[]).filter(r=>String(r.from)!==String(r.to)).map(r=>r.label+' '+ovShort(r.from)+'→'+ovShort(r.to)).join(' · ');
  return (s||fallback||'作者复核发布').slice(0,80);
}
async function aOvLoad(){
  if(!cloud)return;
  try{
    const {data,error}=await cloud.database.rpc('xs_ov_list',{p_secret:ADMIN_KEY});
    if(error)throw error;
    aOvRows=data||[];aOvRender();
  }catch(e){$('aOvStat').textContent='改动列表加载失败：'+((e&&e.message)||'网络异常')}
}
function aOvRender(){
  const qEl=$('aOvQ');
  if(qEl&&!qEl.__b){qEl.__b=1;let _t=null;qEl.oninput=()=>{clearTimeout(_t);_t=setTimeout(aOvRender,200)}}
  const q=(qEl&&qEl.value?qEl.value:'').toLowerCase().trim();
  const src=q?aOvRows.filter(o=>{
    const d=o.row||{};
    return ((o.okey||'')+' '+(d.n||'')+' '+(d.a||'')+' '+(d.b||'')+' '+(o.note||'')+' #'+o.id+' '+(o.kind||'')).toLowerCase().includes(q);
  }):aOvRows;
  const on=src.filter(x=>x.enabled).length;
  $('aOvStat').innerHTML=q
    ? `<b>匹配 ${src.length} 条</b><b>其中生效 ${on}</b><b>全部改动 ${aOvRows.length}</b>`
    : `<b>实时生效 ${on}</b><b>累计 ${aOvRows.length} 条改动</b>`;
  const list=$('aOvList');list.innerHTML='';
  if(!src.length){list.innerHTML='<div class="aempty">'+(q?'没有匹配「'+ovEsc(qEl.value.trim())+'」的改动记录':'还没有发布过改动')+'</div>';return}
  src.forEach(o=>{
    const el=document.createElement('div');el.className='aitem'+(o.enabled?' pass':' rej');
    const d=o.row||{};
    let label;
    if(o.kind==='del')label='下架 '+(o.okey||'');
    else if(o.kind==='add')label='上新 '+(d.n||'');
    else label='修改 '+(o.okey||'')+' → '+(d.n||(d.a&&d.b?d.a+'·'+d.b:'内容修改'));
    el.innerHTML=`<div class="abd"><div class="anm">#${o.id} ${ovEsc(label)} <span class="arar" style="background:${o.enabled?'#2e7d54':'#9e2b20'}">${o.enabled?'生效中':'已停用'}</span></div>
      ${o.note?`<div class="arow">备注：${ovEsc(o.note)}</div>`:''}
      <div class="ovDiffChips">${ovOverrideChips(o)}</div>
      <div class="arow acts"><button class="abtn asmall ${o.enabled?'ared':''}" data-a="tg">${o.enabled?'停用撤销':'恢复生效'}</button><button class="abtn asmall agray" data-a="vis">看卡面</button><button class="abtn asmall agray" data-a="rm">删除记录</button></div>
      <div class="ovLogFull" data-vis></div></div>`;
    el.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{
      if(b.dataset.a==='vis'){
        const box=el.querySelector('[data-vis]');
        const on=box.classList.toggle('on');
        b.textContent=on?'收起卡面':'看卡面';
        if(on&&!box.dataset.loaded){box.innerHTML=ovOverrideVisual(o);box.dataset.loaded='1'}
        return;
      }
      b.disabled=true;
      try{
        if(b.dataset.a==='tg'){await cloud.database.rpc('xs_ov_toggle',{p_secret:ADMIN_KEY,p_id:o.id,p_on:!o.enabled})}
        else{if(!confirm('删除该改动记录？（只想暂时撤销请用「停用」）')){b.disabled=false;return}await cloud.database.rpc('xs_ov_del',{p_secret:ADMIN_KEY,p_id:o.id})}
        await aOvLoad();
      }catch(e){b.disabled=false;toast('操作失败：'+((e&&e.message)||'网络异常'))}
    });
    list.appendChild(el);
  });
}
async function aCloudLoad(){
  if(window.reviewLoad)return window.reviewLoad();
  if(!cloud){$('aCloudStat').textContent='云端未连接（SDK 加载失败）';return}
  try{
    const {data,error}=await cloud.database.rpc('xs_list',{p_secret:ADMIN_KEY});
    if(error)throw error;
    lastCloudRows=data||[];aCloudRender(lastCloudRows);
  }catch(e){$('aCloudStat').textContent='云端加载失败：'+((e&&e.message)||'网络异常')}
}
/* v9.29 观众勘误筛选：状态（已审/未审）× 类型（勘误/师承/申卡）双行 chips；v9.36 申卡细分类型 */
const aFilter={st:'all',ty:'all',ad:'all'};
const AD_KINDS=[['all','全部申卡'],['actor','演员'],['duo','搭档'],['master','师徒'],['work','作品'],['spring','春晚'],['history','事件'],['region','地区']];
function aCloudRender(rowsIn){
  /* v9.41 照片提交不再挤进「观众勘误」：作者只在「用户上传」板块看图，
     这里把照片类/直发照片的申请整条滤掉；同样的图重复提交数十次也只留一条。 */
  const seen=new Set();
  const rows=(rowsIn||[]).filter(r=>{
    const d=r.payload||{};
    if(d.ty==='photo'||d.direct===true||r.kind==='photo'||r.kind==='photos'||r.kind==='cover')return false;
    const sig=[r.kind||'',r.target||'',d.t||'',String(d.msg||'').slice(0,80),(d.img||'').length,(d.to||'')].join('|');
    if(seen.has(sig))return false;
    seen.add(sig);return true;
  });
  const cnt={pending:rows.filter(r=>r.status==='pending').length,pass:rows.filter(r=>r.status==='pass').length,rej:rows.filter(r=>r.status==='rej').length};
  const tyCnt={corr:rows.filter(r=>r.kind!=='add'&&(r.payload||{}).ty!=='lin').length,lin:rows.filter(r=>r.kind!=='add'&&(r.payload||{}).ty==='lin').length,add:rows.filter(r=>r.kind==='add').length};
  const chip=(box,arr,cntMap,cur,clickKey)=>{
    $(box).innerHTML=arr.map(([k,n])=>`<button class="aChip${aFilter[cur]===k?' on':''}" data-k="${k}">${n}<span class="ct">${k==='all'?rows.length:(cntMap[k]||0)}</span></button>`).join('');
    $(box).querySelectorAll('.aChip').forEach(b=>b.onclick=()=>{aFilter[cur]=b.dataset.k;aCloudRender(lastCloudRows)});
  };
  chip('aFSt',[['all','全部'],['pending','未审'],['pass','已审·通过'],['rej','已审·驳回']],cnt,'st');
  chip('aFTy',[['all','全部类型'],['corr','勘误'],['lin','师承勘误'],['add','申卡']],tyCnt,'ty');
  /* 申卡细分：申作品/申搭档/申演员…审查站一眼分类 */
  const adRow=$('aFAdRow'),adBox=$('aFAd');
  if(adRow&&adBox){
    if(aFilter.ty==='add'){
      const adCnt={};rows.forEach(r=>{if(r.kind==='add'){const k=(r.payload||{}).ty||'actor';adCnt[k]=(adCnt[k]||0)+1}});
      adRow.style.display='';
      adBox.innerHTML=AD_KINDS.map(([k,n])=>`<button class="aChip${aFilter.ad===k?' on':''}" data-k="${k}">${n}<span class="ct">${k==='all'?tyCnt.add:(adCnt[k]||0)}</span></button>`).join('');
      adBox.querySelectorAll('.aChip').forEach(b=>b.onclick=()=>{aFilter.ad=b.dataset.k;aCloudRender(lastCloudRows)});
    }else{adRow.style.display='none';adBox.innerHTML='';aFilter.ad='all'}
  }
  $('aCloudStat').innerHTML=`<b>云端待审 ${cnt.pending}</b><b>已通过 ${cnt.pass}</b><b>已驳回 ${cnt.rej}</b>`;
  const shown=rows.filter(r=>{
    if(aFilter.st!=='all'&&r.status!==aFilter.st)return false;
    if(aFilter.ty==='all')return true;
    if(aFilter.ty==='add'){if(r.kind!=='add')return false;if(aFilter.ad!=='all'&&((r.payload||{}).ty||'actor')!==aFilter.ad)return false;return true}
    if(aFilter.ty==='lin')return r.kind!=='add'&&(r.payload||{}).ty==='lin';
    return r.kind!=='add'&&(r.payload||{}).ty!=='lin';
  });
  const list=$('aCloudList');list.innerHTML='';
  if(!shown.length){list.innerHTML=`<div class="aempty">${rows.length?'当前筛选下没有申请 · 换个条件试试':'云端暂无申请 · 等观众提交吧'}</div>`;return}
  /* v9.42 按类型分节：默认只展开「师承勘误」和「资料勘误」，其余折叠；
     照片类提交在入口就已整条滤掉，这里根本不会出现 */
  let openSec=new Set(['lin','data']);
  try{const v=JSON.parse(localStorage.getItem('xs_admin_open_sec')||'null');if(Array.isArray(v))openSec=new Set(v)}catch(e){}
  const saveSec=()=>{try{localStorage.setItem('xs_admin_open_sec',JSON.stringify([...openSec]))}catch(e){}};
  const secOf=r=>{
    const d=r.payload||{};
    if(r.kind==='add')return 'add';
    if(d.ty==='lin')return 'lin';
    if(d.ty==='data')return 'data';
    if(d.ty==='rare')return 'rare';
    if(d.ty==='del')return 'del';
    return 'other';
  };
  const SECS=[['lin','师承勘误'],['data','资料勘误'],['add','申卡'],['rare','评级建议'],['del','删除申请'],['other','其他勘误']];
  const groups={};shown.forEach(r=>{const k=secOf(r);(groups[k]=groups[k]||[]).push(r)});
  const secBody={};
  SECS.forEach(([k,label])=>{
    const g=groups[k];if(!g||!g.length)return;
    const open=openSec.has(k);
    const head=document.createElement('div');head.className='asecHead'+(open?' open':'');
    head.innerHTML=`<span class="asecArrow">${open?'▾':'▸'}</span>${label}<span class="asecCt">${g.length}</span>`;
    const body=document.createElement('div');body.className='asecBody'+(open?' on':'');
    head.onclick=()=>{
      const on=!openSec.has(k);on?openSec.add(k):openSec.delete(k);saveSec();
      head.classList.toggle('open',on);
      head.querySelector('.asecArrow').textContent=on?'▾':'▸';
      body.classList.toggle('on',on);
    };
    list.appendChild(head);list.appendChild(body);secBody[k]=body;
  });
  shown.forEach(r=>{
    const d=r.payload||{};
    const el=document.createElement('div');el.className='aitem '+(r.status==='pass'?'pass':r.status==='rej'?'rej':'');
    const isAdd=r.kind==='add';
    const rare=isAdd?`<div class="arow">建议评级：<b>${d.rare||'?'}</b></div>`:(d.ty==='rare'?`<div class="arow">评级建议：<b>${d.cur||'?'} → ${d.to||'?'}</b></div>`:'');
    const imgHtml=d.img?`<div class="aph"><img src="${d.img}"></div>`:`<div class="aph">无照片</div>`;
    el.innerHTML=`${imgHtml}<div class="abd">
      <div class="anm">${d.n||r.target} <span class="arar">${isAdd?('申卡·'+(A_TYPES[d.ty]||'演员')):(A_TYPES[d.ty]||'勘误')}</span> <span class="arar" style="background:#9e2b20">#${r.id}</span></div>
      ${rare}
      ${d.msg?`<div class="arow"><b>内容：</b>${d.msg}</div>`:''}
      ${d.ct?`<div class="arow"><b>联系方式：</b>${d.ct}</div>`:''}
      ${d.img?`<div class="anote">附带照片（长按可保存，确认后替换 data.js 中 FP 引用）</div>`:''}
      <div class="anote">${isAdd?'申卡':'卡ID '+(d.t||'?')} · ${new Date(r.created_at).toLocaleString('zh-CN')}</div>
      <div class="ovFbToggle"><button class="abtn asmall agray" data-a="fbvis">看诉求卡面</button></div>
      <div class="ovLogFull" data-fbvis></div>
      <div class="arow acts">
        ${r.status==='pending'?`<button class="abtn asmall" data-a="pass">${isAdd?'通过 · 复核编辑':'通过（同意修改）'}</button><button class="abtn asmall ared" data-a="rej">驳回（不予修改）</button>`:`<span style="font-size:11px;color:${r.status==='pass'?'#2e7d54':'#9e2b20'};font-family:var(--kai);font-weight:700">${(r._ov||r.status==='pass')?'已通过 · 可修改发布':'已驳回 · 不予修改'}</span>`}
        ${r.status==='pass'?`<button class="abtn asmall" data-a="edit">修改并发布到全站</button>`:''}
        ${d.msg?`<button class="abtn asmall" data-a="copymsg" style="background:linear-gradient(180deg,#f6d67a,#c9963c);color:#3a2500">复制用户原话</button>`:''}
        <button class="abtn asmall agray" data-a="copy">复制详情</button>
      </div></div>`;
    el.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{
      const a=b.dataset.a;
      if(a==='fbvis'){
        const box=el.querySelector('[data-fbvis]');
        const on=box.classList.toggle('on');
        b.textContent=on?'收起卡面':'看诉求卡面';
        if(on&&!box.dataset.loaded){box.innerHTML=ovFbVisual(r);box.dataset.loaded='1'}
        return;
      }
      if(a==='pass'||a==='rej'){
        /* v12.0 驳回：先弹输入框写作者留言，确认后写 payload.rvmsg 再驳回 */
        if(a==='rej'){
          rvNoteTarget={r,d,el,btn:b,isAdd};
          $('rvNoteSub').textContent='「'+String(d.n||r.target||'').slice(0,18)+'」· 驳回后留言随结果推送给本人';
          $('rvNoteInput').value='';$('rvNoteMask').classList.add('on');
          setTimeout(()=>$('rvNoteInput').focus(),60);
          return;
        }
        b.disabled=true;
        try{
          const {data:n,error:e}=await cloud.database.rpc('xs_review',{p_id:r.id,p_secret:ADMIN_KEY,p_status:a});
          if(e)throw e;
          /* v9.43 申卡通过=直接进编辑器复核，不再自动按默认值建卡。
             旧流程根因：通过即用默认值（R级/用户填的介绍）自动建卡，作者随后在编辑器里
             改等级/内容会写成第二条 add 记录，云端应用时「同名卡已存在」直接跳过——
             怎么填都不生效。现在通过只标记状态，编辑器里核对推荐等级/内容/师承/照片，
             点「发布到全站」才真正上线，且全程只产生一条改动记录。 */
          r.status=a;aCloudRender(lastCloudRows);
          if(isAdd&&a==='pass'){
            toast('已标记通过 · 请在编辑器核对等级/内容后发布');
            ovEdit(r);
            return;
          }
          ovDoneShow(a==='pass'?'已通过 · 可发布到全站':'已驳回',[
            `勘误「${ovEsc(d.n||r.target||'')}」（#${r.id}）${a==='pass'?'<br>如需调整可点「修改并发布到全站」':'不予修改，观众端保持原状'}`,
            '状态已写入云端 · 列表已刷新'
          ],a==='pass'?'✓':'✕',ovFbVisual(r));
        }catch(e){b.disabled=false;toast('操作失败：'+((e&&e.message)||'网络异常'))}
      }
      if(a==='edit')ovEdit(r);
      if(a==='copymsg'){
        navigator.clipboard.writeText(String(d.msg||'')).then(()=>toast('已复制用户原话')).catch(()=>toast('复制失败，请手动记录'));
        return;
      }
      if(a==='copy'){
        let txt=(isAdd?'申卡':'勘误')+' · '+d.n+'（'+(isAdd?d.rare:d.cur)+'）\n编号: #'+r.id;
        if(!isAdd)txt+='\n卡ID: '+(d.t||'?')+'\n类型: '+(A_TYPES[d.ty]||d.ty);
        if(d.ty==='rare'&&!isAdd)txt+='\n评级: '+d.cur+' → '+d.to;
        if(d.msg)txt+='\n内容: '+d.msg;
        if(d.ct)txt+='\n联系: '+d.ct;
        if(d.img)txt+='\n[含照片，见审核台]';
        navigator.clipboard.writeText(txt).then(()=>toast('已复制')).catch(()=>toast('复制失败，请手动记录'));
      }
    });
    (secBody[secOf(r)]||list).appendChild(el);
  });
}
/* v9.28 保存回执弹窗：发布后弹出并回查云端，确认改动真的生效了 */
function ovDoneShow(title,lines,ico,visual){
  $('ovDoneIco').textContent=ico||'✓';
  $('ovDoneTitle').textContent=title;
  const vv=$('ovDoneVisual');
  if(vv){vv.innerHTML=visual||'';vv.style.display=visual?'block':'none'}
  $('ovDoneBody').innerHTML=lines.map(l=>`<div class="ovDoneLine">${l}</div>`).join('');
  $('ovDoneVerify').className='ovDoneVerify';
  $('ovDoneVerify').innerHTML='正在回查云端生效状态…';
  $('ovDone').classList.add('on');
  setTimeout(async()=>{
    try{
      const {data,error}=await cloud.database.rpc('xs_ov_list',{p_secret:ADMIN_KEY});
      if(error)throw error;
      const rows=data||[];
      const on=rows.filter(x=>x.enabled).length;
      const top=rows.slice().sort((a,b)=>b.id-a.id)[0];
      const t=top&&top.created_at?new Date(top.created_at).toLocaleTimeString('zh-CN'):'';
      $('ovDoneVerify').innerHTML=`云端已核实：改动列表共 ${rows.length} 条 · 实时生效 ${on} 条${top?`<br>最新记录 <b>#${top.id}</b> ${ovEsc(top.note||'')}${t?' · '+t:''}`:''}`;
    }catch(e){
      $('ovDoneVerify').className='ovDoneVerify warn';
      $('ovDoneVerify').innerHTML='云端回查失败（可能网络波动）：改动已提交，请稍后到「改动可视化 · 统计」栏确认是否出现';
    }
  },700);
}
$('ovDoneOk').onclick=()=>$('ovDone').classList.remove('on');
$('ovDoneView').onclick=()=>{$('ovDone').classList.remove('on');const t=document.querySelector('.aTab[data-p="log"]');if(t)t.click()};
/* v12.0 驳回留言：确认后写 payload.rvmsg（云端 xs_fb_note），再走原驳回流程 */
let rvNoteTarget=null;
$('rvNoteCancel').onclick=()=>{$('rvNoteMask').classList.remove('on');rvNoteTarget=null};
$('rvNoteSend').onclick=async()=>{
  if(!rvNoteTarget)return;
  const {r,d,el,btn,isAdd}=rvNoteTarget;
  const note=String($('rvNoteInput').value||'').trim().slice(0,200);
  btn.disabled=true;
  try{
    if(note){const {error:ne}=await cloud.database.rpc('xs_fb_note',{p_id:r.id,p_secret:ADMIN_KEY,p_note:note});if(ne)throw ne}
    const {error:e}=await cloud.database.rpc('xs_review',{p_id:r.id,p_secret:ADMIN_KEY,p_status:'rej'});
    if(e)throw e;
    r.status='rej';aCloudRender(lastCloudRows);
    $('rvNoteMask').classList.remove('on');rvNoteTarget=null;
    ovDoneShow('已驳回 · 留言已发送',[
      String(d.n||r.target||'')+'（#'+r.id+'）不予采纳',
      note?('给提交者的留言：<b>'+ovEsc(note)+'</b><br>对方下次进游戏会收到'):'提交者下次进游戏会收到驳回通知',
      '状态已写入云端 · 列表已刷新'
    ],'✕',ovFbVisual(r));
  }catch(err){btn.disabled=false;toast('操作失败：'+((err&&err.message)||'网络异常'))}
};
/* ============ 编辑发布器：改名字/介绍/评级/照片/上新/下架 → xs_overrides 实时生效 ============ */
const OV_RARES=['N','R','SR','SSR','UR','X','H','ZR'];
let ovSelRare='R';
function ovInp(id,label,val,ph){
  return `<div style="margin:8px 0"><label style="font-size:11px;color:#7a6a50;font-family:var(--kai)">${label}</label><input type="text" class="akey" id="${id}" value="${ovEsc(val)}" placeholder="${ovEsc(ph||'')}" style="margin-top:3px"></div>`;
}
function ovEdit(r){
  const d=r.payload||{};
  const isAdd=r.kind==='add';
  const key=d.t||'';
  const c=key?ALL.find(x=>x.key===key):null;
  if(!isAdd&&!c){toast('找不到目标卡：'+(key||'?')+'（可能已被下架或改名）');return}
  const addTy=(d.ty||'actor');
  const ty=isAdd?addTy:c.type;
  let cur={};
  if(c){
    cur={actor:{n:c.data[0],era:c.data[1],rare:c.data[2],region:c.data[3],org:c.data[4],desc:c.data[5],img:c.data[6]||''},
      duo:{a:c.data[0],b:c.data[1],desc:c.data[2],img:c.data[3]||'',rare:c.rare},
      master:{a:c.data[0],b:c.data[1],desc:c.data[2],rare:c.rare},
      spring:{year:c.data[0],n:c.data[1],who:c.data[2],rare:c.rare},
      history:{year:c.data[0],n:c.data[1],desc:c.data[2],img:c.data[3]||'',rare:c.rare},
      work:{n:c.data[0],desc:c.data[3],rare:c.rare},
      region:{n:c.data[0],desc:c.data[2],rare:c.rare}}[ty]||{};
  }
  ovSelRare=isAdd?(d.rare||'R'):((d.to&&!isAdd&&d.ty==='rare')?d.to:(cur.rare||'R'));
  const curDesc=cur.desc||(isAdd?(d.msg||''):'');
  const TYN={actor:'演员卡',duo:'双人卡',master:'师徒卡',spring:'春晚卡',history:'事件卡',work:'作品卡',region:'地区卡'};
  let html=`<h1 class="atitle" style="margin-top:0"><span class="anum">${isAdd?'上新 '+TYN[ty]:'编辑 '+(c?c.name:key)}</span></h1>
    <div class="asub">${isAdd?'申卡审核：核对信息后发布，全站实时上新':TYN[ty]+' · 发布后全站实时生效，可随时在「实时改动」面板撤销'}</div>
    ${isAdd&&d.rare?`<div class="anote" style="margin:6px 0">⭐ 观众建议评级：<b>${ovEsc(d.rare)}</b>（下方稀有度已按建议预选，觉得不合理直接改，改完点发布才上线）</div>`:''}`;
  if(c)html+=`<div class="anote" style="margin:6px 0">当前：${ovEsc(c.name)}（${c.rare}）· key ${ovEsc(c.key)}</div>`;
  if(isAdd){
    if(ty==='actor'){
      /* v9.37 预填申卡人自填的年代/地区/师承团体/标签/介绍，作者核对即可发布 */
      html+=ovInp('ov_n','姓名',d.n||'')+ovInp('ov_era','年代',d.era||'当代')+ovInp('ov_region','地区',d.region||'各地')+ovInp('ov_org','团体/师承',d.org||'青年演员');
    }else if(ty==='duo'||ty==='master'){
      const parts=String(d.n||'').split('·');
      html+=ovInp('ov_a',ty==='duo'?'甲':'师父',parts[0]||'')+ovInp('ov_b',ty==='duo'?'乙':'徒弟',parts[1]||'');
    }else if(ty==='spring'){
      html+=ovInp('ov_year','年份','2026')+ovInp('ov_n','节目名',d.n||'')+ovInp('ov_who','表演者','');
    }else if(ty==='history'){
      html+=ovInp('ov_year','年代','当代')+ovInp('ov_n','事件名',d.n||'');
    }else if(ty==='work'){
      html+=ovInp('ov_n','作品名',d.n||'')+ovInp('ov_who','表演者','');
    }else{
      html+=ovInp('ov_n','地区名',d.n||'');
    }
  }else if(ty==='actor'){
    html+=ovInp('ov_n','姓名（改名会自动迁移老存档/图集）',cur.n)
      +ovInp('ov_era','年代',cur.era)+ovInp('ov_region','地区',cur.region)
      +ovInp('ov_org','团体/师承',cur.org)
      +ovInp('ov_img','主图地址（dataURI 或图片URL，留空不变）',cur.img||'');
  }else if(ty==='duo'||ty==='master'){
    html+=ovInp('ov_a',ty==='duo'?'甲':'师父',cur.a)+ovInp('ov_b',ty==='duo'?'乙':'徒弟',cur.b);
    if(ty==='duo')html+=ovInp('ov_img','主图地址（dataURI 或图片URL，留空不变）',cur.img||'');
  }else if(ty==='spring'){
    html+=ovInp('ov_year','年份',cur.year)+ovInp('ov_n','段目',cur.n)+ovInp('ov_who','表演者',cur.who);
  }else if(ty==='history'){
    html+=ovInp('ov_year','年代',cur.year)+ovInp('ov_n','事件名',cur.n)
      +ovInp('ov_img','主图地址（dataURI 或图片URL，留空不变）',cur.img||'');
  }else if(ty==='work'){
    html+=ovInp('ov_n','作品名',cur.n)+ovInp('ov_who','表演者',cur.who||'');
  }else{
    html+=ovInp('ov_n','地区名',cur.n);
  }
  html+=`<div style="margin:8px 0"><label style="font-size:11px;color:#7a6a50;font-family:var(--kai)">自定义标签（逗号分隔，留空保持原样，如：天津 · 裘门 · 茶馆人气）</label><input id="ov_tags" placeholder="如：天津，裘门弟子，茶馆人气" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid #cdbb9c;border-radius:8px;background:#fffdf6;font-size:13px;font-family:var(--kai);color:#3a2f20;margin-top:3px" value="${ovEsc((isAdd?d.tags:null)||(c&&c._tags?c._tags.join('，'):''))}"></div>`;
  /* v11.2 女相声演员标记（仅演员卡）：勾选/取消 ↔ tags 里的「女相声演员」字样，自动并入巾帼包 */
  if(ty==='actor'){
    const _tags0=(isAdd?(d.tags||''):(c&&c._tags?c._tags.join('，'):''));
    const _fem0=/女相声演员|巾帼/.test(_tags0)||WOMEN.indexOf(isAdd?(d.n||''):(c&&c.name))>=0;
    html+=`<label style="display:flex;align-items:center;gap:7px;font-size:12px;color:#8a4a68;font-family:var(--kai);margin:2px 0 8px;padding:7px 9px;background:#fff2f7;border-radius:8px;cursor:pointer"><input type="checkbox" id="ov_female" ${_fem0?'checked':''} style="width:15px;height:15px;accent-color:#c9648a"> 女相声演员（勾选后自动并入「巾帼芳华包」）</label>`;
  }
  html+=`<div style="margin:8px 0"><label style="font-size:11px;color:#7a6a50;font-family:var(--kai)">稀有度（仅当需要改评级时才换）</label><div id="ovRareChips" class="arow" style="flex-wrap:wrap;margin-top:4px"></div></div>`;
  if(ty!=='spring'){
    html+=`<div style="margin:8px 0"><label style="font-size:11px;color:#7a6a50;font-family:var(--kai)">介绍文本</label><textarea id="ov_desc" style="width:100%;box-sizing:border-box;min-height:90px;padding:8px;border:1px solid #cdbb9c;border-radius:8px;background:#fffdf6;font-size:13px;font-family:var(--kai);color:#3a2f20;margin-top:3px">${ovEsc(curDesc)}</textarea></div>`;
  }else{
    html+=ovInp('ov_who2','表演者（修改）',cur.who);
  }
  /* v9.43 编辑器照片区：上传/更换照片（拖动构图）+ 观众照片重切 + 预览实时同步 */
  html+=`<div style="margin:10px 0;padding:8px;background:#fff6e8;border-radius:10px;border:1px dashed #cdbb9c">
    <div style="font-size:11px;color:#7a6a50;font-family:var(--kai);font-weight:700;margin-bottom:5px">卡面照片</div>
    ${d.img?'<label style="display:flex;align-items:center;gap:6px;font-size:12px;color:#3a2f20;margin-bottom:6px"><input type="checkbox" id="ov_useimg" checked> 采用观众提交的照片</label>':''}
    <div style="text-align:center;margin:6px 0"><img id="ovImgPrev" alt="" style="display:none;max-width:70%;max-height:180px;border-radius:8px;cursor:pointer" title="点击重新调整构图"></div>
    <div class="arow" style="margin-top:6px;flex-wrap:wrap;align-items:center">
      <label class="fixPhotoBtn">上传/更换照片（可拖动构图）<input type="file" id="ovImgFile" accept="image/*" hidden></label>
      ${d.img?'<button class="abtn asmall agray" id="ovImgRecrop">重切观众照片</button>':''}
      <span class="anote" id="ovImgNote" style="margin:0"></span>
    </div>
    <div id="ovPosWrap" style="margin-top:9px;padding-top:8px;border-top:1px dashed #d9c69f">
      <div style="font-size:11px;color:#7a6a50;font-family:var(--kai);margin-bottom:4px">卡面照片取景位置（卡面上半截显示图片的哪一段，数值越大越靠下）</div>
      <div style="display:flex;align-items:center;gap:9px">
        <input type="range" id="ovPos" min="0" max="100" value="${(c&&c.objPos!=null)?c.objPos:18}" style="flex:1;accent-color:#e0a544">
        <b id="ovPosVal" style="min-width:40px;text-align:right;font:700 12px var(--kai);color:#a3722a">${(c&&c.objPos!=null)?c.objPos:18}%</b>
      </div>
      <div class="anote" style="margin:3px 0 0">默认 18%（显上部）；设为 50% 取正中。发布后全站这张卡按此取景；玩家仍可在卡面详情里本地微调。</div>
    </div>
  </div>
  ${ty==='actor'?`<div style="margin:10px 0;padding:9px 10px;background:#f2f6ff;border:1px solid #b9c8e8;border-radius:9px">
    <div style="font-size:11px;color:#3a4a6a;font-family:var(--kai);font-weight:700;margin-bottom:5px">师承设置（发布后直接定格，全网生效）</div>
    <div id="ovLinCur" style="font-size:11px;color:#5a6a8a;font-family:var(--kai);line-height:1.6;margin-bottom:6px"></div>
    <div class="arow" style="flex-wrap:wrap;margin:0">
      <button class="abtn asmall" data-lin="master">师父（主）</button>
      <button class="abtn asmall agray" data-lin="extra">另记师父</button>
      <button class="abtn asmall agray" data-lin="fuzi">父亲·家传</button>
      <button class="abtn asmall agray" data-lin="daila">代拉师弟</button>
      <button class="abtn asmall agray" data-lin="tiaomen">跳门</button>
      <button class="abtn asmall agray" data-lin="qingmen">清门</button>
      <button class="abtn asmall agray" data-lin="haiqing">海清</button>
      <button class="abtn asmall agray" data-lin="bukao">不可考</button>
      <button class="abtn asmall agray" data-lin="none">↩ 不改师承</button>
    </div>
    <div id="ovLinPick" style="margin-top:6px"></div>
    <div id="ovLinList" style="margin-top:6px"></div>
  </div>`:''}`;
  html+=`<div style="margin:10px 0;padding:9px 10px;background:#fff8e8;border:1px solid #d8bf8a;border-radius:9px">
    <div style="font-size:11px;color:#7a6a50;font-family:var(--kai);font-weight:700;margin-bottom:5px">改动可视化（左边现在 · 右边发布后 · 随输入实时更新）</div>
    <div id="ovPreview"></div></div>`;
  html+=`<div class="arow" style="margin-top:12px">
    <button class="abtn" id="ovGo" style="flex:1">发布到全站</button>
    ${(!isAdd&&c)?'<button class="abtn ared" id="ovDel">下架</button>':''}
    <button class="abtn agray" id="ovCancel">取消</button></div>
    ${d.msg?`<div class="anote" style="margin-top:8px">观众原话：${ovEsc(d.msg)}</div>`:''}`;
  $('ovBody').innerHTML=html;
  $('ovEditor').style.display='block';
  document.documentElement.style.overflowY='hidden';
  /* 稀有度 chips */
  const rr=$('ovRareChips');
  OV_RARES.forEach(x=>{
    const chip=document.createElement('div');chip.className='fchip'+(x===ovSelRare?' on':'');chip.textContent=x;
    chip.onclick=()=>{ovSelRare=x;rr.querySelectorAll('.fchip').forEach(y=>y.classList.remove('on'));chip.classList.add('on')};
    rr.appendChild(chip);
  });
  /* v9.43 编辑器照片：上传→构图→烤 600×840；观众照片可重切；点预览重调 */
  let ovImgNew=null,ovImgNewFile=null;
  const ovImgPrev=$('ovImgPrev'),ovImgNote=$('ovImgNote');
  const ovImgSync=()=>{
    const src=ovImgNew||( ($('ov_useimg')&&$('ov_useimg').checked&&d.img)?d.img:'' );
    if(src){ovImgPrev.src=src;ovImgPrev.style.display='block';ovImgNote.textContent='构图不满意？点照片重新调整'}
    else{ovImgPrev.style.display='none';ovImgNote.textContent=cur.img?'该卡已有照片，不上传则保持不变':'未选照片'}
  };
  const recropBlob=(blob,tip)=>{
    openCrop(blob,data=>{ovImgNew=data;ovImgSync();updPreview();toast('构图已应用')},tip);
  };
  $('ovImgFile').onchange=e=>{const f=e.target.files&&e.target.files[0];if(!f)return;ovImgNewFile=f;recropBlob(f,'审查站 · 卡面照片构图')};
  ovImgPrev.onclick=()=>{if(ovImgNewFile)recropBlob(ovImgNewFile,'重新调整 · 卡面照片');};
  if($('ovImgRecrop'))$('ovImgRecrop').onclick=async()=>{
    try{const b=await (await fetch(d.img)).blob();ovImgNewFile=b;recropBlob(b,'重切 · 观众提交照片')}catch(_){toast('这张照片读不出来')}
  };
  /* v11.5 编辑器师承：支持全部关系类型 + 另记师父多条并存，发布时经 xs_lin_set 逐条定格 */
  const OV_LIN_LABEL={master:'师父',extra:'另记师父',fuzi:'父亲',daila:'代拉师弟',tiaomen:'跳门',qingmen:'清门',haiqing:'海清',bukao:'不可考'};
  const OV_LIN_MODE={master:'shicheng',extra:'shicheng',fuzi:'fuzi',daila:'daila',tiaomen:'tiaomen',qingmen:'qingmen',haiqing:'haiqing',bukao:'bukao'};
  let ovOps=[]; /* [{mode,key}] mode 为按钮 key；extra 走 p_addmode='extra' */
  const linCurTxt=()=>{
    if(c&&typeof linParentsOf==='function'&&typeof linBaseKey==='function'){
      const bk=linBaseKey(c);
      const ps=LIN_EDGES.filter(e=>e.child_key===bk&&e.parent_key!==LIN_PSEUDO&&e.rel!=='fuzi'&&e.rel!=='daila').sort((a,b)=>((b.status==='confirmed')-(a.status==='confirmed'))||((b.yes||0)-(a.yes||0)));
      const fathers=LIN_EDGES.filter(e=>e.child_key===bk&&e.rel==='fuzi');
      const dailas=LIN_EDGES.filter(e=>e.child_key===bk&&e.rel==='daila');
      const hq=(typeof linHaiqingOf==='function')?linHaiqingOf(bk):null;
      const bks=LIN_EDGES.filter(e=>e.child_key===bk&&e.rel==='bukao');
      const seg=[];
      if(ps.length)seg.push('师父：'+ps.map(e=>linNameOfKey(e.parent_key)+(e.status==='confirmed'?'✓':'?')).join('、'));
      if(fathers.length)seg.push('父亲：'+fathers.map(e=>linNameOfKey(e.parent_key)).join('、'));
      if(dailas.length)seg.push('代拉：'+dailas.map(e=>linNameOfKey(e.parent_key)).join('、'));
      if(hq)seg.push('海清');
      if(bks.length)seg.push('不可考');
      return seg.length?('当前：'+seg.join(' · ')):'当前：待考证';
    }
    return '新卡默认「待考证」';
  };
  const linChosenTxt=()=>ovOps.length?ovOps.map(o=>(o.mode==='extra'?'另记师父':OV_LIN_LABEL[o.mode])+' '+(o.key?linNameOfKey(o.key):'')).join('；'):'本次不改师承';
  const linRow=$('ovLinCur');
  const linSync=()=>{
    if(linRow)linRow.innerHTML=linCurTxt()+'<br><b style="color:#2a5aa8">发布后：'+linChosenTxt()+'</b>';
    const lst=$('ovLinList');
    if(lst)lst.innerHTML=ovOps.length?ovOps.map((o,i)=>`<span class="anote" style="margin:0 4px 0 0;display:inline-flex;align-items:center;gap:3px">${ovEsc(OV_LIN_LABEL[o.mode]||o.mode)}${o.key?'·'+ovEsc(linNameOfKey(o.key)):''}<button type="button" class="lnDel" data-i="${i}" style="cursor:pointer;color:#c33;border:0;background:none;font-size:13px">✕</button></span>`).join(''):'';
    if(lst)lst.querySelectorAll('.lnDel').forEach(b=>b.onclick=()=>{ovOps.splice(+b.dataset.i,1);linSync()});
  };
  linSync();
  $('ovBody').querySelectorAll('[data-lin]').forEach(b=>b.onclick=()=>{
    const m=b.dataset.lin;
    if(m==='none'){ovOps=[];$('ovLinPick').innerHTML='';linSync();return}
    if(['haiqing','bukao'].indexOf(m)>=0){ovOps=ovOps.filter(o=>o.mode!==m);ovOps.push({mode:m,key:''});$('ovLinPick').innerHTML='';linSync();return}
    /* 需要选人：master / extra / fuzi / daila / tiaomen / qingmen */
    $('ovLinPick').innerHTML='<div class="anote" style="margin:0 0 4px">为「'+OV_LIN_LABEL[m]+'」选择一位（卡池内搜索）：</div><input id="ovLinQ" placeholder="输入姓名搜索" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid #b9c8e8;border-radius:8px;background:#fff;font-size:13px;font-family:var(--kai)"><div id="ovLinHits" class="arow" style="flex-wrap:wrap;margin-top:6px"></div>';
    const q=$('ovLinQ'),hits=$('ovLinHits');
    q.focus();
    q.oninput=()=>{
      const v=q.value.trim().toLowerCase();if(!v){hits.innerHTML='';return}
      const list=ALL.filter(x=>x.type==='actor'&&(!c||x.key!==c.key)&&String(x.name).toLowerCase().includes(v)).slice(0,8);
      hits.innerHTML=list.length?list.map(x=>`<button class="abtn asmall lnpick" data-k="${ovEsc(x.key)}" style="margin:2px">${ovEsc(x.name)}</button>`).join(''):'<span class="anote" style="margin:0">卡池里没有这位——可先取消，去申卡收录后再设</span>';
      hits.querySelectorAll('.lnpick').forEach(btn=>btn.onclick=()=>{
        ovOps.push({mode:m,key:btn.dataset.k});
        hits.innerHTML='<span class="anote" style="margin:0">已添加 '+OV_LIN_LABEL[m]+'：'+ovEsc(linNameOfKey(btn.dataset.k))+'（下方可 ✕ 撤销）</span>';
        linSync();
      });
    };
  });
  if($('ov_useimg'))$('ov_useimg').addEventListener('change',()=>{ovImgSync();updPreview()});
  /* v12.16 照片焦点滑块：实时更新数值 + 预览取景 */
  if($('ovPos'))$('ovPos').oninput=e=>{
    if($('ovPosVal'))$('ovPosVal').textContent=e.target.value+'%';
    try{updPreview()}catch(_){}
  };
  /* v11.2 女演员勾选 ↔ tags 同步：勾上则 tags 含「女相声演员」，取消则移除 */
  if($('ov_female'))$('ov_female').onchange=e=>{
    const ti=$('ov_tags');if(!ti)return;
    let parts=ti.value.split(/[,，、;；\s]+/).filter(Boolean).filter(x=>x!=='女相声演员'&&x!=='巾帼');
    if(e.target.checked)parts.push('女相声演员');
    ti.value=parts.join('，');
  };
  const close=()=>{$('ovEditor').style.display='none';document.documentElement.style.overflowY='auto'};
  $('ovCancel').onclick=close;
  if($('ovDel'))$('ovDel').onclick=async()=>{
    if(!confirm('确定下架「'+c.name+'」？全站立即移除此卡（可随时恢复）。'))return;
    try{
      const res=await cloud.database.rpc('xs_ov_set',{p_secret:ADMIN_KEY,p_kind:'del',p_okey:c.key,p_row:null,p_fb_id:r.id||null,p_note:'下架 '+c.name});
      let vis='';try{vis=ovVisualHtml(c,null,[{label:'状态',from:'全站可见',to:'已下架'}],{note:'记录 #'+((res&&res.data)||'')+' · 可随时恢复生效'})}catch(_){}
      ovDoneShow('已下架 · 全站已生效',[`已下架「${ovEsc(c.name)}」`,'全站实时生效 · 观众端立即看不到该卡'],'✕',vis);close();aOvLoad();
    }catch(e){toast('发布失败：'+((e&&e.message)||'网络异常'))}
  };
  function collectRow(){
    const v=id=>{const el=$(id);return el?el.value.trim():''};
    const row={rare:ovSelRare};
    if(ty==='actor'){
      row.n=v('ov_n')||cur.n;
      if(isAdd){row.era=v('ov_era')||'当代';row.region=v('ov_region')||'各地';row.org=v('ov_org')||'青年演员'}
      else{
        if($('ov_era')&&v('ov_era'))row.era=v('ov_era');
        if($('ov_region')&&v('ov_region'))row.region=v('ov_region');
        if($('ov_org')&&v('ov_org'))row.org=v('ov_org');
      }
      /* v9.33：清空介绍要真的清空，不再被当成「没改」吞掉 */
      if($('ov_desc'))row.desc=$('ov_desc').value.trim();
    }else if(ty==='duo'||ty==='master'){
      row.a=v('ov_a')||cur.a;row.b=v('ov_b')||cur.b;
      if($('ov_desc'))row.desc=$('ov_desc').value.trim();
    }else if(ty==='spring'){
      row.year=v('ov_year')||cur.year;row.n=v('ov_n')||cur.n;row.who=v('ov_who2')||v('ov_who')||cur.who;
    }else if(ty==='history'){
      row.year=v('ov_year')||cur.year;row.n=v('ov_n')||cur.n;
      if($('ov_desc'))row.desc=$('ov_desc').value.trim();
    }else if(ty==='work'){
      row.n=v('ov_n')||cur.n;
      if(v('ov_who'))row.who=v('ov_who');
      if($('ov_desc'))row.desc=$('ov_desc').value.trim();
    }else{
      row.n=v('ov_n')||cur.n;
      if($('ov_desc'))row.desc=$('ov_desc').value.trim();
    }
    if($('ov_img')&&v('ov_img'))row.img=v('ov_img');
    if($('ov_tags')&&$('ov_tags').value.trim())row.tags=$('ov_tags').value.trim();
    /* v12.16 卡面照片焦点：滑块值写进 row.objPos（默认18不写，避免无意义改动） */
    if($('ovPos')){const pv=+($('ovPos').value);if(pv!==18)row.objPos=pv}
    if(isAdd)row.ty=ty;
    let photoAdded=false;
    if(ovImgNew){row.img=ovImgNew;photoAdded=true}/* v9.43 编辑器新上传的照片优先 */
    else if($('ov_useimg')&&$('ov_useimg').checked&&d.img){row.img=d.img;photoAdded=true}
    if(isAdd&&!row.n&&!row.a)return {err:'请填写名称',row,photoAdded};
    return {row,photoAdded};
  }
  function visualOf(row){
    try{
      /* 编辑预览的「发布前」= 玩家此刻看到的卡（可能已含历史 override），不是源码原始卡 */
      const base=isAdd?null:c;
      const after=ovApplyRow(base,row,isAdd);
      const rows=ovDiffRows(base,row,ty,isAdd);
      const note=(d.img&&$('ov_useimg')&&$('ov_useimg').checked)?'已勾选采用观众提交的照片':'';
      return {base,after,rows,html:ovVisualHtml(base,after,rows,{note})};
    }catch(e){
      return {base:null,after:null,rows:[],html:'<div class="ovDiffRow"><span class="ovDiffSame">预览生成失败（不影响发布）</span></div>'};
    }
  }
  function updPreview(){$('ovPreview').innerHTML=visualOf(collectRow().row).html}
  $('ovGo').onclick=async()=>{
    const got=collectRow();
    if(got.err){toast(got.err);return}
    const row=got.row,photoAdded=got.photoAdded;
    /* v9.36 幂等防重：申卡卡名若已在卡池（之前的 add 已生效），本次发布改走「改字段」，
       按 key 定位覆盖更新——不再 insert 新记录，修多少次都只有一张卡。
       v9.43 发布前先拉一遍云端最新改动并重新应用，保证「是否已存在」判断基于最新数据，
       不再出现同名卡第二条 add 记录被应用规则跳过（填了不管用的根因）。 */
    if(isAdd){try{await loadOverrides()}catch(_){}}
    let pubKind, pubOkey, isUpdate=false;
    if(isAdd){
      const nm=(ty==='duo'||ty==='master')?[row.a||cur.a,row.b||cur.b].filter(Boolean).join('·'):(row.n||cur.n||'');
      const targetKey=(ty==='actor'||ty==='duo'||ty==='master')?ty+':'+nm:'';
      const exist=targetKey?ALL.find(x=>x.key===targetKey):null;
      if(exist){pubKind=ty;pubOkey=exist.key;isUpdate=true}
      else{pubKind='add';pubOkey=''}
    }else{pubKind=ty;pubOkey=key}
    /* 防退化：改名后不得与其他现有卡重名 */
    if(!isAdd||isUpdate){
      const newName=(ty==='duo'||ty==='master')?[row.a||cur.a,row.b||cur.b].filter(Boolean).join('·'):row.n;
      const selfKey=isUpdate?pubOkey:key;
      if(newName&&newName!==c.name&&ALL.some(x=>x.name===newName&&x.key!==selfKey)){toast('改名「'+newName+'」与现有卡重名，会造成重复卡；请换名字或先处理同名卡');return}
    }
    const btn=$('ovGo');btn.textContent='发布中…';btn.disabled=true;
    const pv=visualOf(row);
    const note=ovNoteOf(pv.rows,isUpdate?('更新申卡 '+(row.n||row.a||c.name)):isAdd?('上新 '+ty):('作者编辑 '+(c?c.name:key)));
    try{
      const res=await cloud.database.rpc('xs_ov_set',{p_secret:ADMIN_KEY,p_kind:pubKind,p_okey:pubOkey,p_row:row,p_fb_id:r.id||null,p_note:note});
      const ovId=res&&res.data;
      /* v9.32 照片提交：观众投稿的照片不只改主图，还要进图集
         v9.43 新卡也上图集：key 按 add 规则推算（演员/搭档/师徒为 ty:名字，其余为 ty-new-记录号） */
      if(photoAdded){
        const albumKey=isUpdate?pubOkey:(pubKind==='add'?((ty==='actor'||ty==='duo'||ty==='master')?ty+':'+((ty==='duo'||ty==='master')?[row.a,row.b].filter(Boolean).join('·'):(row.n||'')):ty+'-new-'+ovId):pubOkey);
        try{
          const arr=(typeof OVR_ALBUM!=='undefined'&&OVR_ALBUM[albumKey])||[];
          const im=ovImgNew||(($('ov_useimg')&&$('ov_useimg').checked&&d.img)?d.img:null)||row.img;
          if(albumKey&&im&&!arr.includes(im))await cloud.database.rpc('xs_ov_set',{p_secret:ADMIN_KEY,p_kind:'photos',p_okey:albumKey,p_row:{album:[im],replace:false},p_note:'照片上图 '+(c?c.name:(row.n||row.a||''))});
        }catch(_){}
      }
      /* v9.43 师承定格：编辑器里选了师父/海清/不可考，发布时经 xs_lin_set 直接写 confirmed，
         同类竞争的已定格记录自动降回待定（打擂台） */
      let linMsg='';
      if(ty==='actor'&&ovOps.length){
        const child='actor:'+(row.n||cur.n||'');
        const done=[],fail=[];
        for(const o of ovOps){
          const rel=OV_LIN_MODE[o.mode]||'shicheng';
          const addmode=(o.mode==='extra')?'extra':'primary';
          /* 另记师父 / 父亲 / 代拉 / 跳门 / 清门 用 extra 避免清掉主师承已有关系；
             主师父 / 海清 / 不可考 用 primary 走打擂台互斥 */
          const mode2=(['extra','fuzi','daila','tiaomen','qingmen'].indexOf(o.mode)>=0)?'extra':'primary';
          try{
            await cloud.database.rpc('xs_lin_set',{p_secret:ADMIN_KEY,p_parent:o.key||'',p_child:child,p_rel:rel,p_addmode:mode2,p_note:'作者定谱 · 审查站'+(r&&r.id?' #'+r.id:'')});
            done.push((OV_LIN_LABEL[o.mode]||o.mode)+(o.key?'·'+linNameOfKey(o.key):''));
          }catch(e2){fail.push((OV_LIN_LABEL[o.mode]||o.mode))}
        }
        linMsg=done.length?('已定格：'+done.join('、')):'';
        if(fail.length)linMsg+=(linMsg?' · ':'')+'写入失败：'+fail.join('、');
        try{if(typeof linLoad==='function')await linLoad(true)}catch(_){}
      }
      /* v9.43 发布成功后立即重放云端改动，本机即刻看到新卡/新内容（不用手动刷新） */
      try{await loadOverrides()}catch(_){}
      const vis=pv.html.replace('全站实时生效','记录 #'+ovId+' · 全站实时生效');
      ovDoneShow('发布到全站成功',[
        isUpdate?`卡「${ovEsc(row.n||row.a||'')}」已在卡池——本次为<b>更新</b>该卡内容，不会产生重复卡`:(isAdd?`新卡「${ovEsc(row.n||row.a||'')}」（${row.rare}）已加入卡池`:`已把「${ovEsc(c?c.name:key)}」的改动发布到全站`),
        `本次改动：${ovEsc(note)}`,
        linMsg||`改动记录 #${ovId||'?'} · 全站实时生效 · 刷新玩家端即可看到`
      ],'✓',vis);
      r._ov=true;
      try{close();aOvLoad();aCloudRender(lastCloudRows)}catch(_){}
    }catch(e){btn.disabled=false;btn.textContent='发布到全站';toast('发布失败：'+((e&&e.message)||'网络异常'))}
  };
  $('ovBody').querySelectorAll('input,textarea').forEach(el=>el.addEventListener('input',updPreview));
  rr.querySelectorAll('.fchip').forEach(el=>el.addEventListener('click',()=>setTimeout(updPreview,0)));
  if($('ov_useimg'))$('ov_useimg').addEventListener('change',updPreview);
  updPreview();
}
function ovAnyInit(){
  /* v9.26 图鉴式堆卡：全部卡直接铺出来，顶部搜索即时过滤，点卡片即改 */
  const list=$('aOvAnyList');const inp=$('aOvAny');
  const render=()=>{
    const q=(inp.value||'').trim().toLowerCase();
    const hits=ALL.filter(c=>c.rare!=='SH'&&c.rare!=='ki'&&(!q||String(c.name).toLowerCase().includes(q)||String(c.data[3]||'').toLowerCase().includes(q)||String(c.data[4]||'').toLowerCase().includes(q)));
    if(!hits.length){list.innerHTML='<div class="aempty">没有匹配的卡</div>';return}
    const frag=document.createDocumentFragment();
    hits.forEach(c=>{
      const cell=document.createElement('div');cell.className='aPick';
      const img=coverImg(c);
      cell.innerHTML=(img?`<img src="${img}" loading="lazy" onerror="this.style.display='none'">`:'<div class="apNone">'+(c.name||'笑')[0]+'</div>')+`<div class="apr">${rdisp(c.rare)}</div><div class="apn">${ovEsc(c.name)}</div>`;
      cell.onclick=()=>ovEdit({kind:'free',payload:{t:c.key}});
      frag.appendChild(cell);
    });
    list.innerHTML='';list.appendChild(frag);
  };
  inp.oninput=render;render();
}
/* ===== 作者全能编辑：新建卡 / 卡包内容 / 图片排版 ===== */
function aAddInit(){
  const box=$('aAddTypes');if(!box)return;
  const TYPES=[['actor','演员卡'],['duo','双人卡'],['master','师徒卡'],['spring','春晚卡'],['history','事件卡'],['work','作品卡'],['region','地区卡']];
  box.innerHTML=TYPES.map(([k,n])=>`<button class="abtn asmall" data-ty="${k}" style="margin:3px">${n}</button>`).join('');
  box.querySelectorAll('button').forEach(b=>b.onclick=()=>{
    ovEdit({kind:'add',payload:{ty:b.dataset.ty}});
  });
}
let _packKeys=[],_packCurId=null,_packMoves={};
function aPackInit(){
  const sel=$('aPackSel');if(!sel)return;
  sel.innerHTML=PACKS.map(p=>`<option value="${p.id}">${ovEsc(p.name)}（${p.id} · ${p.pool}）</option>`).join('');
  /* v12.16 卡包管理：展开即列出该包当前实际能开出的全部卡，逐张可「移出本包」或「移到其他包」。
     每条改动写 kind=pack 的 keys 白名单（复用现有通道，全站实时生效）。移到其他包 = 本包移除 + 目标包加入。 */
  const baseKeys=p=>{
    if(Array.isArray(p._keys)&&p._keys.length)return p._keys.slice();
    try{return poolFor(p).map(c=>c.key)}catch(e){return []}
  };
  const render=()=>{
    const p=PACKS.find(x=>x.id===sel.value);if(!p){$('aPackBody').innerHTML='';return}
    if(_packCurId!==p.id){_packCurId=p.id;_packKeys=baseKeys(p)}
    const keys=_packKeys;
    const list=keys.map(k=>ALL.find(c=>c.key===k)).filter(Boolean);
    /* v12.46 卡包内容支持搜索：只过滤显示，不影响包内实际内容 */
    const _pq=(($('aPackQ')&&$('aPackQ').value)||'').trim().toLowerCase();
    const shown=_pq?list.filter(c=>((c.name||'')+' '+c.key).toLowerCase().includes(_pq)):list;
    shown.sort((a,b)=>{
      const ord={UR:0,X:0,ZR:0,SSR:1,SR:2,R:3,N:4};return (ord[a.rare]||5)-(ord[b.rare]||5);
    });
    const rows=shown.map(c=>`<div class="pkRow" style="display:flex;align-items:center;gap:6px;padding:5px 7px;margin:3px 0;background:#fff9ee;border:1px solid #e6d8bd;border-radius:9px">
      <span class="pkRare qchip ${QCLS[c.rare]||'qT'}" style="flex:none">${rdisp(c.rare)}</span>
      <span style="flex:1;font-size:13px;color:#3a2500;font-family:var(--kai)">${ovEsc(c.name)}</span>
      <button class="abtn asmall pkOut" data-k="${ovEsc(c.key)}" title="移出本包">移出</button>
      <button class="abtn asmall pkMove" data-k="${ovEsc(c.key)}" title="移到其他包">移到</button>
    </div>`).join('');
    const moves=Object.keys(_packMoves).length?`<div class="anote" style="margin-top:6px">待发布跨包移动：${Object.entries(_packMoves).map(([tid,ks])=>`${ovEsc(PACKS.find(x=>x.id===tid)?.name||tid)} +${ks.length}`).join(' · ')}</div>`:'';
    $('aPackBody').innerHTML=`<div class="anote" style="margin-bottom:6px">当前：<b>${ovEsc(p.name)}</b> · 卡池 ${ovEsc(p.pool)} · 每包 ${p.size||1} 张 · tier ${p.tier||1}<br>共 <b>${keys.length}</b> 张可开出${_pq?'（匹配 '+shown.length+' 张）':''}。逐张可移出本包或移到其他包，改动发布后全站实时生效。</div>
      <div style="margin:8px 0;max-height:340px;overflow-y:auto">${rows||'<span class="anote">'+( _pq?'没有匹配的卡':'这个包当前没有卡')+'</span>'}</div>
      ${moves}
      <div style="margin:10px 0;padding-top:8px;border-top:1px dashed #cdbb9c">
        <div class="anote" style="margin-bottom:5px">＋ 加卡进本包：输入卡名回车，点结果加入</div>
        <input type="text" class="akey" id="pkAdd" placeholder="如：马三立 / 侯宝林">
        <div class="arow" style="margin-top:6px"><button class="abtn asmall" id="pkAddBtn">＋ 查找加入</button></div>
        <div id="pkHits" style="margin-top:6px"></div>
      </div>
      <div style="margin:10px 0;padding-top:8px;border-top:1px dashed #cdbb9c">
        <div class="anote" style="margin-bottom:5px">也可改包名/每包张数/品质（留空保持不变）</div>
        <div class="arow">${ovInp('pkName','包名',p.name)}${ovInp('pkSize','每包张数',String(p.size||1))}${ovInp('pkTier','品质tier',String(p.tier||1))}</div>
      </div>
      <div class="arow" style="margin-top:10px"><button class="abtn" id="pkGo">发布到全站</button><button class="abtn agray" id="pkReset">↺ 还原为默认池</button></div>`;
    // 移出本包
    $('aPackBody').querySelectorAll('.pkOut').forEach(b=>b.onclick=()=>{
      const i=keys.indexOf(b.dataset.k);if(i>=0)keys.splice(i,1);render();
    });
    // 移到其他包：弹目标包选择
    $('aPackBody').querySelectorAll('.pkMove').forEach(b=>b.onclick=()=>{
      const k=b.dataset.k;
      const opts=PACKS.filter(x=>x.id!==p.id).map(x=>`<option value="${x.id}">${ovEsc(x.name)}</option>`).join('');
      const box=document.createElement('div');box.className='cropMask';box.style.zIndex=260;
      box.innerHTML=`<div class="cropBox"><div class="cropTitle">移卡到哪个包？</div>
        <div class="anote" style="margin-bottom:8px">「${ovEsc(ALL.find(c=>c.key===k)?.name||k)}」将移出「${ovEsc(p.name)}」，加入所选包</div>
        <select class="akey" id="pkMoveSel" style="width:100%">${opts}</select>
        <div class="cropBtns" style="grid-template-columns:1fr 1fr;margin-top:12px">
          <button class="abtn cropCancel" id="pkMoveCancel">取消</button>
          <button class="abtn cropOK" id="pkMoveOk">移到该包</button>
        </div></div>`;
      document.body.appendChild(box);
      $('pkMoveCancel').onclick=()=>box.remove();
      $('pkMoveOk').onclick=()=>{
        const tid=$('pkMoveSel').value;if(!tid){toast('选一个包');return}
        const i=keys.indexOf(k);if(i>=0)keys.splice(i,1);
        (_packMoves[tid]=_packMoves[tid]||[]);if(!_packMoves[tid].includes(k))_packMoves[tid].push(k);
        box.remove();render();toast('已标记移动 · 点「发布到全站」生效');
      };
    });
    $('pkReset').onclick=()=>{_packKeys=baseKeys(PACKS.find(x=>x.id===p.id)||p);_packMoves={};render();toast('已还原为默认池（发布后生效）')};
    // 加卡
    $('pkAddBtn').onclick=()=>addHits();
    $('pkAdd').onkeydown=e=>{if(e.key==='Enter')addHits()};
    const addHits=()=>{
      const q=$('pkAdd').value.trim();if(!q){toast('输入卡名');return}
      const hits=ALL.filter(c=>c.rare!=='SH'&&String(c.name).includes(q)).slice(0,20);
      $('pkHits').innerHTML=hits.map(c=>`<button class="abtn asmall pkpick" data-k="${ovEsc(c.key)}" style="margin:3px">${ovEsc(c.name)}（${rdisp(c.rare)}）</button>`).join('')||'<span class="anote">没找到</span>';
      $('pkHits').querySelectorAll('.pkpick').forEach(b=>b.onclick=()=>{
        if(!keys.includes(b.dataset.k))keys.push(b.dataset.k);
        $('pkAdd').value='';$('pkHits').innerHTML='';render();
      });
    };
    $('pkGo').onclick=async()=>{
      const row={keys:keys.slice()};
      if($('pkName').value.trim())row.name=$('pkName').value.trim();
      if($('pkSize').value.trim())row.size=Math.max(1,parseInt($('pkSize').value)||1);
      if($('pkTier').value.trim())row.tier=Math.max(1,parseInt($('pkTier').value)||1);
      try{
        const btn=$('pkGo');btn.textContent='发布中…';btn.disabled=true;
        // 本包 + 所有跨包目标的 keys 一起写
        const jobs=[{id:p.id,row,name:p.name}];
        for(const tid in _packMoves){
          const tp=PACKS.find(x=>x.id===tid);if(!tp)continue;
          const tks=(Array.isArray(tp._keys)&&tp._keys.length)?tp._keys.slice():baseKeys(tp);
          _packMoves[tid].forEach(k=>{if(!tks.includes(k))tks.push(k)});
          jobs.push({id:tid,row:{keys:tks},name:tp.name});
        }
        let lastId='?';
        for(const j of jobs){
          const res=await cloud.database.rpc('xs_ov_set',{p_secret:ADMIN_KEY,p_kind:'pack',p_okey:j.id,p_row:j.row,p_note:'卡包内容定制 '+j.name});
          if(res&&res.data)lastId=res.data;
        }
        const moveTxt=Object.keys(_packMoves).length?` · 跨包移动 ${Object.values(_packMoves).reduce((a,k)=>a+k.length,0)} 张`:'';
        ovDoneShow('发布到全站成功',[
          `「${ovEsc(p.name)}」：${keys.length} 张卡${row.size?` · 每包 ${row.size} 张`:''}${moveTxt}`,
          `改动记录 #${lastId} · 全站实时生效 · 新抽卡立即按新内容出`
        ],'✓');
        _packMoves={};
        try{OVR_ON=false;await loadOverrides();aOvLoad()}catch(_){}
      }catch(e){const btn=$('pkGo');if(btn){btn.disabled=false;btn.textContent='发布到全站'}toast('发布失败：'+((e&&e.message)||'网络异常'))}
    };
  };
  sel.onchange=render;
  const _pqEl=$('aPackQ');
  if(_pqEl){let _t=null;_pqEl.oninput=()=>{clearTimeout(_t);_t=setTimeout(render,200)}}
  render();
}
let _photoCtx=null;
function aPhotoInit(){
  const inp=$('aPhotoCard');if(!inp)return;
  const body=$('aPhotoBody');
  const render=()=>{
    body.className='aPickGrid';
    const q=(inp.value||'').trim().toLowerCase();
    const hits=ALL.filter(c=>!q||String(c.name).toLowerCase().includes(q));
    if(!hits.length){body.innerHTML='<div class="aempty">没有匹配的卡</div>';return}
    const frag=document.createDocumentFragment();
    hits.forEach(c=>{
      const cell=document.createElement('div');cell.className='aPick';
      const img=coverImg(c);
      cell.innerHTML=(img?`<img src="${img}" loading="lazy" onerror="this.style.display='none'">`:'<div class="apNone">'+(c.name||'笑')[0]+'</div>')+`<div class="apr">${rdisp(c.rare)}</div><div class="apn">${ovEsc(c.name)}</div>`;
      cell.onclick=()=>photoEditor(c);
      frag.appendChild(cell);
    });
    body.innerHTML='';body.appendChild(frag);
  };
  inp.oninput=render;render();
}
/* 相册图片压缩为 dataURI（最长边 1280，JPEG 0.82），避免超大图撑爆存档/RPC */
function aFileToDataUrl(file){
  return new Promise((resolve,reject)=>{
    const fr=new FileReader();
    fr.onerror=()=>reject(new Error('读取失败'));
    fr.onload=()=>{
      const img=new Image();
      img.onerror=()=>reject(new Error('图片解码失败'));
      img.onload=()=>{
        const MAX=1280;let w=img.width,h=img.height;
        if(w>h&&w>MAX){h=Math.round(h*MAX/w);w=MAX}else if(h>=w&&h>MAX){w=Math.round(w*MAX/h);h=MAX}
        try{
          const cv=document.createElement('canvas');cv.width=w;cv.height=h;
          cv.getContext('2d').drawImage(img,0,0,w,h);
          resolve(cv.toDataURL('image/jpeg',0.82));
        }catch(e){resolve(fr.result)}
      };
      img.src=fr.result;
    };
    fr.readAsDataURL(file);
  });
}
function photoEditor(c){
  /* v9.32 手机优先的照片编辑器：大图封面 + 网格缩略图 + 上移/下移 + 单张替换 + 相册加图 */
  /* v9.34 根因修复：此局部变量原名 cloud，遮蔽了全局云 SDK 对象（let cloud），
     导致下方 peGo 里 cloud.database.rpc(...) 实际对「封面数字/null」取 .database 而静默抛错，
     表现为「图片排版发布到全站怎么点都不管用」。改为 cloudCover，让 cloud 正确指向全局 SDK。 */
  const cloudCover=(typeof OVR_COVER!=='undefined'&&OVR_COVER[c.key]!=null)?OVR_COVER[c.key]:null;
  /* v9.32 修复「照片修改不了」：单张照片的卡 albumImgs 按设计返回 null，
     审查站必须回退到主图当单张图集，否则这些卡的图集编辑器是空的 */
  let base=albumImgs(c);
  if(!base||!base.length){const one=coverImg(c);base=one?[one]:[]}
  _photoCtx={c,album:base.slice(),cover:0,removed:[]};/* v12.3 removed 记录本次删掉的照片 hash，发布时全站拉黑 */
  let cover=cloudCover!=null?cloudCover:(_covers[c.name]|0);
  const draw=()=>{
    const {album}=_photoCtx;
    if(cover>=album.length)cover=0;
    _photoCtx.cover=cover;
  const body=$('aPhotoBody');
  body.className='';/* v9.32：容器自带 aPickGrid(多列网格)，编辑器必须清除，否则按钮被挤成竖排 */
  const tile=(src,i)=>`<div class="peTile${i===cover?' cover':''}" data-i="${i}" draggable="true">
      <img src="${ovEsc(src)}" alt="第${i+1}张" loading="lazy">
      <div class="peNo">#${i+1}</div>${i===cover?'<div class="peCovTag">封面</div>':''}
      <div class="peOps">
        <button class="peUp" data-i="${i}" title="上移">↑</button>
        <button class="peDown" data-i="${i}" title="下移">↓</button>
        <button class="peCov${i===cover?' on':''}" data-i="${i}" title="设为封面">封面</button>
        <button class="peCrop" data-i="${i}" title="拖动调整构图">构图</button>
        <button class="peRep" data-i="${i}" title="替换这张">换</button>
        <button class="peDel del" data-i="${i}" title="删除">✕</button>
      </div></div>`;
    body.innerHTML=`<div class="peHead"><button class="abtn asmall agray" id="peBack">‹ 返回</button>
        <div class="peTitle">${ovEsc(c.name)}<span style="font-size:11px;color:#9a8a72;font-weight:400"> · ${album.length} 张 · 第 ${cover+1} 张为封面</span></div></div>
      ${album.length?`<div class="peHero"><img id="peHeroImg" src="${ovEsc(album[cover])}" alt="封面大图"><div class="peHeroTag">第 ${cover+1} 张 · 封面（点开看大图）</div></div>`:'<div class="aempty">暂无照片 · 从相册加图或粘贴地址开始</div>'}
      <div class="peGrid" id="peGrid">${album.map(tile).join('')}</div>
      <div style="margin:12px 0 4px;font-size:11px;color:#7a6a50;font-family:var(--kai)">加图（可多选 · 自动压缩）</div>
      <div class="peAdd"><label class="abtn phAddFile">＋ 从相册选图<input type="file" id="peFile" accept="image/*" multiple></label>
        <input type="text" id="peUrl" placeholder="图片地址，一行一张 或 粘贴单张" style="flex:1;min-width:140px;height:36px;border:1px solid #cdbb9c;border-radius:10px;padding:0 10px;font-size:12px;background:#fffdf6;box-sizing:border-box">
        <button class="abtn" id="peUrlBtn">＋ 添加</button></div>
      <div class="peFoot"><button class="abtn" id="peGo">发布到全站</button><button class="abtn agray" id="peReset">↺ 撤销改动</button></div>`;
    /* 大图预览 */
    const big=(src)=>{
      let ov=$('peBig');if(!ov){ov=document.createElement('div');ov.id='peBig';ov.className='peBig';document.body.appendChild(ov)}
      ov.innerHTML='';const im=document.createElement('img');im.src=src;
      const btn=document.createElement('button');btn.className='pvBtn';btn.textContent='关闭';btn.onclick=()=>ov.classList.remove('on');
      ov.appendChild(im);ov.appendChild(btn);ov.onclick=e=>{if(e.target===ov)ov.classList.remove('on')};ov.classList.add('on');
    };
    $('peHeroImg')&&($('peHeroImg').onclick=()=>big(album[cover]));
    /* 上移/下移：手机可用，替代桌面 HTML5 拖拽 */
    const move=(i,dir)=>{const to=i+dir;if(to<0||to>=album.length)return;
      const t=album[i];album[i]=album[to];album[to]=t;if(cover===i)cover=to;else if(cover===to)cover=i;draw()};
    body.querySelectorAll('.peUp').forEach(b=>b.onclick=()=>move(+b.dataset.i,-1));
    body.querySelectorAll('.peDown').forEach(b=>b.onclick=()=>move(+b.dataset.i,1));
    body.querySelectorAll('.peCov').forEach(b=>b.onclick=()=>{cover=+b.dataset.i;draw()});
    body.querySelectorAll('.peDel').forEach(b=>b.onclick=()=>{
      const i=+b.dataset.i,gone=album[i];
      if(gone){const hh=String(hash(gone));if(_photoCtx.removed.indexOf(hh)<0)_photoCtx.removed.push(hh)}
      album.splice(i,1);draw();
    });
    /* v12.3 对已有照片拖动/缩放调整构图：复用 openCrop 的数据URI 入参，完事替换该张 */
    body.querySelectorAll('.peCrop').forEach(b=>b.onclick=()=>{
      const i=+b.dataset.i,src=album[i];
      if(!src){toast('这张图没有可调整的内容');return}
      openCrop(src,(d)=>{album[i]=d;draw();toast('第 '+(i+1)+' 张构图已调整（记得发布）')},'拖动摆正 · 调整构图');
    });
    /* 单张替换：替换按钮触发隐藏文件选择 */
    body.querySelectorAll('.peRep').forEach(b=>b.onclick=()=>{
      const i=+b.dataset.i,inp=document.createElement('input');inp.type='file';inp.accept='image/*';
      inp.onchange=async()=>{const f=inp.files&&inp.files[0];if(!f)return;toast('处理图片中…');
        try{const d=await aFileToDataUrl(f);album[i]=d;draw();toast('已替换第 '+(i+1)+' 张（记得发布）')}
        catch(e){toast('替换失败：'+((e&&e.message)||'未知'))}};
      inp.click();
    });
    /* 桌面拖拽排序 */
    let dragIdx=-1;
    body.querySelectorAll('.peTile').forEach(row=>{
      row.addEventListener('dragstart',e=>{dragIdx=+row.dataset.i;row.style.opacity='.4';e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',String(dragIdx))}catch(_){}});
      row.addEventListener('dragend',()=>{row.style.opacity='';});
      row.addEventListener('dragover',e=>e.preventDefault());
      row.addEventListener('drop',e=>{e.preventDefault();const to=+row.dataset.i;
        if(dragIdx<0||dragIdx===to)return;
        const t=album.splice(dragIdx,1)[0];album.splice(to,0,t);
        if(cover===dragIdx)cover=to;else if(cover===to)cover=dragIdx;
        dragIdx=-1;draw();
      });
      row.querySelector('img').onclick=()=>big(album[+row.dataset.i]);
    });
    $('peUrlBtn').onclick=()=>{
      const lines=$('peUrl').value.split(/\n+/).map(x=>x.trim()).filter(Boolean);
      if(!lines.length){toast('先填图片地址');return}
      lines.forEach(x=>album.push(x));$('peUrl').value='';draw();toast('已添加 '+lines.length+' 张');
    };
    $('peFile').onchange=async e=>{
      const files=[...e.target.files];if(!files.length)return;toast('处理图片中…');
      try{for(const f of files)album.push(await aFileToDataUrl(f));draw();toast('已加 '+files.length+' 张（记得发布）')}
      catch(err){toast('加图失败：'+((err&&err.message)||'未知'))}
      e.target.value='';
    };
    $('peBack').onclick=()=>{_photoCtx=null;body.className='aPickGrid';aPhotoInit();$('aPhotoCard').value=''};
    $('peReset').onclick=()=>{photoEditor(c);toast('已撤销未发布的改动')};
    $('peGo').onclick=async()=>{
      const btn=$('peGo');btn.textContent='发布中…';btn.disabled=true;
      try{
        let vis='';try{vis=ovPhotoVisual({okey:c.key,row:{album:album.slice(),cover:cover}})}catch(_){}
        const res=await cloud.database.rpc('xs_ov_set',{p_secret:ADMIN_KEY,p_kind:'photos',p_okey:c.key,p_row:{album:album.slice(),cover:cover,replace:true},p_note:'图片排版 '+c.name+' · '+album.length+'张'});
        if(cover>0){try{await cloud.database.rpc('xs_ov_set',{p_secret:ADMIN_KEY,p_kind:'cover',p_okey:c.key,p_row:{cover:cover},p_note:'设封面 '+c.name})}catch(_){}}
        /* v12.3 全站拉黑：本次删掉的照片按 hash 写入云端黑名单，玩家端图集/直发/封面统一过滤 */
        const rm=(_photoCtx&&_photoCtx.removed)||[];let blacked=0;
        for(const hh of rm){
          try{await cloud.database.rpc('xs_ov_set',{p_secret:ADMIN_KEY,p_kind:'imgblack',p_okey:hh,p_row:{},p_note:'删除照片全站拉黑 · '+c.name});IMG_BLACK.add(hh);blacked++}catch(_){}
        }
        if(rm.length)_photoCtx.removed=[];
        ovDoneShow('发布到全站成功',[
          `「${ovEsc(c.name)}」图集已更新`,
          `共 ${album.length} 张照片${cover>0?` · 封面为第 ${cover+1} 张`:''} · 整集覆盖`,
          blacked?`已删除并全站拉黑 ${blacked} 张照片`:'',
          `改动记录 #${(res&&res.data)||'?'} · 全站实时生效 · 内置图不再重复追加`
        ].filter(Boolean),'✓',vis);
        /* 本地重载 / 重绘是回执后续，失败也不能把已成功发布报成失败 */
        try{OVR_ON=false;await loadOverrides();aOvLoad();photoEditor(c)}catch(_){}
      }catch(e){btn.disabled=false;btn.textContent='发布到全站';toast('失败：'+((e&&e.message)||'网络异常'))}
    };
  };
  draw();
}
/* ============ v9.35 用户上传板块：列出玩家直传照片，可下架/恢复 ============ */
let aUpRows=[],aUpTotal=0,aUpOffset=0,aUpRenderedCount=0,upImgIO=null,aUpQ='';
function ensureUpIO(){
  if(upImgIO||typeof IntersectionObserver==='undefined'||typeof window.adminRpc!=='function')return upImgIO;
  upImgIO=new IntersectionObserver(es=>{es.forEach(en=>{if(en.isIntersecting){upImgIO.unobserve(en.target);upImgLoad(en.target)}})},{rootMargin:'320px'});
  return upImgIO;
}
async function upImgLoad(im){
  const id=im.dataset.fid;if(!id||im.dataset.done||im.dataset.loading)return;
  im.dataset.loading='1';
  try{const src=await window.adminRpc('xs_review_img_v3',{p_id:+id});if(src){im.dataset.done='1';im.onerror=null;im.src=src}else{im.dataset.done='2';im.style.display='none'}}
  catch(e){im.dataset.loading='';im.dataset.done='3';im.alt='图片加载失败';im.style.opacity='.5'}
}
async function aUpLoad(reset){
  if(!cloud)return;
  const stat=$('aUpStat');
  if(reset!==false){aUpRows=[];aUpOffset=0;aUpRenderedCount=0;const bx=$('aUpList');if(bx)bx.innerHTML=''}
  if(stat)stat.textContent='加载中…';
  try{
    /* v12.28 改走分页 v5 的 up 分栏：只拉直传照片的 meta（不含图片本体，服务端已按图片指纹去重），
       图片进入视口后按 id 单张取（xs_review_img_v3），不再一次拖回几十 MB 堵死审查站。
       v12.33 修复：分批加载（每批 60），支持「加载更多」直到全部 648 张。 */
    const BATCH=60;
    const res=await window.adminRpc('xs_review_page_v5',{p_tab:'up',p_st:'all',p_q:(aUpQ||''),p_from:null,p_to:null,p_offset:aUpOffset,p_limit:BATCH});
    const rows=(res&&res.rows)||[];
    aUpTotal=(res&&res.total)||aUpRows.length;
    const mapped=rows.map(o=>({id:o.id,okey:o.target,name:(o.payload&&o.payload.n)||o.target,msg:(o.payload&&o.payload.msg)||'',status:o.status,has_img:o.has_img}));
    aUpRows=aUpRows.concat(mapped);
    aUpOffset+=rows.length;
    aUpRender();
  }catch(e){
    if(stat)stat.innerHTML='加载失败：<button class="abtn asmall" id="aUpRetry" style="margin-left:6px">重试</button>';
    const rb=$('aUpRetry');if(rb)rb.onclick=()=>aUpLoad(false);
  }
}
function aUpMore(){aUpLoad(false)}
function aUpRender(force){
  const all=aUpRows;
  /* v12.46 用户上传栏搜索：按上传者/卡名/编号过滤已加载的照片 */
  const q=(aUpQ||'').toLowerCase().trim();
  const rows=q?all.filter(o=>((o.name||'')+' '+(o.okey||'')+' '+'#'+o.id).toLowerCase().includes(q)):all;
  const on=rows.filter(o=>o.status==='pass').length;
  const more=all.length<aUpTotal;
  $('aUpStat').innerHTML=q
    ? `<b>匹配 ${all.length}</b> / 共 ${aUpTotal} 张（服务端已按关键词检索）`
    : `<b>生效 ${on}</b> / 共 ${aUpTotal} 张（已显示 ${all.length}）`;
  const box=$('aUpList');
  /* v12.33 增量渲染：加载更多只追加新卡片，已加载的图片不重绘、不重新请求。force=true 用于状态切换后重建。 */
  const oldMore=box.querySelector('#aUpMoreBtn');if(oldMore)oldMore.remove();
  if(!rows.length){box.innerHTML='<div class="aempty">'+(q?'没有匹配「'+ovEsc(aUpQ)+'」的上传照片':'暂无用户直传照片')+'<button class="abtn asmall" id="aUpRetry" style="margin-left:8px">重新加载</button></div>';
    const rb=$('aUpRetry');if(rb)rb.onclick=()=>aUpLoad(true);return}
  let grid=box.querySelector('.aUpGrid');
  const rebuild=force===true||!grid||aUpRenderedCount>rows.length||!!q;
  if(rebuild){box.innerHTML='';grid=document.createElement('div');grid.className='aUpGrid';box.appendChild(grid);aUpRenderedCount=0}
  const io=ensureUpIO();
  const slice=rows.slice(aUpRenderedCount);
  slice.forEach(o=>{
    const live=o.status==='pass';
    const card=document.createElement('div');card.className='aUpCard'+(live?'':' off');
    /* v12.33 修复：必须带 data-fid，upImgLoad 靠它取 id 调 xs_review_img_v3 取图；
       旧版漏写此属性导致所有照片只有 alt 文字（破图）。onerror 兜底显示"图片暂不可用"。 */
    card.innerHTML=`<img data-fid="${o.id}" alt="${ovEsc(o.name||'')}" style="min-height:90px;background:#eee6d2" loading="lazy">
      <div class="upMeta">${ovEsc(o.name||o.okey)}${o.msg?`<div class="upT">${ovEsc(String(o.msg).slice(0,30))}</div>`:''}<div class="upT">#${o.id} · ${live?'生效中':'已下架'}</div></div>
      <div class="upActs"><button data-act="tg">${live?'下架':'恢复'}</button></div>`;
    const im=card.querySelector('img');
    im.onerror=()=>{im.dataset.done='3';im.alt='图片暂不可用';im.style.opacity='.5'};
    if(o.has_img===false)im.style.display='none';
    else if(io)io.observe(im);else upImgLoad(im);
    card.querySelector('[data-act="tg"]').onclick=async e=>{
      const b=e.currentTarget;b.disabled=true;
      try{
        await window.adminRpc('xs_review_v2',{p_id:o.id,p_status:live?'rej':'pass'});
        o.status=live?'rej':'pass';aUpRender(true);
        toast(live?'已下架 · 全站不再显示':'已恢复 · 全站重新显示');
      }catch(err){b.disabled=false;toast('操作失败：'+((err&&err.message)||'网络异常'))}
    };
    grid.appendChild(card);
  });
  aUpRenderedCount=q?0:rows.length;
  if(more){const mb=document.createElement('button');mb.id='aUpMoreBtn';mb.className='abtn agray';mb.style.cssText='display:block;width:100%;margin:12px 0';
    mb.textContent=`加载更多照片（已显示 ${all.length} / 共 ${aUpTotal}）`;mb.onclick=aUpMore;box.appendChild(mb)}
}
function aUpInit(){
  const btn=$('aUpLoad');if(btn)btn.onclick=aUpLoad;
  /* v12.46 用户上传栏搜索框 */
  const si=$('aUpSearch');
  if(si){let t=null;si.oninput=()=>{clearTimeout(t);t=setTimeout(()=>{aUpQ=si.value.trim();aUpLoad(true)},320)}}
}
/*ADMIN-JS2-END*//*ADMIN-JS-START*/function aInit(){
  if(location.hash!=='#admin')return;
  document.body.classList.add('adminMode');
  /* html/body 均为 overflow:hidden 且 body 固定 100% 高，审核台较长需整页滚动：放开 html 滚动并让 body 自然撑高 */
  document.documentElement.style.overflowY='auto';
  document.body.style.overflowY='auto';
  document.body.style.height='auto';
  $('mask').classList.add('hidden');save.seen=true;persist();
  const tabs=$('aTabs').querySelectorAll('.aTab');
  tabs.forEach(t=>t.onclick=()=>{
    tabs.forEach(x=>x.classList.remove('on'));t.classList.add('on');
    document.querySelectorAll('.aPage').forEach(p=>p.classList.toggle('on',p.dataset.p===t.dataset.p));
    try{localStorage.setItem('xs_admin_tab',t.dataset.p)}catch(e){}
  });
  try{const last=localStorage.getItem('xs_admin_tab');if(last){const t=[...tabs].find(x=>x.dataset.p===last);if(t)t.click()}}catch(e){}
  if(window.startReviewWorkbench){window.startReviewWorkbench();return}
  $('aGameBtn').onclick=()=>{location.hash='#game';location.reload()};
  /* v12.14 谱系定谱：审核台一键进入谱系作者模式（免第二口令）。
     通过 sessionStorage 标记把解锁状态带进同标签页的 lineage iframe（同源共享）；
     玩家直接打开正式站谱系图没有该标记 → 无任何作者入口、标记即时清除。 */
  $('aTreeBtn').onclick=()=>{
    try{sessionStorage.setItem('lin_auth_on','1')}catch(e){}
    $('treeFrame').src='lineage.html?embed=1&t='+Date.now();
    $('treeWrap').style.display='block';
  };
  $('treeBack').onclick=()=>{
    $('treeWrap').style.display='none';
    $('treeFrame').src='about:blank';
    try{sessionStorage.removeItem('lin_auth_on')}catch(e){}
  };
  $('aImport').onclick=()=>{
    const raw=$('aPaste').value;if(!raw.trim()){toast('请先粘贴勘误码');return}
    let n=0;
    raw.split(/\s+/).forEach(line=>{
      const d=aDecode(line);if(!d)return;
      if(aItems.some(x=>x.d&&x.d.t===d.t&&x.d.msg===d.msg&&x.d.img===d.img))return;
      aItems.push({id:Date.now()+'-'+Math.random().toString(36).slice(2,7),d,ts:Date.now(),st:'pending'});n++;
    });
    aPersist();$('aPaste').value='';aRender();
    toast('成功导入 '+n+' 条'+(n?'':' · 可能重复或格式不对'));
  };
  $('aClear').onclick=()=>{if(confirm('清空所有「已通过/已驳回」记录？（待审核保留）')){aItems=aItems.filter(x=>x.st==='pending');aPersist();aRender()}};
  $('aExport').onclick=()=>{
    const blob=new Blob([JSON.stringify(aItems,null,1)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='xs-corrections-backup.json';a.click();
  };
}
/*ADMIN-JS-END*/
/* v12.51 开屏弹窗互斥：免责声明优先，公告错峰。版本键提为全局，供关闭回调共用 */
const ANN_KEY='ann_v12490';
/* v12.27 更新公告：每个版本弹一次（仅已读过免责声明的用户自动弹，避免两层叠加） */
(function(){
  let seen=false;try{seen=localStorage.getItem(ANN_KEY)==='1'}catch(e){}
  if(location.hash!=='#admin'&&!seen&&save.seen){$('annMask').style.display='block'}
  $('annOk').onclick=()=>{$('annMask').style.display='none';try{localStorage.setItem(ANN_KEY,'1')}catch(e){}};
})();
aInit();
/* v9.30 师承数据预加载：缓存优先，云端刷新后图鉴小标同步 */
linLoad().then(()=>{try{if($('codexSheet').classList.contains('on'))buildGrid()}catch(e){}});
/* CAPY_BRIDGE_START · 卡皮巴拉专属特效桥接
   必须留在这个主 script 块内部：obf_html 逐块混淆、符号表不共享，只有同块内的
   save / persist / toast 才会跟着一起重命名，混淆后外挂层仍能拿到扣款与提示能力。
   外挂层（tools/xs-patch-capybara-v1.py 注入）只认 window.__XS_CAPY__，不碰主工程逻辑。 */
window.__XS_CAPY__={
  man:function(){try{return save.man|0}catch(e){return 0}},
  pay:function(n){try{if((save.man|0)<n)return false;save.man-=n;persist();return true}catch(e){return false}},
  toast:function(m){try{toast(m)}catch(e){try{alert(m)}catch(_){}}}
};
/* CAPY_BRIDGE_END */

<!-- 排行榜功能 -->
<script>
// 添加排行榜功能
function showLeaderboard() {
  // 创建排行榜容器
  const leaderboardContainer = document.createElement('div');
  leaderboardContainer.id = 'leaderboardModal';
  leaderboardContainer.className = 'modal';
  leaderboardContainer.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0,0,0,0.8);
    z-index: 1000;
    display: flex;
    justify-content: center;
    align-items: center;
    opacity: 0;
    transition: opacity 0.3s;
  `;
  
  leaderboardContainer.innerHTML = `
    <div style="background: #f0ebdd; border-radius: 16px; width: 90%; max-width: 500px; max-height: 80vh; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.3);">
      <div style="padding: 15px; background: linear-gradient(180deg, #d46a4a, #9e2b20); color: white; display: flex; justify-content: space-between; align-items: center;">
        <h2 style="margin: 0; font-size: 18px; font-family: var(--kai);">全国排行榜</h2>
        <button onclick="closeLeaderboard()" style="background: none; border: none; color: white; font-size: 24px; cursor: pointer;">×</button>
      </div>
      <div id="leaderboardContent" style="padding: 15px; overflow-y: auto; max-height: 60vh;">
        <div style="text-align: center; padding: 20px;">
          <div style="font-size: 14px; color: #8a6a3a; margin-bottom: 10px;">正在加载排行榜...</div>
          <div class="spinner" style="width: 30px; height: 30px; border: 3px solid #d46a4a; border-top: 3px solid transparent; border-radius: 50%; animation: spin 1s linear infinite; margin: 0 auto;"></div>
        </div>
      </div>
      <div style="padding: 10px; background: #e6e0d2; display: flex; justify-content: center;">
        <button onclick="closeLeaderboard()" style="padding: 8px 15px; background: #9e2b20; color: white; border: none; border-radius: 12px; cursor: pointer; font-family: var(--kai);">关闭</button>
      </div>
    </div>
  `;
  
  document.body.appendChild(leaderboardContainer);
  
  // 显示排行榜
  setTimeout(() => {
    leaderboardContainer.style.opacity = '1';
  }, 10);
  
  // 加载排行榜数据
  loadLeaderboardData();
}

function closeLeaderboard() {
  const modal = document.getElementById('leaderboardModal');
  if (modal) {
    modal.style.opacity = '0';
    setTimeout(() => {
      document.body.removeChild(modal);
    }, 300);
  }
}

async function loadLeaderboardData() {
  try {
    const {data, error} = await cloud.database.rpc('xs_leaderboard_v1', {p_limit: 50});
    if (error) throw error;
    
    const content = document.getElementById('leaderboardContent');
    if (!data || data.length === 0) {
      content.innerHTML = '<div style="text-align: center; padding: 20px; color: #8a6a3a;">暂无数据</div>';
      return;
    }
    
    let html = `
      <div style="display: grid; gap: 8px;">
        <div style="display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 5px; padding: 5px 10px; background: #e6e0d2; font-weight: bold; font-family: var(--kai);">
          <div>排名</div>
          <div>用户</div>
          <div>等级</div>
          <div>经验</div>
        </div>
    `;
    
    data.forEach((entry, index) => {
      const rank = entry.rank;
      const code = entry.code.substring(0, 6) + '...';
      const exp = Math.floor(entry.exp).toLocaleString();
      
      html += `
        <div style="display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 5px; padding: 8px 10px; background: ${index % 2 === 0 ? '#fffdf8' : '#f6f0e2'}; border-radius: 8px; font-size: 13px;">
          <div style="font-weight: bold; color: ${rank <= 3 ? '#d46a4a' : '#8a6a3a'};">#${rank}</div>
          <div style="color: #5d5442;">${code}</div>
          <div style="color: #5d5442;">Lv.${entry.lv}</div>
          <div style="color: #5d5442;">${exp}</div>
        </div>
      `;
    });
    
    html += '</div>';
    content.innerHTML = html;
  } catch (err) {
    console.error('加载排行榜失败:', err);
    const content = document.getElementById('leaderboardContent');
    content.innerHTML = '<div style="text-align: center; padding: 20px; color: #d46a4a;">加载失败，请稍后重试</div>';
  }
}

// 添加排行榜到底部导航
function initLeaderboardFeature() {
  // 在底部导航中添加排行榜按钮
  const footNav = document.querySelector('.footNav');
  if (footNav) {
    const leaderboardBtn = document.createElement('div');
    leaderboardBtn.className = 'navBtn';
    leaderboardBtn.innerHTML = `
      <span class="mi">🏆</span>
      <span class="mt">排行榜</span>
    `;
    leaderboardBtn.onclick = showLeaderboard;
    footNav.appendChild(leaderboardBtn);
  }
}

// 初始化排行榜功能
document.addEventListener('DOMContentLoaded', () => {
  initLeaderboardFeature();
});

/* 全国排行榜功能 */
function initLeaderboardFeature() {
  // 在底部导航中添加排行榜按钮
  const footNav = document.querySelector('.footNav');
  if (footNav) {
    const leaderboardBtn = document.createElement('div');
    leaderboardBtn.className = 'navBtn';
    leaderboardBtn.innerHTML = `
      <span class="mi">🏆</span>
      <span class="mt">排行榜</span>
    `;
    leaderboardBtn.onclick = showLeaderboard;
    footNav.appendChild(leaderboardBtn);
  }
}
