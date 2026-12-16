/* 园子穴头模拟器 · 审查站
   身份用 WorkBuddy 账号登录（平台 OAuth Relay），不再有口令。
   谁能审批由云端决定：xs_dp_admin 表里登记过的 uid 才读得到队列，
   表的 RLS 只放行「本人那一行」，申请表 xs_dp_apply 的读写策略是 xs_dp_is_admin()。 */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var CFG = window.DANG_CLOUD_CFG || {};
  var LIMIT = 24;
  var cloud = null, session = null, status = 'wait';

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m];
    });
  }
  var tt = null;
  function toast(m) {
    var el = $('#toast');
    el.textContent = m; el.classList.add('on');
    clearTimeout(tt); tt = setTimeout(function () { el.classList.remove('on'); }, 2600);
  }
  function when(t) {
    if (!t) return '';
    var d = new Date(t);
    if (isNaN(d.getTime())) return '';
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return (d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function reason(e) {
    if (!e) return '未知原因';
    var m = e.message || e.code || e.error_description || '';
    if (/未打开|not enabled|disabled/i.test(m)) return '这个应用还没打开 WorkBuddy 登录，去 WorkBuddy 管理面板开启后再试。';
    return m || '未知原因';
  }

  function initCloud() {
    if (cloud) return cloud;
    if (!window.WorkBuddyCloud || !window.WorkBuddyCloud.createWorkBuddyCloud) return null;
    cloud = window.WorkBuddyCloud.createWorkBuddyCloud({
      endpoint: CFG.endpoint,
      oauthRelayBaseUrl: CFG.oauthRelayBaseUrl,
      publishableKey: CFG.publishableKey
    });
    return cloud;
  }

  function showLock(msg) {
    $('#lock').style.display = '';
    $('#panel').style.display = 'none';
    $('#meBox').style.display = 'none';
    $('#stat').textContent = '未登录';
    if (msg) $('#lockTip').textContent = msg;
  }

  function showPanel() {
    var u = (session && session.user) || {};
    var nm = u.name || 'WorkBuddy 用户';
    $('#lock').style.display = 'none';
    $('#panel').style.display = '';
    $('#meBox').style.display = 'none';
    $('#nm').innerHTML = esc(nm) + '<i>审查员</i>';
    if (u.avatarUrl) $('#av').innerHTML = '<img src="' + esc(u.avatarUrl) + '" alt="">';
    else $('#av').textContent = String(nm).slice(0, 1);
    load();
  }

  /* 登录后确认身份：只问「我是谁、是不是审查员」，绝不自动登记。
     审查站和主站共用同一个 sharecode，任何人都能打开这一页，
     所以「第一位登录的人自动成为审查员」那种做法等于把审批权送出去。 */
  function checkAdmin() {
    return cloud.database.rpc('xs_dp_whoami_v1').then(function (r) {
      if (r && r.error) { showLock('云端没应答：' + reason(r.error)); return false; }
      var d = r && r.data;
      if (!d || !d.ok) {
        showLock(d && d.code === 'nologin' ? '登录状态没生效，重新登录一次。' : '进不去，换个网络再试。');
        return false;
      }
      if (!d.admin) { showUid(d.uid); return false; }
      $('#meBox').style.display = 'none';
      return true;
    });
  }

  function showUid(uid) {
    showLock('');
    $('#lockTip').textContent = '';
    $('#stat').textContent = '未登记';
    $('#uidOut').textContent = uid || '—';
    $('#meBox').style.display = '';
  }

  function boot() {
    if (!initCloud()) { showLock('登录组件没加载出来（CDN 没通），刷新重试一次。'); return; }
    var url = new URL(location.href);
    var isCb = url.searchParams.has('code') && url.searchParams.get('provider') === 'workbuddy';
    var step = isCb ? cloud.auth.handleWorkBuddyCallback() : cloud.auth.getSession();
    Promise.resolve(step).then(function (r) {
      if (r && r.error) { showLock('登录没走完：' + reason(r.error)); return; }
      if (!r || !r.data) { showLock('还没有登录。'); return; }
      session = r.data;
      if (isCb) {
        ['code', 'state', 'provider'].forEach(function (k) { url.searchParams.delete(k); });
        history.replaceState(null, '', url.pathname + url.search + url.hash);
      }
      return checkAdmin().then(function (ok) { if (ok) showPanel(); });
    }).catch(function (e) {
      showLock('出错了：' + reason(e));
    });
  }

  function load() {
    $('#list').innerHTML = '<div class="empty"><div class="spin"></div></div>';
    cloud.database.from('xs_dp_apply')
      .select('id,uid,nick,a,b,descr,img_a,img_b,status,note,at')
      .eq('status', status)
      .order('at', { ascending: true })
      .limit(LIMIT)
      .then(function (r) {
        if (r && r.error) {
          $('#list').innerHTML = '<div class="empty">读不到队列<br>' + esc(reason(r.error)) + '</div>';
          return;
        }
        var arr = (r && r.data) || [];
        $('#stat').textContent = arr.length + (arr.length >= LIMIT ? '+' : '') + ' 条';
        if (!arr.length) {
          $('#list').innerHTML = '<div class="empty">这一栏空着</div>';
          return;
        }
        render(arr);
      });
  }

  function render(arr) {
    $('#list').innerHTML = arr.map(function (x) {
      var pa = x.img_a ? '<div class="pic"><img src="' + esc(x.img_a) + '" alt=""></div>'
        : '<div class="pic">' + esc(String(x.a || '？').slice(0, 1)) + '</div>';
      var pb = x.img_b ? '<div class="pic"><img src="' + esc(x.img_b) + '" alt=""></div>'
        : '<div class="pic">' + esc(String(x.b || '？').slice(0, 1)) + '</div>';
      var acts = '';
      if (status === 'wait') {
        acts = '<div class="acts">'
          + '<button class="btn" data-ok="' + x.id + '">通 过</button>'
          + '<button class="btn no" data-no="' + x.id + '">驳 回</button></div>';
      } else if (status === 'ok') {
        acts = '<div class="acts"><button class="btn no" data-no="' + x.id + '">撤 回（改驳回）</button></div>';
      } else {
        acts = '<div class="acts"><button class="btn ghost" data-ok="' + x.id + '">改 为 通 过</button></div>';
      }
      return '<div class="card" data-id="' + x.id + '">'
        + '<div class="cardTop"><div class="pics">' + pa + pb + '</div>'
        + '<div class="meta"><b>' + esc(x.a) + ' · ' + esc(x.b) + '</b>'
        + '<div class="d">' + esc(x.descr || '（没写简介）') + '</div>'
        + '<div class="who">#' + x.id + ' · ' + esc(x.nick || '匿名') + ' · ' + when(x.at)
        + (x.note ? '<br>批注：' + esc(x.note) : '') + '</div></div></div>'
        + acts + '</div>';
    }).join('');

    $('#list').querySelectorAll('[data-ok]').forEach(function (b) {
      b.addEventListener('click', function () { act(b.dataset.ok, 'ok', ''); });
    });
    $('#list').querySelectorAll('[data-no]').forEach(function (b) {
      b.addEventListener('click', function () {
        var why = prompt('驳回理由（申请人会看到，可留空）', '');
        if (why === null) return;
        act(b.dataset.no, 'no', why);
      });
    });
  }

  function act(id, action, note) {
    cloud.database.from('xs_dp_apply')
      .update({ status: action, note: note || null, rv_at: new Date().toISOString() })
      .eq('id', id)
      .select('id')
      .then(function (r) {
        if (r && r.error) { toast('没成功：' + reason(r.error)); return; }
        if (!r || !(r.data || []).length) { toast('没改成，可能没有审批权限'); return; }
        toast(action === 'ok' ? '通过了，已进卡池' : '已驳回');
        load();
      });
  }

  $('#signIn').addEventListener('click', function () {
    if (!initCloud()) { toast('登录组件没加载出来'); return; }
    /* redirectTo 必须是站点根路径：静态站没有 history 回退，子路径会 404 把 code 弄丢。
       业务参数（sharecode）留在 query 里，rv=1 让主站接完回调后送回审查页。 */
    var back = new URL(location.href);
    back.pathname = '/';
    ['code', 'state', 'provider', 'rv'].forEach(function (k) { back.searchParams.delete(k); });
    back.searchParams.set('rv', '1');
    cloud.auth.signInWithOAuth({ provider: 'workbuddy', redirectTo: back.toString() }).then(function (r) {
      if (r && r.error) { toast('登录开不起来：' + reason(r.error)); return; }
      if (!r || !r.data || !r.data.url) { toast('登录地址没拿到，再点一次'); return; }
      location.assign(r.data.url);
    });
  });

  $('#signOut').addEventListener('click', function () {
    if (!cloud) { showLock(); return; }
    cloud.auth.signOut().then(function () { session = null; showLock('已退出。'); });
  });

  $('#copyUid').addEventListener('click', function () {
    var v = ($('#uidOut').textContent || '').trim();
    if (!v || v === '—') return;
    var ok = function () { toast('已复制'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(v).then(ok, function () { toast('长按上面的号码手动复制'); });
      return;
    }
    var ta = document.createElement('textarea');
    ta.value = v; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); ok(); } catch (e) { toast('长按上面的号码手动复制'); }
    document.body.removeChild(ta);
  });

  document.querySelectorAll('#tabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      status = b.dataset.s;
      document.querySelectorAll('#tabs button').forEach(function (x) { x.classList.toggle('on', x === b); });
      load();
    });
  });
  $('#reload').addEventListener('click', load);

  boot();
})();
