/* 搭档江湖 · 玩法（v6 卡包版）
   一包一杵、一包 25 张：包里绝大多数是普通整卡，极低概率开出「一对搭档的某一边」。
   同一张搭档卡的两边不能落在一个人手里——想要整卡，只能拿半边去换另一边。
   交换走换卡大厅（云端配对）或交换码（离线手抄）。
   所有卡一律普通卡，不分等级；榜单只数拥有的搭档整卡。
*/
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var main = $('#main');
  var LS = 'DANG_HJ_V3';
  var SEED = 'dang-hebi-2026';

  var GROUP = { pair: '搭档', actor: '人物', work: '作品' };
  var PACK_SIZE = 25;      /* 一杵 25 张 */
  var HALF_RATE = 0.05;    /* 每包开出半卡的基础概率（服务端同值） */
  var CU_START = 30;

  /* ---------- 索引 ---------- */
  var BYID = {}, GROUPS = { pair: [], actor: [], work: [] };
  CARDS.forEach(function (c) { BYID[c.i] = c; GROUPS[c.g].push(c); });
  var NORMAL = GROUPS.actor.concat(GROUPS.work);   /* 包里能抽的普通整卡 */
  var PAIRS = GROUPS.pair;

  /* ---------- 存档 ---------- */
  var S = load();
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(LS) || 'null');
      if (d && (d.v === 3 || d.v === 2)) {
        d.v = 3;
        d.fulls = d.fulls || {}; d.halfs = d.halfs || {};
        d.offers = d.offers || {}; d.rr = d.rr || {}; d.pk = d.pk || {};
        d.cu = typeof d.cu === 'number' ? d.cu : CU_START;
        d.day = d.day || '';
        return d;
      }
    } catch (e) { }
    return { v: 3, cu: CU_START, fulls: {}, halfs: {}, offers: {}, rr: {}, pk: {}, day: '' };
  }
  function save() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) { } }

  /* ---------- 拥有判定 ---------- */
  function hasFull(cid) { return !!S.fulls[cid]; }
  function halfSideOf(cid) {
    if (S.halfs[cid + '_a']) return 'a';
    if (S.halfs[cid + '_b']) return 'b';
    return null;
  }
  function pairState(cid) {
    if (hasFull(cid)) return 'full';
    if (halfSideOf(cid)) return 'half';
    return 'none';
  }

  /* ---------- 提示 / 弹层 ---------- */
  var toastT = null;
  function toast(m) {
    var el = $('#toast');
    el.textContent = m; el.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { el.classList.remove('on'); }, 2300);
  }
  function sheet(html) {
    var m = $('#mask');
    m.innerHTML = '<div class="dlg"><button class="x" onclick="__close()">×</button>' + html + '</div>';
    m.classList.add('on');
  }
  function closeSheet() { var m = $('#mask'); m.classList.remove('on'); m.innerHTML = ''; }
  window.__close = closeSheet;
  $('#mask').addEventListener('click', function (e) { if (e.target.id === 'mask') closeSheet(); });

  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t);
    return new Promise(function (res, rej) {
      try {
        var ta = document.createElement('textarea');
        ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); document.body.removeChild(ta); res();
      } catch (e) { rej(e); }
    });
  }

  /* ---------- 卡面（旧站 .card-face 结构；本版一律普通卡，无评级徽章） ---------- */
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m];
    });
  }
  var WM = '仅供娱乐 · 非官方 · 图文整理自公开资料与观众上传 · 非商用 · 侵权请联系删除';

  function imgTag(k) {
    if (!k || !PHOTOS[k]) return '';
    return '<img src="' + PHOTOS[k] + '" alt="" loading="lazy"'
      + ' onerror="this.style.display=\'none\';if(this.nextElementSibling)this.nextElementSibling.style.display=\'flex\'">';
  }
  function artNone(name) {
    return '<div class="art-none"><div class="seal">' + esc(String(name || '？').slice(0, 1)) + '</div>'
      + '<div class="vname">' + esc(name || '') + '</div>'
      + '<div class="none-tip">暂无影像资料 · 名帖代之</div></div>';
  }
  function pairPhoto(c, side) {
    var p = (side === 'a') ? c.a : c.b;
    var own = imgTag(p.p) || imgTag(p.n);
    if (own) return own;
    if (c.u && PHOTOS[c.u]) {
      return '<img class="duo-cut ' + (side === 'a' ? 'l' : 'r') + '" src="' + PHOTOS[c.u] + '" alt="">';
    }
    return '';
  }
  function artBody(c, side) {
    var p = (side === 'a') ? c.a : c.b;
    var img = (c.g === 'pair') ? pairPhoto(c, side) : (imgTag(p.p) || imgTag(p.n));
    return img
      ? img + artNone(p.n).replace('class="art-none"', 'class="art-none" style="display:none"')
      : artNone(p.n);
  }
  function artHtml(c, side) {
    return '<div class="card-art" style="--opos:18%">' + artBody(c, side) + '</div>';
  }
  function duoArtHtml(c) {
    return '<div class="card-art duo-art">'
      + '<div class="duo-pane">' + artBody(c, 'a') + '</div>'
      + '<div class="duo-pane">' + artBody(c, 'b') + '</div>'
      + '<div class="seam"></div>'
      + '</div>';
  }
  function duoInfoHtml(c) {
    var tags = [];
    [c.a.m, c.a.g, c.b.g].forEach(function (x) { if (x && tags.indexOf(x) < 0) tags.push(x); });
    return '<div class="card-info duo-info">'
      + '<div class="cname">' + esc(c.a.n) + '<i>·</i>' + esc(c.b.n) + '</div>'
      + '<div class="cmeta">' + tags.slice(0, 2).map(function (x) {
        return '<span class="chip">' + esc(x) + '</span>';
      }).join('') + '</div>'
      + (c.d ? '<div class="cdesc">' + esc(c.d) + '</div>' : '')
      + '<div class="watermark">' + WM + '</div>'
      + '</div>';
  }
  function infoHtml(c, side) {
    var p = (side === 'a') ? c.a : c.b;
    var tags = [p.m, p.g].filter(Boolean);
    var desc = p.d || (c.g === 'pair' ? (c.d || '') : '');
    return '<div class="card-info">'
      + '<div class="cname">' + esc(p.n) + '</div>'
      + (tags.length ? '<div class="cmeta">' + tags.map(function (x) {
        return '<span class="chip">' + esc(x) + '</span>';
      }).join('') + '</div>' : '')
      + (desc ? '<div class="cdesc">' + esc(desc) + '</div>' : '')
      + '<div class="watermark">' + WM + '</div>'
      + '</div>';
  }
  function faceInner(c, side) { return artHtml(c, side) + infoHtml(c, side); }

  function halfWrap(c, side) {
    if (c.s === 'tb') {
      return '<div class="dcard half tb only-' + side + ' set-P">'
        + '<div class="card-face">' + faceInner(c, side) + '</div>'
        + '<div class="hole ' + (side === 'b' ? 'bot' : 'top') + '"><span>另半在别人手上</span></div>'
        + '</div>';
    }
    return '<div class="dcard half lr only-' + side + ' set-P">'
      + '<div class="card-face">' + faceInner(c, side) + '</div>'
      + '<div class="halfTag">半</div>'
      + '</div>';
  }
  function fullWrap(c) {
    if (c.s === 'lr') {
      return '<div class="dcard lr full duo set-P">'
        + '<div class="card-face solo">' + duoArtHtml(c) + duoInfoHtml(c) + '</div>'
        + '</div>';
    }
    return '<div class="dcard tb full set-P">'
      + '<div class="card-face">' + artHtml(c, 'b') + infoHtml(c, 'a') + '</div>'
      + '</div>';
  }

  /* 大卡：正反两面，点一下翻面（旧站 card3d 结构） */
  function bigCard(c, side) {
    var front, back;
    if (c.g === 'pair' && !side) {
      front = duoArtHtml(c) + duoInfoHtml(c);
    } else if (c.g === 'pair' && side) {
      front = faceInner(c, side);
    } else {
      front = artHtml(c, 'b') + infoHtml(c, 'a');
    }
    back = '<img class="cback-img" src="' + CBACK + '" alt="">'
      + '<div class="bkTag">搭档江湖 · 点卡翻转</div>';
    return '<div class="card3d" data-flip="1">'
      + '<div class="card-face">' + front + '</div>'
      + '<div class="card-back">' + back + '</div>'
      + '</div>';
  }
  /* 卡背底图：旧站一张图，这里用纯 CSS 底纹代替，省流量 */
  var CBACK = 'data:image/svg+xml;utf8,'
    + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 236 336">'
      + '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
      + '<stop offset="0" stop-color="#2e4055"/><stop offset="1" stop-color="#0f1722"/></linearGradient></defs>'
      + '<rect width="236" height="336" fill="url(#g)"/>'
      + '<rect x="12" y="12" width="212" height="312" fill="none" stroke="#d9b97a" stroke-opacity=".45"/>'
      + '<rect x="19" y="19" width="198" height="298" fill="none" stroke="#d9b97a" stroke-opacity=".22"/>'
      + '<text x="118" y="176" text-anchor="middle" font-family="KaiTi,serif" font-size="34" fill="#d9b97a" fill-opacity=".85" letter-spacing="8">搭档江湖</text>'
      + '</svg>');

  function cardLabel(c) {
    if (c.g === 'pair') return c.a.n + ' · ' + c.b.n;
    return c.a.n;
  }
  function sideLabel(c, side) {
    if (c.s === 'tb') return side === 'b' ? '上半' : '下半';
    return side === 'a' ? '左半' : '右半';
  }

  /* ---------- 交换码：DP-<卡号>-<面>-<签名> ---------- */
  function sig(cid, side) {
    var s = SEED + '|' + cid + '|' + side, h = 5381, i;
    for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) & 0x7fffffff;
    return ('000' + h.toString(36)).slice(-5).toUpperCase();
  }
  function makeCode(cid, side) {
    return 'DP-' + cid.toUpperCase() + '-' + side.toUpperCase() + '-' + sig(cid, side);
  }
  function parseCode(t) {
    var m = String(t || '').toUpperCase().match(/DP-([PAW]\d{3})-([AB])-([0-9A-Z]{5})/);
    if (!m) return null;
    var cid = m[1].toLowerCase(), side = m[2].toLowerCase();
    if (!BYID[cid]) return null;
    if (sig(cid, side) !== m[3]) return null;
    return { cid: cid, side: side };
  }

  /* ---------- 视图 ---------- */
  var view = { tab: 'pack', pg: 0, bk: 'pair', q: '' };

  function render() {
    $('#cuNum').textContent = S.cu;
    var tabs = document.querySelectorAll('#tabs button');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].dataset.t === view.tab);
    if (view.tab === 'pack') renderPacks();
    else if (view.tab === 'half') renderHalf();
    else if (view.tab === 'swap') renderSwap();
    else if (view.tab === 'rank') renderRank();
    else renderMore();
  }

  /* ---------- 卡包页 ---------- */
  /* 包面底图：优先合影，其次甲的影像，再次乙 */
  function packCover(c) {
    if (c.u && PHOTOS[c.u]) return PHOTOS[c.u];
    if (c.a.p && PHOTOS[c.a.p]) return PHOTOS[c.a.p];
    if (c.b.p && PHOTOS[c.b.p]) return PHOTOS[c.b.p];
    if (PHOTOS[c.a.n]) return PHOTOS[c.a.n];
    if (PHOTOS[c.b.n]) return PHOTOS[c.b.n];
    return '';
  }
  function packArt(c) {
    var k = (c.u && PHOTOS[c.u]) ? c.u : ((c.a.p && PHOTOS[c.a.p]) ? c.a.p : (PHOTOS[c.a.n] ? c.a.n : null));
    if (!k) return '';
    return '<div class="p-art"><img src="' + PHOTOS[k] + '" alt=""></div>';
  }
  function renderPacks() {
    var h = '';
    var full = 0, held = 0;
    PAIRS.forEach(function (c) {
      var st = pairState(c.i);
      if (st === 'full') full++;
      if (st === 'half') held++;
    });
    h += '<p class="hint">一杵开一包，一包 <b>25 张</b>。包里大都是普通整卡，'
      + '只有极低概率开出<b>这一对搭档的某一边</b>——而且只会给你一边，另一边永远得从别人手里换。</p>';
    h += '<div class="sec"><h2>卡包</h2><span>搭档整卡 ' + full + '/' + PAIRS.length
      + '　半边 ' + held + '</span></div>';
    h += '<div class="packRail">';
    PAIRS.forEach(function (c) {
      var st = pairState(c.i), tag = '';
      if (st === 'full') tag = '<span class="pdone">已合璧</span>';
      else if (st === 'half') tag = '<span class="phold">半边 · ' + sideLabel(c, halfSideOf(c.i)) + '</span>';
      var cnt = S.pk[c.i] || 0;
      h += '<div class="packCard" data-pk="' + c.i + '">' + tag
        + '<div class="pv p-pack-mini" style="background:linear-gradient(155deg,#2e4055,#0f1722)">'
        + (packCover(c) ? '<img src="' + packCover(c) + '" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.62">' : '')
        + '<div class="pv-seal">' + esc(c.a.n.slice(0, 1)) + '</div>'
        + '<div class="pv-foil"></div></div>'
        + '<div class="packInfo">'
        + '<div class="packName">' + esc(c.a.n) + ' · ' + esc(c.b.n) + '</div>'
        + '<div class="packSub">合集 · 含全部普通卡 + 这两人的半边</div>'
        + '<div class="qchips"><span class="qchip qT">普通卡 ×' + NORMAL.length + '</span>'
        + '<span class="qchip qX">半边 · 极低</span></div>'
        + '<div class="packMeta">已开 ' + cnt + ' 包</div>'
        + '</div>'
        + '<div class="pbtnWrap"><button class="pbtn open" data-open="' + c.i + '">开包 1杵</button></div>'
        + '</div>';
    });
    h += '</div>';
    main.innerHTML = h;
    main.querySelectorAll('[data-open]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); openFlow(b.dataset.open); });
    });
    main.querySelectorAll('[data-pk]').forEach(function (el) {
      el.addEventListener('click', function () { peekPair(el.dataset.pk); });
    });
  }

  /* 卡包详情：这一对的一半你有没有、另一边去哪换 */
  function peekPair(cid) {
    var c = BYID[cid], st = pairState(cid);
    var html = '<h3>' + esc(c.a.n) + ' · ' + esc(c.b.n) + '</h3>'
      + '<div class="sub">' + esc(c.d || '搭档合集卡') + '</div>'
      + '<div class="stage">' + (st === 'full' ? fullWrap(c) : halfWrap(c, halfSideOf(cid) || 'a')) + '</div>';
    if (st === 'full') html += '<p>已经合璧，整卡在手。</p>';
    else if (st === 'half') {
      var sd = halfSideOf(cid);
      html += '<p>你手上是<b>' + sideLabel(c, sd) + '</b>，另一边还没到手。'
        + '拿这半边去换卡台挂单，或者把交换码发给朋友。</p>';
    } else {
      html += '<p>还没开出来。开这一对卡包，有极低概率掉出其中<b>任意一边</b>。</p>';
    }
    html += '<button class="btn" data-buy="' + cid + '">开包 · 1 杵</button>'
      + '<button class="btn ghost" onclick="__close()">关上</button>';
    sheet(html);
    var b = document.querySelector('#mask [data-buy]');
    if (b) b.addEventListener('click', function () { closeSheet(); openFlow(cid); });
  }

  /* ---------- 开包 ---------- */
  function drawNormal(n) { return Math.random() < HALF_RATE; }

  function pickNormals(n) {
    /* 未拥有的优先；全都有了就随机重复 */
    var pool = [], got = [], i, c;
    for (i = 0; i < NORMAL.length; i++) {
      c = NORMAL[i];
      (hasFull(c.i) ? got : pool).push(c);
    }
    var out = [], used = {};
    while (out.length < n) {
      var from = pool.length ? pool : got;
      if (!from.length) break;
      var k = Math.floor(Math.random() * from.length);
      var pick = from[k];
      if (used[pick.i]) {
        /* 卡池不够大时允许重复，只是不出「新」标 */
      }
      used[pick.i] = 1;
      out.push(pick);
      if (from === pool) { from.splice(k, 1); }
    }
    return out;
  }

  function openFlow(cid) {
    if (S.cu < 1) { toast('杵用完了，明天签到再来'); return; }
    var c = BYID[cid];
    if (!c) return;
    var mask = $('#openMask');
    mask.innerHTML = '<button class="opClose" id="opClose">×</button>'
      + '<div class="halo"></div><div class="orbit"><i></i></div><div class="orbit second"><i></i></div>'
      + '<div class="packShadow"></div>'
      + '<div class="p-wrap"><div class="p-pack" id="pack3d">'
      + '<div class="p-inside"></div><div class="p-film"></div><div class="p-orange"></div>'
      + '<div class="p-pattern"></div><div class="p-crease"></div><div class="p-streak"></div>'
      + '<div class="p-rim"></div><div class="p-tear"></div>'
      + '<div class="p-crimp top"></div><div class="p-crimp bottom"></div>'
      + '<div class="p-seal wide"><span>' + esc(c.a.n) + '<br>' + esc(c.b.n) + '</span></div>'
      + '</div></div>'
      + '<div class="opHint" id="opHint">按住卡包 · 向上撕开</div>';
    mask.classList.add('on');

    var opened = false;
    function doOpen() {
      if (opened) return;
      opened = true;
      var pack = $('#pack3d');
      pack.classList.add('p-grab');
      var t0 = 0;
      (function step(ts) {
        if (!t0) t0 = ts;
        var k = Math.min(1, (ts - t0) / 320);
        pack.style.setProperty('--tear', k.toFixed(3));
        if (k < 1) requestAnimationFrame(step);
        else {
          pack.style.animation = 'packout .34s ease-in forwards';
          setTimeout(function () { showResult(cid, mask); }, 300);
        }
      })(performance.now());
    }
    $('#opHint').addEventListener('click', doOpen);
    $('#pack3d').addEventListener('click', doOpen);
    $('#opClose').addEventListener('click', function () {
      if (!opened) { $('#openMask').classList.remove('on'); }
    });
  }

  function showResult(cid, mask) {
    var canHalf = pairState(cid) === 'none';
    if (canHalf && DANG_CLOUD.isOn()) {
      /* 云端定夺：一面全服只归一人，且这一对的两边不会落在同一个人手里 */
      DANG_CLOUD.openPack(cid).then(function (r) {
        var half = (r && r.ok && r.half && r.half.cid && BYID[r.half.cid]) ? r.half : null;
        settle(cid, half, mask);
      });
    } else {
      var half = (canHalf && Math.random() < HALF_RATE)
        ? { cid: cid, side: Math.random() < 0.5 ? 'a' : 'b' } : null;
      settle(cid, half, mask);
    }
  }

  function settle(cid, half, mask) {
    var list = pickNormals(PACK_SIZE - (half ? 1 : 0));
    if (half) list.unshift({ i: half.cid, half: half.side });

    S.cu -= 1;
    S.pk[cid] = (S.pk[cid] || 0) + 1;
    list.forEach(function (x) {
      if (x.half) { S.halfs[x.i + '_' + x.half] = 1; return; }
      S.fulls[x.i] = 1;
    });
    save(); render();

    var lead = half && BYID[half.cid] ? { c: BYID[half.cid], side: half.side } : null;
    if (!lead) {
      for (var i = 0; i < list.length; i++) {
        if (!list[i].half) { lead = { c: BYID[list[i].i] }; break; }
      }
    }
    var h = '<button class="opClose" id="opClose2">×</button>'
      + '<div class="opResultTitle">' + (half ? '出 半 边 了' : '开 包 · 25 张') + '</div>'
      + '<div class="card-stage"><div class="rays"></div><div class="bigCardWrap" id="bigW">'
      + (lead ? bigCard(lead.c, lead.side) : '') + '</div></div>';
    if (half) {
      h += '<div class="opHalfTip">这张是<b>' + esc(cardLabel(BYID[half.cid])) + '</b>的'
        + sideLabel(BYID[half.cid], half.side) + '，另一边不会给你<br>去换卡台挂单，找持另一边的人换</div>';
    }
    h += '<div class="opActions">'
      + '<button class="btnGray" id="opAll">看全部 25 张</button>'
      + '<button class="btnGold" id="opAgain">再开一包</button></div>'
      + '<div class="gridWrap" id="gridWrap"></div>';
    mask.innerHTML = h;
    /* 翻到正面 */
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        var cd = mask.querySelector('.card3d');
        if (cd) cd.classList.add('flip');
      });
    });
    bindFlip(mask);

    $('#opAll').addEventListener('click', function () {
      var gw = $('#gridWrap');
      if (!gw.innerHTML) {
        var g = '<div class="tenGrid" style="margin-top:8px">';
        list.forEach(function (x) {
          var cc = BYID[x.i];
          if (!cc) return;
          /* 搭档优先用合影，人物/段子用本人影像，都没有就上名帖首字 */
          var key = (cc.g === 'pair' && cc.u && PHOTOS[cc.u]) ? cc.u : (cc.a.p || cc.a.n);
          g += '<div class="mini' + (x.half ? ' half' : '') + '">'
            + (PHOTOS[key] ? '<img src="' + PHOTOS[key] + '" alt="">'
              : '<div class="mt-ch">' + esc(String(cc.a.n || '？').slice(0, 1)) + '</div>')
            + '<div class="mt-nm">' + esc(x.half ? cardLabel(cc) : cc.a.n) + '</div>'
            + '</div>';
        });
        g += '</div>';
        gw.innerHTML = g;
      }
      var on = gw.classList.toggle('on');
      $('#opAll').textContent = on ? '收起' : '看全部 25 张';
      mask.querySelector('.card-stage').style.display = on ? 'none' : '';
    });
    $('#opAgain').addEventListener('click', function () {
      mask.classList.remove('on'); mask.innerHTML = ''; render();
      setTimeout(function () { openFlow(cid); }, 60);
    });
    $('#opClose2').addEventListener('click', function () { mask.classList.remove('on'); mask.innerHTML = ''; render(); });
  }

  function bindFlip(root) {
    root.querySelectorAll('[data-flip]').forEach(function (el) {
      el.addEventListener('click', function () { el.classList.toggle('flip'); });
    });
  }

  /* ---------- 半卡页 ---------- */
  function renderHalf() {
    var keys = Object.keys(S.halfs);
    var h = '<p class="hint">手上的半边。挂到换卡台等人来换，或者生成<b>交换码</b>直接发给朋友；'
      + '也可以花 1 杵<b>重撕</b>，重新随机这一对的一边（每对最多 3 次，不保证换到另一边）。</p>';
    if (!keys.length) {
      h += '<div class="empty">还没有半边<br>去开包碰碰运气</div>';
      main.innerHTML = h; return;
    }
    h += '<div class="sec"><h2>我的半边</h2><span>' + keys.length + ' 张</span></div><div class="hgrid">';
    keys.forEach(function (k) {
      var cid = k.split('_')[0], side = k.split('_')[1];
      var c = BYID[cid]; if (!c) return;
      h += '<div class="hcell">' + halfWrap(c, side)
        + '<div class="hlead">' + esc(cardLabel(c)) + ' · ' + sideLabel(c, side) + '</div>'
        + '<button class="btn" data-offer="' + cid + '|' + side + '">挂到换卡台</button>'
        + '<div class="row"><button class="btn ghost" data-code="' + cid + '|' + side + '">交换码</button>'
        + '<button class="btn ghost" data-rr="' + cid + '">重撕 1杵</button></div>'
        + '</div>';
    });
    h += '</div>';
    main.innerHTML = h;
    main.querySelectorAll('[data-offer]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.offer.split('|'); onOffer(p[0], p[1]);
      });
    });
    main.querySelectorAll('[data-code]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.code.split('|');
        showCode(p[0], p[1]);
      });
    });
    main.querySelectorAll('[data-rr]').forEach(function (b) {
      b.addEventListener('click', function () { rerollHalf(b.dataset.rr); });
    });
  }

  function showCode(cid, side) {
    var c = BYID[cid], code = makeCode(cid, side);
    sheet('<h3>交换码</h3><div class="sub">' + esc(cardLabel(c)) + ' · ' + sideLabel(c, side) + '</div>'
      + '<div class="code" id="codeTxt">' + code + '</div>'
      + '<p>把这一串发给持<b>另一边</b>的人。他输入你的码，你输入他的码，两人各自合璧。</p>'
      + '<button class="btn" id="cpBtn">复制</button>'
      + '<button class="btn ghost" onclick="__close()">关上</button>');
    $('#cpBtn').addEventListener('click', function () {
      copyText(code).then(function () { toast('复制好了'); });
    });
  }

  /* 重撕：同一对重新随机一边，1 杵，每对最多 3 次 */
  function rerollHalf(cid) {
    var c = BYID[cid]; if (!c) return;
    if (hasFull(cid)) { toast('这一对已经合璧了'); return; }
    var cur = halfSideOf(cid);
    if (!cur) { toast('手上没有这一对的半边'); return; }
    if (S.offers[cid]) { toast('这一对还挂在换卡台上，先撤单'); return; }
    if (S.cu < 1) { toast('杵不够了'); return; }
    var n = S.rr[cid] || 0;
    if (n >= 3) { toast('这一对重撕过 3 次了，去换卡台找人换'); return; }
    S.cu -= 1; S.rr[cid] = n + 1;
    delete S.halfs[cid + '_a']; delete S.halfs[cid + '_b'];
    var side = Math.random() < 0.5 ? 'a' : 'b';
    S.halfs[cid + '_' + side] = 1;
    save(); render();
    toast(side === cur ? '还是' + sideLabel(c, side) + '，白撕一次' : '重撕成' + sideLabel(c, side));
  }

  /* ---------- 挂单 / 换卡台 ---------- */
  function onOffer(cid, side) {
    var c = BYID[cid];
    if (DANG_CLOUD.isOn()) {
      DANG_CLOUD.offer(cid, side).then(function (r) {
        if (r && r.ok) {
          S.offers[cid] = side; save(); render();
          if (r.matched) {
            delete S.halfs[cid + '_a']; delete S.halfs[cid + '_b'];
            delete S.offers[cid];
            S.fulls[cid] = 1; save(); render();
            sheet('<h3>合璧了</h3><div class="sub">对方也在等这一张</div>'
              + '<div class="stage">' + fullWrap(c) + '</div>'
              + '<p>和 <b>' + esc(r.other_nick || '某人') + '</b> 换成了整卡。<b>搭档卡 +1</b></p>'
              + '<button class="btn" onclick="__close()">收好</button>');
          } else {
            toast('挂上了，等人来换');
          }
        } else if (r && r.code === 'off') {
          S.offers[cid] = side; save(); render(); toast('云端不可用，先本地挂单');
        } else {
          toast('挂单失败：' + ((r && r.code) || '网络'));
        }
      });
    } else {
      S.offers[cid] = side; save(); render(); toast('已本地挂单（云端不通时只能靠交换码）');
    }
  }

  function renderSwap() {
    var h = '<p class="hint">换卡台是全服的：有人挂上他的半边，持另一边的人点一下「换」，'
      + '两人同时合璧，各得整卡。<b>云端不通</b>时用下面的交换码手抄互换。</p>';
    h += '<div class="sec"><h2>台上挂着的</h2><span id="swapCnt">—</span></div>'
      + '<div class="plist" id="boardList"><div class="empty">读取中…</div></div>'
      + '<div class="row" style="margin:12px 0"><button class="btn ghost" id="refreshBoard">刷新</button></div>';
    h += '<div class="sec"><h2>我的挂单</h2><span id="myCnt">—</span></div>'
      + '<div class="plist" id="myList"><div class="empty">没有挂单</div></div>';
    h += '<div class="sec"><h2>交换码</h2><span>离线互换</span></div>'
      + '<textarea id="codeIn" placeholder="粘贴对方的交换码，例如 DP-P005-A-XXXXX"></textarea>'
      + '<button class="btn" id="useCode" style="margin-top:8px">用这个码换</button>';
    main.innerHTML = h;
    $('#refreshBoard').addEventListener('click', loadBoard);
    $('#useCode').addEventListener('click', function () {
      var v = $('#codeIn').value;
      var p = parseCode(v);
      if (!p) { toast('码不对，检查一下'); return; }
      redeemCode(p);
    });
    loadBoard(); loadMine();
  }

  function loadBoard() {
    var el = $('#boardList');
    if (!DANG_CLOUD.isOn()) {
      el.innerHTML = '<div class="empty">云端没连上<br>先把交换码抄给对面吧</div>';
      $('#swapCnt').textContent = '离线';
      return;
    }
    DANG_CLOUD.board().then(function (r) {
      if (!r || !r.ok) { el.innerHTML = '<div class="empty">读不到台上</div>'; return; }
      var arr = r.open || [];
      $('#swapCnt').textContent = arr.length + ' 单';
      if (!arr.length) { el.innerHTML = '<div class="empty">台上没人<br>你先挂一单</div>'; return; }
      el.innerHTML = arr.map(function (x) {
        var c = BYID[x.cid]; if (!c) return '';
        var mine = halfSideOf(x.cid);
        var can = mine && mine !== x.side;
        return '<div class="pitem">'
          + '<div class="mini">' + (PHOTOS[c.a.p || c.a.n] ? '<img src="' + PHOTOS[c.a.p || c.a.n] + '" alt="">' : '<div class="mt-ch">' + esc(c.a.n.slice(0, 1)) + '</div>') + '</div>'
          + '<div class="pf"><b>' + esc(cardLabel(c)) + '</b>'
          + '<span>' + esc(x.nick || '某人') + ' 挂着 ' + sideLabel(c, x.side) + '</span></div>'
          + '<button class="btn" data-take="' + x.id + '|' + x.cid + '|' + x.side + '"' + (can ? '' : ' disabled') + '>'
          + (can ? '换' : '缺另一面') + '</button>'
          + '</div>';
      }).join('');
      el.querySelectorAll('[data-take]').forEach(function (b) {
        b.addEventListener('click', function () {
          var p = b.dataset.take.split('|');
          takeTrade(p[0], p[1], p[2]);
        });
      });
    });
  }
  function loadMine() {
    var el = $('#myList');
    var keys = Object.keys(S.offers);
    if (!keys.length) { el.innerHTML = '<div class="empty">没有挂单</div>'; $('#myCnt').textContent = '0'; return; }
    el.innerHTML = keys.map(function (cid) {
      var c = BYID[cid]; if (!c) return '';
      return '<div class="pitem">'
        + '<div class="mini">' + (PHOTOS[c.a.p || c.a.n] ? '<img src="' + PHOTOS[c.a.p || c.a.n] + '" alt="">' : '<div class="mt-ch">' + esc(c.a.n.slice(0, 1)) + '</div>') + '</div>'
        + '<div class="pf"><b>' + esc(cardLabel(c)) + '</b><span>挂着 ' + sideLabel(c, S.offers[cid]) + '</span></div>'
        + '<button class="btn ghost" data-cancel="' + cid + '">撤单</button>'
        + '</div>';
    }).join('');
    $('#myCnt').textContent = keys.length;
    el.querySelectorAll('[data-cancel]').forEach(function (b) {
      b.addEventListener('click', function () {
        var cid = b.dataset.cancel;
        if (DANG_CLOUD.isOn()) DANG_CLOUD.cancel(cid, S.offers[cid]);
        delete S.offers[cid]; save(); render();
      });
    });
  }
  function takeTrade(id, cid, side) {
    DANG_CLOUD.take(id).then(function (r) {
      if (!r || !r.ok) { toast('换不了：' + ((r && r.code) || '网络')); loadBoard(); return; }
      var c = BYID[cid];
      delete S.halfs[cid + '_a']; delete S.halfs[cid + '_b']; delete S.offers[cid];
      S.fulls[cid] = 1; save(); render();
      sheet('<h3>合璧了</h3><div class="stage">' + fullWrap(c) + '</div>'
        + '<p>和 <b>' + esc(r.other_nick || '某人') + '</b> 成交，<b>搭档卡 +1</b></p>'
        + '<button class="btn" onclick="__close()">收好</button>');
    });
  }
  /* 交换码兑入：我拿对面那一半，两人各得整卡（离线） */
  function redeemCode(p) {
    var c = BYID[p.cid];
    if (S.fulls[p.cid]) { toast('这一对你已经合璧了'); return; }
    var mine = halfSideOf(p.cid);
    if (!mine) { toast('你没有这一对的另一半，换不了'); return; }
    if (mine === p.side) { toast('这是你自己那一面'); return; }
    S.fulls[p.cid] = 1;
    delete S.halfs[p.cid + '_a']; delete S.halfs[p.cid + '_b']; delete S.offers[p.cid];
    save(); render();
    sheet('<h3>合璧了</h3><div class="stage">' + fullWrap(c) + '</div>'
      + '<p>用对面的 <b>' + sideLabel(c, p.side) + '</b> 补上了你缺的那半，<b>搭档卡 +1</b></p>'
      + '<button class="btn" onclick="__close()">收好</button>');
  }

  /* ---------- 榜单 ---------- */
  function renderRank() {
    var h = '<p class="hint">只比一样：<b>手里有几张搭档整卡</b>。普通卡再多也不上榜。'
      + '整卡只能靠换——自己开不出两张。</p>';
    h += '<div class="sec"><h2>搭档榜</h2><span id="rankTip">—</span></div>'
      + '<div class="plist" id="rankList"><div class="empty">读取中…</div></div>';
    main.innerHTML = h;
    if (!DANG_CLOUD.isOn()) {
      $('#rankList').innerHTML = '<div class="empty">云端没连上<br>榜单要连上才看得到</div>';
      $('#rankTip').textContent = '离线';
      return;
    }
    DANG_CLOUD.rank().then(function (r) {
      if (!r || !r.ok) { $('#rankList').innerHTML = '<div class="empty">读不到榜单</div>'; return; }
      var arr = r.list || [];
      $('#rankTip').textContent = arr.length + ' 人上榜';
      if (!arr.length) { $('#rankList').innerHTML = '<div class="empty">还没人合璧过<br>第一个合璧的就是榜首</div>'; return; }
      $('#rankList').innerHTML = arr.map(function (x, i) {
        var no = i + 1;
        var cls = no <= 3 ? ['g', 's', 'b'][no - 1] : '';
        return '<div class="pitem">'
          + '<div class="rk ' + cls + '">' + no + '</div>'
          + '<div class="pf"><b>' + esc(x.nick || '无名') + '</b><span>搭档整卡 ' + x.n + ' 张</span></div>'
          + '</div>';
      }).join('');
    });
  }

  /* ---------- 更多 ---------- */
  function renderMore() {
    var today = new Date().toISOString().slice(0, 10);
    var signed = S.day === today;
    var gotN = 0;
    CARDS.forEach(function (c) { if (S.fulls[c.i] || halfSideOf(c.i)) gotN++; });
    var h = '<div class="sec"><h2>我的收藏</h2><span>' + gotN + '/' + CARDS.length + '</span></div>'
      + '<div class="menuList">'
      + '<div class="menuRow" id="mCodex"><span class="mi">📖</span><span class="mt">图鉴 · 全部 ' + CARDS.length + ' 张</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mSign"><span class="mi">🪙</span><span class="mt">每日签到' + (signed ? '（今天已签）' : '') + '</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mNick"><span class="mi">✏️</span><span class="mt">改昵称 · 榜单与换卡台上显示</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mHow"><span class="mi">📜</span><span class="mt">玩法说明</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mSave"><span class="mi">💾</span><span class="mt">存档备份 / 恢复</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mAbout"><span class="mi">ℹ️</span><span class="mt">关于本站</span><span class="mgo">›</span></div>'
      + '</div>';
    main.innerHTML = h;
    $('#mCodex').addEventListener('click', openCodex);
    $('#mSign').addEventListener('click', doSign);
    $('#mNick').addEventListener('click', showNick);
    $('#mHow').addEventListener('click', showHow);
    $('#mSave').addEventListener('click', showSave);
    $('#mAbout').addEventListener('click', showAbout);
  }

  function doSign() {
    var today = new Date().toISOString().slice(0, 10);
    if (S.day === today) { toast('今天签过了，明天再来'); return; }
    S.day = today; S.cu += 10; save(); render();
    toast('签到 +10 杵');
  }
  function showNick() {
    var cur = DANG_CLOUD.nick || '';
    sheet('<h3>改昵称</h3><div class="sub">榜单和换卡台上显示这个名字</div>'
      + '<input id="nickIn" value="' + esc(cur) + '" maxlength="12" '
      + 'style="width:100%;height:42px;border-radius:10px;border:1px solid #4a5a68;background:#0d141b;'
      + 'color:#f0dfb4;font:14px var(--kai);padding:0 12px;text-align:center">'
      + '<button class="btn" id="nickOk">存下</button>'
      + '<button class="btn ghost" onclick="__close()">不改</button>');
    $('#nickOk').addEventListener('click', function () {
      var v = ($('#nickIn').value || '').trim();
      if (!v) { toast('名字不能空着'); return; }
      DANG_CLOUD.setNick(v); closeSheet(); toast('改好了：' + DANG_CLOUD.nick);
    });
  }
  function showHow() {
    sheet('<h3>怎么玩</h3>'
      + '<p><b>一、开包。</b>一杵开一包，一包 25 张。包里绝大多数是普通整卡（人物、段子），抽到就是你的。</p>'
      + '<p><b>二、半边。</b>每一对搭档有自己的卡包。包里极小概率掉出这对搭档的<b>某一边</b>——'
      + '而且只给一边：给了甲就不会给你乙。</p>'
      + '<p><b>三、换。</b>要凑成整卡，只能拿这半边去<b>换卡台</b>挂单，等持另一边的人来换；'
      + '或者生成<b>交换码</b>发给朋友，两人互输。</p>'
      + '<p><b>四、榜。</b>榜上只数搭档整卡，别的都不算。</p>'
      + '<button class="btn ghost" onclick="__close()">知道了</button>');
  }
  function showSave() {
    var dump = JSON.stringify(S);
    sheet('<h3>存档备份</h3><div class="sub">换设备时把这段贴回去</div>'
      + '<textarea id="saveTxt" style="min-height:110px">' + esc(dump) + '</textarea>'
      + '<button class="btn" id="expBtn">复制存档</button>'
      + '<button class="btn ghost" id="impBtn">贴入恢复</button>');
    $('#expBtn').addEventListener('click', function () {
      copyText(dump).then(function () { toast('复制好了'); });
    });
    $('#impBtn').addEventListener('click', function () {
      try {
        var d = JSON.parse($('#saveTxt').value);
        if (!d || !d.fulls) { toast('这段不像存档'); return; }
        d.v = 3; d.halfs = d.halfs || {}; d.offers = d.offers || {}; d.rr = d.rr || {}; d.pk = d.pk || {};
        S = d; save(); closeSheet(); render(); toast('恢复好了');
      } catch (e) { toast('解析失败'); }
    });
  }
  function showAbout() {
    sheet('<h3>关于</h3><p>《搭档江湖》是《相声人物志》的变体玩法：所有卡都是普通卡，'
      + '只有搭档需要两面合璧。</p>'
      + '<p style="font-size:11px;color:#8fa0ae">' + WM + '</p>'
      + '<button class="btn ghost" onclick="__close()">关上</button>');
  }

  /* ---------- 图鉴 ---------- */
  function openCodex() {
    var el = $('#codex');
    el.classList.add('on');
    renderCodex();
  }
  function closeCodex() { $('#codex').classList.remove('on'); }

  function renderCodex() {
    var q = (view.q || '').trim();
    var groups = [['pair', '搭档'], ['actor', '人物'], ['work', '作品']];
    var body = $('#codexBody');
    var totalGot = 0;
    CARDS.forEach(function (c) { if (S.fulls[c.i] || halfSideOf(c.i)) totalGot++; });
    $('#codexStat').innerHTML = '已收集 <b>' + totalGot + '</b> / ' + CARDS.length
      + '　搭档整卡 <b>' + PAIRS.filter(function (c) { return hasFull(c.i); }).length + '</b> / ' + PAIRS.length;

    var h = '';
    groups.forEach(function (g) {
      var arr = GROUPS[g[0]].filter(function (c) {
        if (!q) return true;
        var s = (c.a.n + (c.b ? c.b.n : '') + (c.a.g || '') + (c.d || '')).toLowerCase();
        return s.indexOf(q.toLowerCase()) >= 0;
      });
      if (!arr.length) return;
      var got = arr.filter(function (c) { return S.fulls[c.i] || halfSideOf(c.i); }).length;
      h += '<div class="grpTitle">' + g[1] + ' · ' + got + '/' + arr.length + '</div><div class="grid">';
      arr.forEach(function (c) {
        var st = pairState(c.i);
        var key = (c.a.p && PHOTOS[c.a.p]) ? c.a.p : c.a.n;
        if (st === 'full' || (c.g !== 'pair' && hasFull(c.i))) {
          h += '<div class="cell" data-cid="' + c.i + '">'
            + '<div class="thumb">' + (PHOTOS[key] ? '<img src="' + PHOTOS[key] + '" alt="">' : '') + '</div>'
            + '<div class="nm">' + esc(c.g === 'pair' ? c.a.n + '·' + c.b.n : c.a.n) + '</div></div>';
        } else if (st === 'half') {
          h += '<div class="cell half" data-cid="' + c.i + '">'
            + '<div class="thumb">' + (PHOTOS[key] ? '<img src="' + PHOTOS[key] + '" alt="">' : '') + '</div>'
            + '<div class="nm">' + esc(c.a.n + '·' + c.b.n) + '</div></div>';
        } else {
          h += '<div class="cell locked" data-cid="' + c.i + '">'
            + '<div class="thumb"><span class="q">?</span></div>'
            + '<div class="nm">' + c.i.replace(/^[a-z]/, '').toUpperCase() + '</div></div>';
        }
      });
      h += '</div>';
    });
    body.innerHTML = h || '<div class="empty">没找到</div>';
    body.querySelectorAll('[data-cid]').forEach(function (el) {
      el.addEventListener('click', function () { showCard(el.dataset.cid); });
    });
  }

  function showCard(cid) {
    var c = BYID[cid]; if (!c) return;
    var st = pairState(cid);
    var html;
    if (c.g === 'pair' && st !== 'full') {
      html = '<h3>' + esc(cardLabel(c)) + '</h3>'
        + '<div class="sub">' + (st === 'half' ? '你手上有 ' + sideLabel(c, halfSideOf(cid)) : '还没集齐') + '</div>'
        + '<div class="stage">' + (st === 'half' ? halfWrap(c, halfSideOf(cid)) : fullWrap(c)) + '</div>';
    } else {
      html = '<h3>' + esc(cardLabel(c)) + '</h3>'
        + '<div class="sub">' + (c.g === 'work' ? '段子' : '人物') + '</div>'
        + '<div class="stage">' + fullWrap(c) + '</div>';
    }
    html += '<button class="btn ghost" onclick="__close()">关上</button>';
    sheet(html);
  }

  /* ---------- 页签 ---------- */
  document.querySelectorAll('#tabs button').forEach(function (b) {
    b.addEventListener('click', function () { view.tab = b.dataset.t; view.pg = 0; render(); });
  });

  /* 图鉴弹层 */
  $('#codexClose').addEventListener('click', closeCodex);
  $('#codexSearch').addEventListener('input', function (e) { view.q = e.target.value; renderCodex(); });

  /* 云状态 */
  function paintCloud() {
    var b = $('#cloudBtn');
    if (DANG_CLOUD.isOn()) { b.textContent = '云·通'; b.className = 'cnl on'; }
    else if (DANG_CLOUD.mode === 'probing') { b.textContent = '云…'; b.className = 'cnl'; }
    else { b.textContent = '云·断'; b.className = 'cnl off'; }
  }
  $('#cloudBtn').addEventListener('click', function () {
    toast(DANG_CLOUD.isOn() ? '云端已连上：换卡走大厅' : '云端不通：换卡用交换码');
  });

  /* ---------- 启动 ---------- */
  window.__qa = {
    full: fullWrap, half: halfWrap, byId: function (i) { return BYID[i]; },
    state: function () { return S; }, code: makeCode, parse: parseCode,
    open: openFlow, reroll: rerollHalf, big: bigCard
  };

  render();
  paintCloud();
  if (DANG_CLOUD.ping) {
    DANG_CLOUD.ping().then(function (ok) { paintCloud(); if (ok) loadBoardSilent(); });
  }
  function loadBoardSilent() { /* 静默预热，不打扰首屏 */ }
})();
