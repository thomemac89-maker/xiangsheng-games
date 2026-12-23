/* 园子穴头模拟器 · 云端中间层
   台口占用、换卡台、整卡入库都走云端；云端不可用时自动降级为离线交换码。
   —— 这是唯一需要联网的部分，其他一切（抽哪一面、图鉴、杵）都在本机。
*/
var DANG_CLOUD = (function () {
  'use strict';

  /* ---------- 配置 ----------
     BASE 用同域相对路径：部署到哪个应用，就用哪个应用的云库。
     KEY 必须在部署后填入该应用的 publishableKey（wbpk_ 开头）。
     留空 = 永远离线模式，页面照常能玩。 */
  var CONF = {
    base: '/.cloud/database/rest',
    key: 'wbpk_H1xWfZSRfom6LI77iALbo3_khG199sXmCYZtjIzNN8PNX6vvis822Jq',
    timeout: 8000
  };

  var LS_UID = 'DANG_UID_V1', LS_NICK = 'DANG_NICK_V1';
  var uid = '';
  try { uid = localStorage.getItem(LS_UID) || ''; } catch (e) { }
  if (!uid) {
    uid = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    try { localStorage.setItem(LS_UID, uid); } catch (e) { }
  }
  var nick = '';
  try { nick = localStorage.getItem(LS_NICK) || ''; } catch (e) { }
  if (!nick) { nick = '游侠' + uid.slice(-4).toUpperCase(); }

  /* v52：云存档版本号 + 短码。rev 用来做乐观锁，防旧档/两台设备互相覆盖；code 是可抄写的 8 位转移码 */
  var LS_REV = 'DANG_REV_V1', LS_CODE = 'DANG_CODE_V1';
  var rev = null, code = '';
  try {
    var _rv = JSON.parse(localStorage.getItem(LS_REV) || 'null');
    if (_rv && _rv.u === uid && typeof _rv.r === 'number') rev = _rv.r;
    var _cd = JSON.parse(localStorage.getItem(LS_CODE) || 'null');
    if (_cd && _cd.u === uid && _cd.c) code = String(_cd.c);
  } catch (e) { }
  function saveRev() { try { localStorage.setItem(LS_REV, JSON.stringify({ u: uid, r: rev })); } catch (e) { } }
  function saveCode() { try { localStorage.setItem(LS_CODE, JSON.stringify({ u: uid, c: code })); } catch (e) { } }

  /* 本地 file:// 打开时不可能连通云端（跨源被浏览器拦），直接判离线，避免刷一堆报错 */
  var FILE_LOCAL = (typeof location !== 'undefined' && location.protocol === 'file:');
  var mode = (CONF.key && !FILE_LOCAL) ? 'probing' : 'off';

  /* ---------- 底层请求 ---------- */
  function req(path, opt) {
    opt = opt || {};
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) try { ctrl.abort(); } catch (e) { } }, CONF.timeout);
    var url = CONF.base + path;
    var headers = {
      'Content-Type': 'application/json',
      'x-wb-webapp-access-key': CONF.key
    };
    return fetch(url, {
      method: opt.method || 'GET',
      headers: headers,
      body: opt.body ? JSON.stringify(opt.body) : undefined,
      signal: ctrl ? ctrl.signal : undefined,
      cache: 'no-store',
      keepalive: !!opt.keepalive
    }).then(function (r) {
      clearTimeout(t);
      return r.text().then(function (txt) {
        var data = null;
        try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
        if (!r.ok) {
          var err = new Error((data && (data.message || data.code)) || ('HTTP ' + r.status));
          err.status = r.status; err.data = data;
          throw err;
        }
        return data;
      });
    }, function (e) { clearTimeout(t); throw e; });
  }

  function rpc(fn, body, opt) { return req('/rpc/' + fn, { method: 'POST', body: body, keepalive: !!(opt && opt.keepalive) }); }

  /* ---------- 可用性 ---------- */
  var probed = null, pingTry = 0, upT = 0, upFns = [];
  /* 「刚连上」的通知：启动首次探通、断线后重试探通，都从这里出去 */
  function onUp(fn) { upFns.push(fn); }
  function notifyUp() {
    var now = Date.now();
    if (now - upT < 1500) return;
    upT = now;
    for (var i = 0; i < upFns.length; i++) { try { upFns[i](); } catch (e) { } }
  }
  function ping(force) {
    if (!CONF.key || FILE_LOCAL) { mode = 'off'; return Promise.resolve(false); }
    if (probed && !force) return probed;
    if (force) probed = null;
    mode = 'probing';
    /* 探活不走 rpc：RPC 一旦撞上服务端的 schema 缓存没刷新，会整片 404，
       全站就都显示「云·断」。直接打一张表最轻，也不依赖任何函数。 */
    probed = req('/xs_dp_saves?select=uid&limit=1').then(function () {
      mode = 'cloud'; pingTry = 0; notifyUp(); return true;
    }).catch(function () {
      probed = null;
      /* 站点冷启动会先吃 502，只探一次就判「断」太武断：退避重试三次再下结论 */
      if (pingTry < 3) {
        var wait = [1200, 2500, 4000][pingTry] || 4000;
        pingTry++;
        setTimeout(function () { ping(); }, wait);
      } else {
        mode = 'off';
      }
      return false;
    });
    return probed;
  }
  function isOn() { return mode === 'cloud'; }

  /* ---------- 开包：由服务端决定这一包给不给半边 ----------
     返回 {ok:true, half:{cid,side}|null, code?} */
  function openPack(cid) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_pack_v1', { p_uid: uid, p_nick: nick, p_cid: cid })
      .then(function (d) {
        if (d && d.ok) return { ok: true, half: d.half || null, code: d.code || '' };
        return { ok: false, code: (d && d.code) || 'fail' };
      })
      .catch(function (e) {
        if (e && e.status === 402) mode = 'off';
        return { ok: false, code: 'off' };
      });
  }

  /* ---------- 主动吃某一单 ---------- */
  function take(tradeId) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_take_v1', { p_uid: uid, p_nick: nick, p_trade_id: Number(tradeId) })
      .then(function (d) { return d || { ok: false, code: 'fail' }; })
      .catch(function (e) {
        if (e && e.status === 402) mode = 'off';
        return { ok: false, code: 'off' };
      });
  }

  /* ---------- 半边登记：只同步「谁持有什么面」，供大厅配对校验 ---------- */
  function sync(halfs) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_sync_v1', { p_uid: uid, p_nick: nick, p_halfs: halfs || {} })
      .then(function (d) { return d || { ok: false, code: 'fail' }; })
      .catch(function (e) {
        if (e && e.status === 402) mode = 'off';
        return { ok: false, code: 'off' };
      });
  }

  /* ---------- 云存档（v52）：自动同步 + 版本锁 + 覆盖保护 ----------
     saveCloud(data, {rev?, reason?, keepalive?})：不传 rev 时自动带本机记录的最后版本号。
     服务端在旧档/空档覆盖新档时返回 stale / stale_park，版本落后返回 conflict 并带回云端 rev。 */
  function saveCloud(data, opts) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    opts = opts || {};
    var body = { p_uid: uid, p_nick: nick, p_data: data || {}, p_reason: opts.reason || 'auto' };
    if (typeof opts.rev === 'number') body.p_rev = opts.rev;
    else if (typeof opts.noRev !== 'boolean' && typeof rev === 'number') body.p_rev = rev;
    return rpc('xs_dp_save_v2', body, opts).then(function (d) {
      if (d && d.ok) {
        if (typeof d.rev === 'number') { rev = d.rev; saveRev(); }
        if (d.code && d.code !== code) { code = String(d.code); saveCode(); }
      }
      return d || { ok: false, code: 'fail' };
    }).catch(function (e) {
      if (e && e.status === 402) mode = 'off';
      return { ok: false, code: 'off' };
    });
  }
  function loadCloud() {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return req('/xs_dp_saves?select=uid,nick,data,ts,rev,code&uid=eq.' + encodeURIComponent(uid) + '&limit=1')
      .then(function (d) {
        var row = Array.isArray(d) && d[0];
        if (!row) return { ok: false, code: 'none' };
        if (typeof row.rev === 'number') { rev = row.rev; saveRev(); }
        if (row.code) { code = String(row.code); saveCode(); }
        return { ok: true, row: row };
      })
      .catch(function (e) {
        if (e && e.status === 402) mode = 'off';
        return { ok: false, code: 'off' };
      });
  }
  /* 换设备/换链接：传云存档码，兼容旧的长 uid 和新的 8 位短码 */
  function loadCloudBy(c) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    c = String(c || '').trim();
    if (!/^[A-Za-z0-9_-]{6,40}$/.test(c)) return Promise.resolve({ ok: false, code: 'bad' });
    var up = c.toUpperCase();
    var or = '(uid.eq.' + c + ',uid.eq.' + up + ',code.eq.' + up + ')';
    return req('/xs_dp_saves?select=uid,nick,data,ts,rev,code&or=' + encodeURIComponent(or) + '&limit=1')
      .then(function (d) {
        var row = Array.isArray(d) && d[0];
        if (!row) return { ok: false, code: 'none' };
        return { ok: true, row: row };
      })
      .catch(function (e) {
        if (e && e.status === 402) mode = 'off';
        return { ok: false, code: 'off' };
      });
  }
  /* 取本机的短转移码（没有就让服务端生成一个并记住） */
  function codeGet() {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_code_v1', { p_uid: uid }).then(function (d) {
      if (d && d.ok && d.code) { code = String(d.code); saveCode(); }
      return d || { ok: false, code: 'fail' };
    }).catch(function (e) {
      if (e && e.status === 402) mode = 'off';
      return { ok: false, code: 'off' };
    });
  }
  function histList() {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off', list: [] });
    return rpc('xs_dp_hist_list_v1', { p_uid: uid }).then(function (d) { return d || { ok: false, list: [] }; })
      .catch(function () { return { ok: false, code: 'off', list: [] }; });
  }
  function histRestore(id) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_restore_v1', { p_uid: uid, p_id: Number(id) }).then(function (d) {
      if (d && d.ok) { if (typeof d.rev === 'number') { rev = d.rev; saveRev(); } if (d.code) { code = String(d.code); saveCode(); } }
      return d || { ok: false, code: 'fail' };
    }).catch(function () { return { ok: false, code: 'off' }; });
  }

  /* v43：云存档码取回后，这台设备直接认旧档的号（uid + 昵称）：
     之后换卡、上搭档榜、园子榜都记在同一个号上，不会再在榜上多出第二个同名的人 */
  function adoptUid(newUid, newNick, newRev) {
    newUid = String(newUid || '').trim();
    if (!/^[A-Za-z0-9_-]{6,40}$/.test(newUid)) return false;
    var changed = newUid !== uid;
    uid = newUid;
    try { localStorage.setItem(LS_UID, uid); } catch (e) { }
    if (typeof newRev === 'number') { rev = newRev; saveRev(); }
    else if (changed) { rev = null; saveRev(); code = ''; saveCode(); }
    newNick = String(newNick || '').trim().slice(0, 12);
    if (newNick) {
      nick = newNick;
      try { localStorage.setItem(LS_NICK, nick); } catch (e) { }
    }
    return true;
  }

  /* ---------- 限量传奇（v38）：马三立·张庆森，全服限量 20 张 ----------
     抽中才插一行；返回 {ok, taken, n, left, full?, mine?}。表最多 20 行，不存存档。 */
  function legend() {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_legend_v2', { p_uid: uid, p_nick: nick })
      .then(function (d) { return d || { ok: false, code: 'fail' }; })
      .catch(function (e) {
        if (e && e.status === 402) mode = 'off';
        return { ok: false, code: 'off' };
      });
  }
  function legendGet() {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_legend_get_v2', {})
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false }; });
  }

  /* ---------- 榜单：只数搭档整卡 ---------- */
  function rank() {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_rank_v1', { p_uid: uid, p_limit: 50 })
      .then(function (d) { return d || { ok: false }; })
      .catch(function (e) {
        if (e && e.status === 402) mode = 'off';
        return { ok: false, code: 'off' };
      });
  }

  /* ---------- 台口：占一口，得到一面 ---------- */
  // 返回 {ok:true, side:'a'|'b'} | {ok:false, code:'taken'|'off'|'nocus'}
  function draw(cid, side) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_draw_v1', { p_uid: uid, p_nick: nick, p_cid: cid, p_side: side })
      .then(function (d) {
        if (d && d.ok) return { ok: true, side: d.side };
        return { ok: false, code: (d && d.code) || 'fail' };
      })
      .catch(function (e) {
        if (e && e.status === 402) mode = 'off';
        return { ok: false, code: 'off' };
      });
  }

  /* ---------- 换卡台 ---------- */
  // 挂单：把手里某一面摆上台，自动匹配持另一面的人
  function offer(cid, side) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_offer_v1', { p_uid: uid, p_nick: nick, p_cid: cid, p_side: side })
      .then(function (d) { return d || { ok: false, code: 'fail' }; })
      .catch(function (e) {
        if (e && e.status === 402) mode = 'off';
        return { ok: false, code: 'off' };
      });
  }

  function cancel(cid, side) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_cancel_v1', { p_uid: uid, p_cid: cid, p_side: side })
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }

  // 我的挂单 + 已合璧
  function mine() {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_mine_v1', { p_uid: uid })
      .then(function (d) { return d || { ok: false }; })
      .catch(function (e) {
        if (e && e.status === 402) mode = 'off';
        return { ok: false, code: 'off' };
      });
  }

  // 全服台口已开清单（分页）+ 换卡台可配对的单
  function board(g, offset, limit) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_board_v1', {
      p_uid: uid, p_g: g || '', p_offset: offset || 0, p_limit: limit || 60
    }).then(function (d) { return d || { ok: false }; })
      .catch(function (e) {
        if (e && e.status === 402) mode = 'off';
        return { ok: false, code: 'off' };
      });
  }

  /* ---------- 观众申请搭档 / 审查站 ---------- */
  function apply(p) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_apply_v1', {
      p_uid: uid, p_nick: nick,
      p_a: p.a, p_b: p.b, p_desc: p.d || '',
      p_img_a: p.img_a || '', p_img_b: p.img_b || ''
    }).then(function (d) { return d || { ok: false, code: 'fail' }; })
      .catch(function (e) {
        if (e && e.status === 402) mode = 'off';
        return { ok: false, code: 'off' };
      });
  }
  function applyMine() {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_apply_mine_v1', { p_uid: uid })
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false }; });
  }
  function pairs() {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_pairs_v1', {})
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false }; });
  }
  /* 审查站用：带 key，服务端比对固定口令 */
  function reviewList(key, status) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_apply_list_v1', { p_key: key, p_status: status || 'wait' })
      .then(function (d) { return d || { ok: false }; })
      .catch(function (e) { return { ok: false, code: (e && e.status === 403) ? 'key' : 'off' }; });
  }
  function review(key, id, action, note) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_apply_review_v1', {
      p_key: key, p_id: Number(id), p_action: action, p_note: note || ''
    }).then(function (d) { return d || { ok: false }; })
      .catch(function (e) { return { ok: false, code: (e && e.status === 403) ? 'key' : 'off' }; });
  }

  /* ---------- 黑名单：拉黑谁，两边互相看不到对方的挂单 ---------- */
  function block(buid, on) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_block_v1', { p_uid: uid, p_buid: buid, p_on: !!on })
      .then(function (d) { return d || { ok: false, code: 'fail' }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  function blocks() {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_blocks_v1', { p_uid: uid })
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false }; });
  }

  /* ---------- 拾笑园街坊：只交换门面上的公开数字 ---------- */
  function parkPut(snap) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    var s = snap || {};
    return rpc('xs_dp_park_put_v1', {
      p_uid: uid, p_nick: nick,
      p_sign: Math.round(+s.sign || 0), p_lv: Math.round(+s.lv || 0),
      p_seats: Math.round(+s.seats || 40), p_occ: Math.round(+s.occ || 0),
      p_net: Math.round(+s.net || 0), p_nights: Math.round(+s.nights || 0),
      p_total: Math.round(+s.total || 0),
      p_name: String(s.name || '').slice(0, 16),
      p_pair: String(s.pair || '').slice(0, 24),
      p_lands: Math.round(+s.lands || 1)
    }).then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  function parkStreet(lv, sign) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_street_v1', {
      p_uid: uid, p_lv: Math.round(+lv || 0), p_sign: Math.round(+sign || 0), p_n: 12
    }).then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  function parkBoard(limit) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_board_v1', { p_limit: limit || 30, p_uid: uid })
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  /* 榜单页用这个：kind = money 按累计净利 / land 按地块数 */
  function parkBoard2(kind, limit) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_board_v2', {
      p_kind: kind === 'land' ? 'land' : 'money',
      p_limit: limit || 50, p_uid: uid
    }).then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  /* 谁家的人：全服唯一，别人只能撬 */
  function parkHolds() {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_holds_v1', {})
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  function parkHire(actor, price) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_hire_v1', {
      p_uid: uid, p_nick: nick, p_actor: String(actor || ''), p_price: Math.round(+price || 0)
    }).then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  function parkPoach(actor) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_poach_v1', { p_uid: uid, p_nick: nick, p_actor: String(actor || '') })
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  /* 自己被撬的信：让台费已经在服务端记进累计，这里只取回执 */
  function parkNews() {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_news_v1', { p_uid: uid })
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }

  /* ---------- 昵称 ---------- */
  function rename(n) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_rename_v1', { p_uid: uid, p_nick: n })
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'net' }; });
  }
  function setNick(n) {
    n = String(n || '').trim().slice(0, 12);
    if (!n) return null;
    nick = n;
    try { localStorage.setItem(LS_NICK, n); } catch (e) { }
    /* 光写本机没用：榜单读 xs_dp_done.nick、换卡台读 xs_dp_trades.nick，
       都是云端存的旧名，必须一起改，否则「改了昵称不生效」 */
    return rename(n);
  }

  /* ---------- 地市：同行之间收地、议价 ---------- */
  function parkLandPage() {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_land_page_v1', { p_uid: uid })
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  function parkLandPut(landId, title, price, floor, spot) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_land_put_v1', {
      p_uid: uid, p_nick: nick, p_land_id: String(landId || ''), p_title: String(title || ''),
      p_price: Math.round(+price || 0), p_floor: Math.round(+floor || 0), p_spot: spot
    }).then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  function parkLandPull(key) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_land_pull_v1', { p_uid: uid, p_key: String(key || '') })
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  function parkLandOffer(key, price) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_land_offer_v1', {
      p_uid: uid, p_nick: nick, p_key: String(key || ''), p_price: Math.round(+price || 0)
    }).then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  function parkLandTake(id) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_land_take_v1', { p_uid: uid, p_id: Math.round(+id || 0) })
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  function parkLandDeny(id) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_land_deny_v1', { p_uid: uid, p_id: Math.round(+id || 0) })
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  function parkLandDrop(key) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_land_drop_v1', { p_uid: uid, p_key: String(key || '') })
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  function parkLandBuy(key) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_land_buy_v1', { p_uid: uid, p_nick: nick, p_key: String(key || '') })
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  function parkLandClaim(id) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_land_claim_v1', { p_uid: uid, p_id: Math.round(+id || 0) })
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }

  /* 淤了的人：放到街上（全服小表），别家便宜可收；收走即删行 */
  function parkLetgo(actor, price) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_letgo_put_v1', {
      p_uid: uid, p_nick: nick, p_actor: String(actor || ''), p_price: Math.round(+price || 0)
    }).then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  function parkLetgoList() {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_letgo_list_v1', { p_uid: uid })
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  function parkLetgoTake(actor) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_letgo_take_v1', {
      p_uid: uid, p_nick: nick, p_actor: String(actor || '')
    }).then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }

  /* 街坊互动：捧场 / 砸场子。回执由对方到园子时领走 */
  function parkFavor(target, kind) {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_favor_put_v1', {
      p_uid: uid, p_nick: nick, p_target: String(target || ''),
      p_kind: kind === 'smash' ? 'smash' : 'cheer'
    }).then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }
  function parkFavorPull() {
    if (!isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return rpc('xs_dp_park_favor_pull_v1', { p_uid: uid })
      .then(function (d) { return d || { ok: false }; })
      .catch(function () { return { ok: false, code: 'off' }; });
  }

  return {
    conf: CONF,
    get uid() { return uid; },
    get nick() { return nick; },
    get rev() { return rev; },
    get code() { return code; },
    setNick: setNick,
    get mode() { return mode; },
    setKey: function (k) { CONF.key = k || ''; mode = k ? 'probing' : 'off'; probed = null; },
    ping: ping, isOn: isOn, onUp: onUp,
    rename: rename,
    draw: draw, offer: offer, cancel: cancel, mine: mine, board: board,
    take: take, rank: rank,
    sync: sync, saveCloud: saveCloud, loadCloud: loadCloud, loadCloudBy: loadCloudBy, adoptUid: adoptUid,
    codeGet: codeGet, histList: histList, histRestore: histRestore,
    legend: legend, legendGet: legendGet,
    apply: apply, applyMine: applyMine, pairs: pairs,
    parkPut: parkPut, parkStreet: parkStreet, parkBoard: parkBoard, parkBoard2: parkBoard2,
    parkHolds: parkHolds, parkHire: parkHire, parkPoach: parkPoach, parkNews: parkNews,
    parkLandPage: parkLandPage, parkLandPut: parkLandPut, parkLandPull: parkLandPull,
    parkLandOffer: parkLandOffer, parkLandTake: parkLandTake, parkLandDeny: parkLandDeny,
    parkLandDrop: parkLandDrop,
    parkLandBuy: parkLandBuy, parkLandClaim: parkLandClaim,
    parkLetgo: parkLetgo, parkLetgoList: parkLetgoList, parkLetgoTake: parkLetgoTake,
    parkFavor: parkFavor, parkFavorPull: parkFavorPull,
    block: block, blocks: blocks,
    reviewList: reviewList, review: review
  };
})();
