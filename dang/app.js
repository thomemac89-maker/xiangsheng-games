/* 搭档江湖 · 玩法
   一张卡撕成两面：单卡上下撕（上半图 / 下半资料），搭档卡左右撕（左甲 / 右乙）。
   一个台口只出一面，开出即闭；要凑成整卡，必须与持另一面的人交换。
   台口占用与换卡台走云端，云端不可用时降级为离线交换码。
*/
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var main = $('#main');
  var LS = 'DANG_HJ_V2';
  var SEED = 'dang-hebi-2026';

  var GROUP = { pair: '搭档', actor: '人物', work: '作品' };
  var GORDER = ['pair', 'actor', 'work'];
  var TIERS = ['UR', 'SSR', 'SR', 'R', 'N'];

  /* ---------- 索引 ---------- */
  var BYID = {}, GROUPS = { pair: [], actor: [], work: [] };
  CARDS.forEach(function (c) { BYID[c.i] = c; GROUPS[c.g].push(c); });

  /* ---------- 首版开放范围 ----------
     有真人影像的卡才放出台口；没照片的（名帖态）先锁着，免得开出来一片斜纹印章。
     搭档与段子全开：搭档有合影或单人照的都算，段子本来就靠名帖撑。 */
  function cardPhoto(c) {
    if (c.u && PHOTOS[c.u]) return true;
    var pa = c.a && ((c.a.p && PHOTOS[c.a.p]) || PHOTOS[c.a.n]);
    var pb = c.b && ((c.b.p && PHOTOS[c.b.p]) || PHOTOS[c.b.n]);
    return !!(pa || pb);
  }
  function isOpen(c) { return c.g !== 'actor' || cardPhoto(c); }
  var OPEN_N = CARDS.filter(isOpen).length;
  var OPEN_PIC = CARDS.filter(function (c) { return isOpen(c) && cardPhoto(c); }).length;

  /* ---------- 状态 ---------- */
  var S = load();
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(LS) || 'null');
      if (d && d.v === 2) {
        d.pools = d.pools || {}; d.halfs = d.halfs || {};
        d.fulls = d.fulls || {}; d.offers = d.offers || {}; d.rr = d.rr || {};
        d.cu = typeof d.cu === 'number' ? d.cu : 30;
        d.day = d.day || '';
        return d;
      }
    } catch (e) { }
    return { v: 2, cu: 30, pools: {}, halfs: {}, fulls: {}, offers: {}, rr: {}, day: '' };
  }
  function save() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) { } }

  /* 全服已开台口（云端同步回来的，本地只读） */
  /* 台口 = 某张卡的某一面（一张卡两个台口）。谁先开谁拿那一面，另一面得别人开。 */
  var OPENED = {};
  function pidOf(cid, side) { return cid + side; }
  function isOpenedPid(pid) { return !!(S.pools[pid] || OPENED[pid]); }
  /* 我手上这张卡已经拿着的是哪一面（本地） */
  function mySideOf(cid) {
    if (S.halfs[cid + '_a']) return 'a';
    if (S.halfs[cid + '_b']) return 'b';
    return null;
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
    m.innerHTML = '<div class="sheet"><button class="x" onclick="__close()">×</button>' + html + '</div>';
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

  /* ---------- 卡面渲染：全部沿用旧站 shots/index.html 的 .card-face 结构 ---------- */
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m];
    });
  }
  var WM = '仅供娱乐 · 非官方 · 图文整理自公开资料与观众上传 · 非商用 · 侵权请联系删除';

  function imgTag(k) {
    if (!k || !PHOTOS[k]) return '';
    /* 加载失败退到名帖态，与旧站同一处理 */
    return '<img src="' + PHOTOS[k] + '" alt="" loading="lazy"'
      + ' onerror="this.style.display=\'none\';if(this.nextElementSibling)this.nextElementSibling.style.display=\'flex\'">';
  }
  /* 名帖态：旧站 .art-none（印章 + 竖排姓名 + 提示） */
  function artNone(name) {
    return '<div class="art-none"><div class="seal">' + esc(String(name || '？').slice(0, 1)) + '</div>'
      + '<div class="vname">' + esc(name || '') + '</div>'
      + '<div class="none-tip">暂无影像资料 · 名帖代之</div></div>';
  }
  /* 稀有度驱动的特效层（旧站 rareFx / 闪卡） */
  function fxHtml(t) {
    var h = '';
    if (t === 'UR' || t === 'SSR') h += '<div class="rareFx fx-' + t + '"></div>';
    if (t === 'UR') h += '<div class="foilSkin"></div>';
    return h;
  }

  /* 照片区（旧站 .card-art：60% 高 + 金线内框 + 稀有度徽章）
     搭档（lr）优先用整张合影切半：左半取合影左半、右半取合影右半，
     两半拼回去就是原合影；没有合影才退到各自的单人照；都没有才上名帖。 */
  function pairPhoto(c, side) {
    var p = (side === 'a') ? c.a : c.b;
    var own = imgTag(p.p) || imgTag(p.n);
    if (own) return own;
    /* 两个人自己都没有单人照、只有一张合影：就在合影上撕——左半取左、右半取右 */
    if (c.u && PHOTOS[c.u]) {
      return '<img class="duo-cut ' + (side === 'a' ? 'l' : 'r') + '" src="' + PHOTOS[c.u] + '" alt="">';
    }
    return '';
  }
  /* 一面卡的照片层：有图就给图（加载失败退名帖），没图直接名帖 */
  function artBody(c, side) {
    var p = (side === 'a') ? c.a : c.b;
    var img = (c.g === 'pair') ? pairPhoto(c, side) : (imgTag(p.p) || imgTag(p.n));
    return img
      ? img + artNone(p.n).replace('class="art-none"', 'class="art-none" style="display:none"')
      : artNone(p.n);
  }
  function artHtml(c, side) {
    return '<div class="card-art" data-rare="' + c.t + '" style="--opos:18%">'
      + artBody(c, side)
      + '<div class="rareChip">' + c.t + '</div>'
      + (c.t === 'UR' ? '<div class="shinyTag">✨ 闪卡</div>' : '')
      + '</div>';
  }
  /* 搭档整卡：两面并排共用一个框，中间金线，资料区通栏写两个人的名字 */
  function duoArtHtml(c) {
    return '<div class="card-art duo-art" data-rare="' + c.t + '">'
      + '<div class="duo-pane">' + artBody(c, 'a') + '</div>'
      + '<div class="duo-pane">' + artBody(c, 'b') + '</div>'
      + '<div class="seam"></div>'
      + '<div class="rareChip">' + c.t + '</div>'
      + (c.t === 'UR' ? '<div class="shinyTag">✨ 闪卡</div>' : '')
      + '</div>';
  }
  function duoInfoHtml(c) {
    var tags = [];
    [c.a.m, c.a.g, c.b.g].forEach(function (x) {
      if (x && tags.indexOf(x) < 0) tags.push(x);
    });
    return '<div class="card-info duo-info">'
      + '<div class="cname">' + esc(c.a.n) + '<i>·</i>' + esc(c.b.n) + '</div>'
      + '<div class="cmeta">' + tags.slice(0, 2).map(function (x) {
          return '<span class="chip">' + esc(x) + '</span>';
        }).join('') + '</div>'
      + (c.d ? '<div class="cdesc">' + esc(c.d) + '</div>' : '')
      + '<div class="watermark">' + WM + '</div>'
      + '</div>';
  }

  /* 资料区（旧站 .card-info：姓名 / 标签 / 简介 / 水印） */
  function infoHtml(c, side) {
    var p = (side === 'a') ? c.a : c.b;
    var tags = [p.m, p.g].filter(Boolean);
    /* 搭档半卡两面都没有简介，用整对的说明补上，免得资料区空着 */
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

  /* 一张完整卡面（旧站结构）：art 60% + info 40% */
  function faceInner(c, side) {
    return artHtml(c, side) + infoHtml(c, side);
  }

  /* 半卡：
     · 单卡（上下撕）＝整卡渲染后只露一半，另一半留缺口
     · 搭档（左右撕）＝整卡的一半本身就是一张竖卡，直接整张渲染，角上标「半」 */
  function halfWrap(c, side) {
    var cls = 'dcard half ' + c.s + ' only-' + side + ' set-' + c.t;
    var extra = '';
    if (c.s === 'tb') {
      var holeCls = (side === 'b') ? 'bot' : 'top';
      extra = '<div class="hole ' + holeCls + '"><span>另半在别人手上</span>'
        + '<div class="halfMark">' + c.t + ' · 半</div></div>';
    } else {
      extra = '<div class="halfTag">半</div>';
    }
    return '<div class="' + cls + '">'
      + '<div class="card-face">' + faceInner(c, side) + fxHtml(c.t) + '</div>'
      + extra
      + '</div>';
  }

  /* 整卡：单卡＝一张完整卡；搭档＝通栏一张卡，中间一道金线把两个人的影像并起来 */
  function fullWrap(c) {
    if (c.s === 'lr') {
      return '<div class="dcard lr full duo set-' + c.t + '">'
        + '<div class="card-face solo">' + duoArtHtml(c) + duoInfoHtml(c) + fxHtml(c.t) + '</div>'
        + '</div>';
    }
    return '<div class="dcard tb full set-' + c.t + '">'
      + '<div class="card-face">' + artHtml(c, 'b') + infoHtml(c, 'a') + fxHtml(c.t) + '</div>'
      + '</div>';
  }

  function kindOf(c) {
    if (c.g === 'pair') return '搭档';
    if (c.g === 'work') return '段子';
    return '人物';
  }
  function cardLabel(c) {
    if (c.g === 'pair') return c.a.n + ' · ' + c.b.n;
    return c.a.n;
  }
  function sideLabel(c, side) {
    if (c.s === 'tb') return side === 'b' ? '上半' : '下半';
    return side === 'a' ? '左半' : '右半';
  }

  /* ---------- 视图切换 ---------- */
  var view = { tab: 'pool', g: 'pair', pg: 0, bkG: 'all', bkPg: 0 };
  document.getElementById('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    view.tab = b.dataset.t;
    Array.prototype.forEach.call(this.querySelectorAll('button'), function (x) {
      x.classList.toggle('on', x === b);
    });
    render();
  });

  function render() {
    $('#cuNum').textContent = S.cu;
    paintCloudBtn();
    if (view.tab === 'pool') renderPool();
    else if (view.tab === 'half') renderHalf();
    else if (view.tab === 'swap') renderSwap();
    else renderBook();
    main.scrollTop = 0;
  }
  function paintCloudBtn() {
    var el = $('#cloudBtn');
    el.className = 'cnl ' + (DANG_CLOUD.isOn() ? 'on' : (DANG_CLOUD.conf.key ? 'off' : ''));
    el.textContent = DANG_CLOUD.isOn() ? '云·通' : (DANG_CLOUD.conf.key ? '云·断' : '离线');
  }

  /* ---------- 台口 ---------- */
  var POOL_SIZE = 120;
  var OPEN_SYNCED = 0;
  /* 把全服已开的台口并进 OPENED，让格子显示「已被开」 */
  function refreshOpened() {
    if (!DANG_CLOUD.isOn()) return Promise.resolve();
    return DANG_CLOUD.board('', 0, 120).then(function (b) {
      if (!b || !b.ok || !b.pools) return;
      b.pools.forEach(function (x) {
        var pid = pidOf(x.cid, x.side);
        if (!S.pools[pid]) OPENED[pid] = 1;
      });
      if (view.tab === 'pool') renderPool();
    });
  }

  function expandSides(cards) {
    var out = [];
    cards.forEach(function (c) { out.push({ c: c, side: 'a' }); out.push({ c: c, side: 'b' }); });
    return out;
  }
  function renderPool() {
    var arr = expandSides(GROUPS[view.g].filter(isOpen));
    var opened = arr.filter(function (x) { return isOpenedPid(pidOf(x.c.i, x.side)); }).length;
    var allSides = expandSides(CARDS.filter(isOpen));
    var total = allSides.filter(function (x) { return isOpenedPid(pidOf(x.c.i, x.side)); }).length;

    var h = '<p class="hint">一个台口只封着<b>某张卡的一面</b>，开一次就闭上，全服共享。'
      + '想要整张，得找到手里拿着<b>另一面</b>的人，把两面换过来。</p>'
      + '<p class="hint sub2">本版放出 <b>' + OPEN_N + '</b> 张卡、<b>' + (OPEN_N * 2) + '</b> 个台口（一张卡两面各一个），其中 <b>' + OPEN_PIC + '</b> 张有真人影像；'
      + '另有 ' + (OPEN_N - OPEN_PIC) + ' 张影像未齐，先以名帖代替。'
      + '没放出的 ' + (CARDS.length - OPEN_N) + ' 张人物卡锁在图鉴里，等影像补齐再开。</p>';

    /* 分组 */
    h += '<div class="gsw" id="gsw">';
    GORDER.forEach(function (g) {
      h += '<button data-g="' + g + '" class="' + (view.g === g ? 'on' : '') + '">'
        + GROUP[g] + ' ' + GROUPS[g].filter(isOpen).length + '</button>';
    });
    h += '</div>';

    h += '<button class="rndbtn" id="rndOpen">随便开一个 · 1 杵</button>';
    h += '<div class="sec"><h2>' + GROUP[view.g] + '台口</h2>'
      + '<span>全服 ' + total + '/' + allSides.length + '　本组 ' + opened + '/' + arr.length + '</span></div>';

    var pages = Math.max(1, Math.ceil(arr.length / POOL_SIZE));
    if (view.pg >= pages) view.pg = pages - 1;
    var slice = arr.slice(view.pg * POOL_SIZE, (view.pg + 1) * POOL_SIZE);

    h += '<div class="pools">';
    slice.forEach(function (x) {
      var c = x.c, side = x.side, pid = pidOf(c.i, side);
      var face = side === 'a' ? '左' : '右';
      if (c.s === 'tb') face = side === 'b' ? '上' : '下';
      if (S.pools[pid]) {
        h += '<button class="pool closed mine" data-id="' + pid + '">'
          + '<span class="dot"></span>'
          + '<span class="no">' + c.i.slice(1) + '<i>' + face + '</i></span>'
          + '<span class="st">你开了</span></button>';
      } else if (OPENED[pid]) {
        h += '<button class="pool closed" data-id="' + pid + '">'
          + '<span class="dot"></span>'
          + '<span class="no">' + c.i.slice(1) + '<i>' + face + '</i></span>'
          + '<span class="st">已被开</span></button>';
      } else {
        h += '<button class="pool new" data-id="' + pid + '">'
          + '<span class="no">' + c.i.slice(1) + '<i>' + face + '</i></span>'
          + '<span class="st">未开</span></button>';
      }
    });
    h += '</div>';

    h += pager(view.pg, pages, 'pool');
    h += '<div class="sec"><h2>杵</h2><span>开一口 1 杵</span></div>'
      + '<p class="hint">每日首次进来领 <b>10 杵</b>；每凑成一张整卡返 <b>5 杵</b>。'
      + '台口是全服共享的，谁先开谁拿那一面。</p>'
      + '<div class="row"><button class="btn ghost" id="expSave">导出存档码</button>'
      + '<button class="btn ghost" id="impSave">导入存档码</button></div>';

    main.innerHTML = h;

    var rb = $('#rndOpen');
    if (rb) rb.addEventListener('click', function () {
      var left = expandSides(GROUPS[view.g].filter(isOpen)).filter(function (x) {
        return !isOpenedPid(pidOf(x.c.i, x.side)) && mySideOf(x.c.i) !== x.side;
      });
      if (!left.length) { toast('这一组台口全开完了'); return; }
      var pick = left[Math.floor(Math.random() * left.length)];
      onDraw(pidOf(pick.c.i, pick.side));
    });
    main.querySelectorAll('#gsw button').forEach(function (b) {
      b.addEventListener('click', function () { view.g = b.dataset.g; view.pg = 0; render(); });
    });
    main.querySelectorAll('.pool').forEach(function (b) {
      b.addEventListener('click', function () { onDraw(b.dataset.id); });
    });
    bindPager();
    if (!OPEN_SYNCED && DANG_CLOUD.isOn()) { OPEN_SYNCED = 1; refreshOpened(); }
    $('#expSave').addEventListener('click', exportSave);
    $('#impSave').addEventListener('click', importSave);
  }

  function pager(pg, pages, kind) {
    if (pages <= 1) return '';
    return '<div class="pager" data-kind="' + kind + '">'
      + '<button data-pg="' + (pg - 1) + '"' + (pg <= 0 ? ' disabled' : '') + '>上一页</button>'
      + '<span class="pg">' + (pg + 1) + ' / ' + pages + '</span>'
      + '<button data-pg="' + (pg + 1) + '"' + (pg >= pages - 1 ? ' disabled' : '') + '>下一页</button>'
      + '</div>';
  }
  function bindPager() {
    main.querySelectorAll('.pager button').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.disabled) return;
        var n = parseInt(b.dataset.pg, 10);
        if (view.tab === 'book') { view.bkPg = n; renderBook(); }
        else { view.pg = n; renderPool(); }
      });
    });
  }

  /* ---------- 重撕一面（兜底） ----------
     手里这半张凑不到对面的人时，花 1 杵重撕一次：同一张卡重新出随机一面。
     重撕不保证换面（掷硬币），且每张卡最多 3 次，避免「一个人自己凑齐」把换卡玩死。 */
  var RR_MAX = 3;
  function rerollHalf(cid) {
    var c = BYID[cid];
    if (!c) return;
    if (S.fulls[cid]) { toast('这张已经合璧了'); return; }
    var cur = S.halfs[cid + '_a'] ? 'a' : (S.halfs[cid + '_b'] ? 'b' : null);
    if (!cur) { toast('你手上没有这一张'); return; }
    if (S.offers[cid + '_a'] || S.offers[cid + '_b']) { toast('这一面还在换卡台上，先撤单'); return; }
    if (S.cu < 1) { toast('杵不够了，明天签到再来'); return; }
    var n = S.rr[cid] || 0;
    if (n >= RR_MAX) { toast('这张重撕过 ' + RR_MAX + ' 次了，去换卡台或等明天'); return; }

    S.cu -= 1;
    S.rr[cid] = n + 1;
    delete S.halfs[cid + '_a'];
    delete S.halfs[cid + '_b'];
    delete S.pools[pidOf(cid, 'a')];
    delete S.pools[pidOf(cid, 'b')];
    var side = Math.random() < 0.5 ? 'a' : 'b';
    S.halfs[cid + '_' + side] = 1;
    S.pools[pidOf(cid, side)] = 1;
    save(); render();

    if (side === cur) toast('还是' + sideLabel(c, side) + '，白撕一次');
    else toast('重撕成' + sideLabel(c, side) + '，去换卡台');
  }

  /* ---------- 开台口 ---------- */
  function onDraw(pid) {
    var side = pid.slice(-1), cid = pid.slice(0, -1);
    var c = BYID[cid];
    if (!c) { toast('没有这个台口'); return; }
    if (isOpenedPid(pid)) {
      toast(S.pools[pid] ? '这面你已经开过了' : '这面被人抢先开了');
      return;
    }
    if (mySideOf(cid)) { toast('这张卡你已经拿着一面了，另一面留给别人来换'); return; }
    if (S.cu < 1) { toast('杵不够了，明天签到再来'); return; }

    if (DANG_CLOUD.isOn()) {
      DANG_CLOUD.draw(cid, side).then(function (r) {
        if (r.ok) settleDraw(cid, r.side || side);
        else if (r.code === 'taken') { OPENED[pid] = 1; toast('被人抢先开了'); render(); }
        else if (r.code === 'own_other') { toast('这张卡的另一面在你手上，留给别人'); }
        else if (r.code === 'off') { DANG_CLOUD.ping(); settleDraw(cid, side); }
        else toast('开台口失败，再试一次');
      });
    } else {
      settleDraw(cid, side);
    }
  }
  function settleDraw(cid, side) {
    var pid = pidOf(cid, side);
    if (S.pools[pid]) return;
    S.cu -= 1;
    S.pools[pid] = 1;
    S.halfs[cid + '_' + side] = 1;
    save(); render();
    var c = BYID[cid];
    sheet('<h3>' + cardLabel(c) + '</h3>'
      + '<div class="sub">台口 ' + cid.slice(1) + ' · 开出' + sideLabel(c, side) + '（' + c.t + '）</div>'
      + '<div class="stage">' + halfWrap(c, side) + '</div>'
      + '<p>你手上只有<b>' + sideLabel(c, side) + '</b>。要让这张卡完整，'
      + '得找到拿着<b>' + sideLabel(c, side === 'a' ? 'b' : 'a') + '</b>的人换。</p>'
      + '<button class="btn" id="goSwap">去换卡台</button>'
      + '<button class="btn ghost" onclick="__close()">先收着</button>');
    $('#goSwap').addEventListener('click', function () {
      closeSheet(); switchTab('swap');
    });
  }
  function switchTab(t) {
    view.tab = t;
    Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (x) {
      x.classList.toggle('on', x.dataset.t === t);
    });
    render();
  }

  /* ---------- 我的半卡 ---------- */
  function myHalfKeys() {
    return Object.keys(S.halfs).filter(function (k) { return S.halfs[k] && BYID[k.split('_')[0]]; });
  }

  function renderHalf() {
    var keys = myHalfKeys();
    keys.sort();
    var h = '';
    if (!keys.length) {
      h += '<div class="empty">还没有半卡<br>先去台口开一张</div>';
    } else {
      h += '<p class="hint">这些是你手里握着的<b>半张</b>。把一条挂到换卡台，'
        + '系统会去找拿着另一面的人；对上就各自拿走整卡。</p>';
      h += '<div class="sec"><h2>手上的半卡</h2><span>' + keys.length + ' 张</span></div>';
      h += '<div class="hgrid">';
      keys.forEach(function (k) {
        var parts = k.split('_'), c = BYID[parts[0]], side = parts[1];
        if (!c) return;
        h += '<div class="hcell">'
          + '<div class="hlook" data-look="' + c.i + '|' + side + '">' + halfWrap(c, side) + '</div>'
          + '<div class="hlead">' + cardLabel(c) + ' · ' + sideLabel(c, side) + '</div>'
          + '<button class="btn ghost" data-offer="' + c.i + '|' + side + '">挂到换卡台</button>'
          + '<button class="btn ghost" data-rr="' + c.i + '">重撕一面 · 1 杵</button>'
          + '</div>';
      });
      h += '</div>';
    }
    main.innerHTML = h;
    main.querySelectorAll('[data-look]').forEach(function (el) {
      el.addEventListener('click', function () {
        var p = el.dataset.look.split('|'), cc = BYID[p[0]];
        if (!cc) return;
        var otherSide = (p[1] === 'a') ? 'b' : 'a';
        sheet('<h3>' + cardLabel(cc) + '</h3>'
          + '<div class="sub">' + cc.t + ' · 你手上是' + sideLabel(cc, p[1]) + '</div>'
          + '<div class="stage">' + halfWrap(cc, p[1]) + '</div>'
          + (cc.d ? '<p>' + esc(cc.d) + '</p>' : '')
          + '<p>还差<b>' + sideLabel(cc, otherSide) + '</b>。'
          + '找到拿着那一面的人，两面一对，整卡就是你的。</p>'
          + '<button class="btn" data-offer="' + cc.i + '|' + p[1] + '">挂到换卡台</button>'
          + '<button class="btn ghost" data-rrsheet="' + cc.i + '">重撕一面 · 1 杵</button>'
          + '<button class="btn ghost" onclick="__close()">关闭</button>');
        /* 弹层在 #mask 里，不在 #main 里，必须按 #mask 绑 */
        document.querySelectorAll('#mask [data-offer]').forEach(function (b) {
          b.addEventListener('click', function () {
            var q = b.dataset.offer.split('|');
            closeSheet();
            onOffer(q[0], q[1]);
          });
        });
        document.querySelectorAll('#mask [data-rrsheet]').forEach(function (b) {
          b.addEventListener('click', function () {
            closeSheet();
            rerollHalf(b.dataset.rrsheet);
          });
        });
      });
    });
    main.querySelectorAll('[data-offer]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.offer.split('|');
        onOffer(p[0], p[1]);
      });
    });
    main.querySelectorAll('[data-rr]').forEach(function (b) {
      b.addEventListener('click', function () { rerollHalf(b.dataset.rr); });
    });
  }

  /* ---------- 挂单 / 换卡 ---------- */
  function onOffer(cid, side) {
    var c = BYID[cid];
    if (S.fulls[cid]) { toast('这张已经合璧了'); return; }
    if (!S.halfs[cid + '_' + side]) { toast('你手上没有这一面'); return; }
    if (S.offers[cid + '_' + side]) { toast('这一面已经在台上了'); return; }

    if (!DANG_CLOUD.isOn()) {
      offlineCode(cid, side);
      return;
    }
    toast('正在上台…');
    DANG_CLOUD.offer(cid, side).then(function (r) {
      if (!r.ok) {
        if (r.code === 'off') { DANG_CLOUD.ping(); toast('云端暂不可用，改用交换码'); offlineCode(cid, side); }
        else if (r.code === 'no_side') toast('你手上没有这一面');
        else if (r.code === 'done') toast('这张已经合璧了');
        else toast('上台失败，再试一次');
        return;
      }
      S.offers[cid + '_' + side] = 1;
      save();
      if (r.matched) {
        delete S.offers[cid + '_' + side];
        settleFull(cid, r.other_nick);
      } else {
        render();
        sheet('<h3>已上台</h3>'
          + '<div class="sub">' + cardLabel(c) + ' · ' + sideLabel(c, side) + '</div>'
          + '<div class="stage">' + halfWrap(c, side) + '</div>'
          + '<p>台子会在有人拿着<b>' + sideLabel(c, side === 'a' ? 'b' : 'a')
          + '</b>上台时自动对上，届时直接给你整卡。<br>'
          + '不用盯着，回来刷新一下「换卡台」就行。</p>'
          + '<button class="btn" onclick="__close()">好</button>');
      }
    });
  }

  /* 合璧成功 */
  function settleFull(cid, otherNick) {
    var c = BYID[cid];
    S.fulls[cid] = 1;
    delete S.halfs[cid + '_a'];
    delete S.halfs[cid + '_b'];
    delete S.offers[cid + '_a'];
    delete S.offers[cid + '_b'];
    S.cu += 5;
    save(); render();
    sheet('<h3>合璧 · ' + cardLabel(c) + '</h3>'
      + '<div class="sub">' + (otherNick ? '与 ' + otherNick + ' 换的' : '两面凑齐') + '　+5 杵</div>'
      + '<div class="stage">' + fullWrap(c) + '</div>'
      + '<button class="btn" onclick="__close()">收好</button>');
  }

  /* ---------- 离线交换码 ---------- */
  function sig(cid, side) {
    var s = cid + '|' + String(side).toLowerCase() + '|' + SEED, h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return (h % 1679616).toString(36).toUpperCase().padStart(4, '0');
  }
  function makeCode(cid, side) {
    return 'DP-' + cid.toUpperCase() + '-' + side.toUpperCase() + '-' + sig(cid, side);
  }
  function parseCode(txt) {
    var s = String(txt || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    var m = s.match(/^DP([PAW]\d{3})([AB])([A-Z0-9]{4})$/);
    if (!m) return { err: '交换码格式不对' };
    var cid = m[1].toLowerCase(), side = m[2].toLowerCase();
    var found = BYID[cid];
    if (!found) return { err: '没有这个台口的卡' };
    if (sig(cid, side) !== m[3]) return { err: '交换码无效（可能抄错或改过）' };
    return { cid: cid, side: side, card: found };
  }

  function offlineCode(cid, side) {
    var c = BYID[cid];
    var code = makeCode(cid, side);
    sheet('<h3>交换码</h3>'
      + '<div class="sub">' + cardLabel(c) + ' · ' + sideLabel(c, side) + '</div>'
      + '<div class="code">' + code + '</div>'
      + '<p>把这条发给拿着<b>' + sideLabel(c, side === 'a' ? 'b' : 'a') + '</b>的人，'
      + '他导入就能合璧。<br>同时你也要<b>要他那面的码</b>，自己才合得上。</p>'
      + '<button class="btn" id="cp">复制</button>'
      + '<button class="btn ghost" onclick="__close()">关闭</button>');
    $('#cp').addEventListener('click', function () {
      copyText(code).then(function () { toast('已复制'); })
        .catch(function () { toast('复制失败，请长按选中'); });
    });
  }

  /* ---------- 换卡台 ---------- */
  var swapData = { mine: null, board: null, loading: false };

  function renderSwap() {
    var h = '';
    h += '<p class="hint">换卡台是<b>全服</b>的：你把一面摆上台，谁手里有另一面也摆上来，'
      + '两边一对上就各自拿走整卡。</p>';

    h += '<div class="sec"><h2>昵称</h2><span>对上了给人看</span></div>';
    h += '<div class="row"><input id="nickIn" style="flex:1;height:42px;border-radius:11px;border:1px solid #cbb894;'
      + 'background:#fbf6e8;padding:0 12px;font:13px var(--kai);color:#3a2a16" value="'
      + DANG_CLOUD.nick + '" maxlength="12">'
      + '<button class="btn" id="nickOk" style="width:88px;flex:none">改</button></div>';

    if (!DANG_CLOUD.conf.key) {
      h += '<div class="sec"><h2>云端</h2><span>未接通</span></div>';
      h += '<p class="hint">这一版还没接云端（缺应用密钥），先用<b>交换码</b>互相换：'
        + '你把自己的码发出去，对方把他的码发给你。</p>';
      h += '<div class="sec"><h2>交换码</h2><span>离线互换</span></div>';
      h += '<div class="row"><button class="btn ghost" id="mkCode">生成我的交换码</button></div>';
      h += '<textarea id="joinIn" placeholder="粘贴对方发来的码，例如 DP-012-A-K3F9"></textarea>';
      h += '<button class="btn" id="doJoin">合璧</button>';
    } else if (!DANG_CLOUD.isOn()) {
      h += '<div class="sec"><h2>云端</h2><span>不通</span></div>';
      h += '<p class="hint">云端这会儿连不上（应用资源点被暂停或网络不通）。'
        + '先用<b>交换码</b>换，等云端回来再上台。</p>';
      h += '<div class="row"><button class="btn ghost" id="retryCloud">重试云端</button></div>';
      h += '<div class="sec"><h2>交换码</h2><span>离线互换</span></div>';
      h += '<div class="row"><button class="btn ghost" id="mkCode">生成我的交换码</button></div>';
      h += '<textarea id="joinIn" placeholder="粘贴对方发来的码，例如 DP-012-A-K3F9"></textarea>';
      h += '<button class="btn" id="doJoin">合璧</button>';
    } else {
      h += '<div class="sec"><h2>我的挂单</h2><span>刷新可自动对上</span></div>';
      h += '<div id="myList"><p class="hint">读取中…</p></div>';
      h += '<div class="sec"><h2>台上可配的</h2><span>别人摆上来的另一面</span></div>';
      h += '<div id="brdList"><p class="hint">读取中…</p></div>';
      h += '<div class="row" style="margin-top:12px"><button class="btn ghost" id="refreshSwap">刷新换卡台</button></div>';
    }

    main.innerHTML = h;

    var nk = $('#nickOk');
    if (nk) nk.addEventListener('click', function () {
      var v = $('#nickIn').value.trim();
      if (!v) { toast('昵称不能空'); return; }
      DANG_CLOUD.setNick(v); toast('已改：' + DANG_CLOUD.nick);
    });
    var rc = $('#retryCloud');
    if (rc) rc.addEventListener('click', function () {
      toast('正在连云端…');
      DANG_CLOUD.ping().then(function (ok) {
        toast(ok ? '云端已接通' : '还是不通');
        render();
      });
    });
    var mk = $('#mkCode');
    if (mk) mk.addEventListener('click', pickCodeSide);
    var dj = $('#doJoin');
    if (dj) dj.addEventListener('click', function () { doJoin($('#joinIn').value); });
    var rf = $('#refreshSwap');
    if (rf) rf.addEventListener('click', loadSwap);

    if (DANG_CLOUD.conf.key && DANG_CLOUD.isOn()) loadSwap();
  }

  function loadSwap() {
    var ml = $('#myList'), bl = $('#brdList');
    if (ml) ml.innerHTML = '<p class="hint">读取中…</p>';
    if (bl) bl.innerHTML = '<p class="hint">读取中…</p>';
    DANG_CLOUD.mine().then(function (r) {
      if (!r || !r.ok) {
        if (ml) ml.innerHTML = '<p class="hint">读不到，点下面重试。</p>';
        if (bl) bl.innerHTML = '';
        if (r && r.code === 'off') { render(); }
        return;
      }
      /* 云端已合璧的，本地补上 */
      (r.done || []).forEach(function (d) {
        if (d && d.cid && !S.fulls[d.cid]) {
          S.fulls[d.cid] = 1;
          delete S.halfs[d.cid + '_a']; delete S.halfs[d.cid + '_b'];
          delete S.offers[d.cid + '_a']; delete S.offers[d.cid + '_b'];
          S.cu += 5;
        }
      });
      save();

      if (ml) ml.innerHTML = listHtml(r.mine || [], true);
      DANG_CLOUD.board('', 0, 40).then(function (b2) {
        if (bl) bl.innerHTML = (b2 && b2.ok) ? listHtml(b2.open || [], false) : '<p class="hint">读不到台上。</p>';
        bindSwapActions();
      });
      refreshOpened();
      bindSwapActions();
      $('#cuNum').textContent = S.cu;
    });
  }

  function listHtml(arr, mineMode) {
    if (!arr.length) return '<p class="hint">' + (mineMode ? '你还没挂单。' : '台上暂时没有别人的单。') + '</p>';
    var h = '<div class="plist">';
    arr.forEach(function (it) {
      var c = BYID[it.cid]; if (!c) return;
      var p = it.side === 'a' ? c.a : c.b;
      h += '<div class="pitem">'
        + '<div class="mini">' + (imgTag(p.p) || '<div class="mt-ch">' + String(p.n).slice(0, 1) + '</div>') + '</div>'
        + '<div class="pf"><b>' + cardLabel(c) + '</b>'
        + '<span>' + sideLabel(c, it.side) + '　' + (mineMode ? '我挂着' : (it.nick || '某人') + ' 挂着') + '</span></div>'
        + (mineMode
          ? '<button class="btn ghost" data-cancel="' + it.cid + '|' + it.side + '">撤回</button>'
          : '<button class="btn" data-take="' + it.cid + '|' + it.side + '">换</button>')
        + '</div>';
    });
    h += '</div>';
    return h;
  }

  function bindSwapActions() {
    main.querySelectorAll('[data-cancel]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.cancel.split('|');
        DANG_CLOUD.cancel(p[0], p[1]).then(function (r) {
          if (r && r.ok) { delete S.offers[p[0] + '_' + p[1]]; save(); toast('已撤回'); }
          else toast('撤回失败');
          loadSwap();
        });
      });
    });
    main.querySelectorAll('[data-take]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.take.split('|');
        var c = BYID[p[0]];
        if (!c) return;
        var mySide = p[1] === 'a' ? 'b' : 'a';
        if (S.fulls[p[0]]) { toast('这张你已经有整卡了'); return; }
        if (!S.halfs[p[0] + '_' + mySide]) {
          toast('你手上没有「' + cardLabel(c) + '」的' + sideLabel(c, mySide));
          return;
        }
        onOffer(p[0], mySide);
      });
    });
  }

  /* 离线：挑一面生成码 */
  function pickCodeSide() {
    var keys = myHalfKeys();
    if (!keys.length) { toast('还没有半卡'); return; }
    var h = '<h3>选一面生成码</h3><div class="sub">对方拿去导入即可合璧</div><div class="plist">';
    keys.forEach(function (k) {
      var parts = k.split('_'), c = BYID[parts[0]], side = parts[1];
      if (!c || S.fulls[c.i]) return;
      h += '<div class="pitem"><div class="mini">'
        + (imgTag((side === 'a' ? c.a : c.b).p) || '<div class="mt-ch">' + String(c.a.n).slice(0, 1) + '</div>')
        + '</div><div class="pf"><b>' + cardLabel(c) + '</b><span>' + sideLabel(c, side) + '</span></div>'
        + '<button class="btn" onclick="__code(\'' + c.i + '\',\'' + side + '\')">取码</button></div>';
    });
    h += '</div><button class="btn ghost" onclick="__close()">关闭</button>';
    sheet(h);
  }
  window.__code = function (cid, side) { offlineCode(cid, side); };
  /* 给自检脚本用：按编号直接渲染半卡 / 整卡，不经过台口 */
  window.__qa = { half: halfWrap, full: fullWrap, byId: function (i) {
    for (var k = 0; k < CARDS.length; k++) if (CARDS[k].i === i) return CARDS[k];
    return null;
  }, reroll: rerollHalf, state: function () { return S; }, isOpen: isOpen };

  /* 离线合璧 */
  function doJoin(txt) {
    var r = parseCode(txt);
    if (r.err) { toast(r.err); return; }
    var c = r.card;
    if (S.fulls[r.cid]) { toast('这张已经合璧过了'); return; }
    var mySide = r.side === 'a' ? 'b' : 'a';
    if (!S.halfs[r.cid + '_' + mySide]) {
      toast('你手上没有「' + cardLabel(c) + '」的' + sideLabel(c, mySide));
      return;
    }
    settleFull(r.cid, '');
  }

  /* ---------- 图鉴 ---------- */
  var BOOK_SIZE = 90;

  function renderBook() {
    var all = CARDS;
    var done = Object.keys(S.fulls).length;
    var h = '<div class="sec"><h2>图鉴</h2><span>已合璧 ' + done + ' / ' + all.length + '</span></div>';

    h += '<div class="gsw" id="bkg">';
    [['all', '全部'], ['pair', '搭档'], ['actor', '人物'], ['work', '作品']].forEach(function (x) {
      h += '<button data-g="' + x[0] + '" class="' + (view.bkG === x[0] ? 'on' : '') + '">' + x[1] + '</button>';
    });
    h += '</div>';

    var pool = all.filter(function (c) { return view.bkG === 'all' || c.g === view.bkG; });
    var pages = Math.max(1, Math.ceil(pool.length / BOOK_SIZE));
    if (view.bkPg >= pages) view.bkPg = pages - 1;
    var slice = pool.slice(view.bkPg * BOOK_SIZE, (view.bkPg + 1) * BOOK_SIZE);

    h += '<div class="book">';
    slice.forEach(function (c) {
      if (S.fulls[c.i]) {
        var thumbF = c.g === 'pair'
          ? (imgTag(c.u) || imgTag(c.a.p) || artNone(c.a.n))
          : (imgTag(c.b.p) || artNone(c.a.n));
        var nameF = (c.g === 'pair') ? (c.a.n + '·' + c.b.n) : c.a.n;
        h += '<div class="bcell got set-' + c.t + '" data-cid="' + c.i + '">'
          + '<div class="thumb">' + thumbF + '</div>'
          + '<div class="nm">' + esc(nameF) + '</div>'
          + '<div class="rt">' + c.t + '</div></div>';
      } else {
        var sd = (S.halfs[c.i + '_a'] ? 'a' : (S.halfs[c.i + '_b'] ? 'b' : null));
        if (sd) {
          var pp = (sd === 'a') ? c.a : c.b;
          var thumbH = artBody(c, sd);
          h += '<div class="bcell half set-' + c.t + '" data-cid="' + c.i + '">'
            + '<div class="thumb">' + thumbH + '</div>'
            + '<div class="nm">' + esc(pp.n) + '</div>'
            + '<div class="rt">' + c.t + '</div>'
            + '<div class="halfBadge">半</div></div>';
        } else {
          h += '<div class="bcell locked" data-cid="' + c.i + '">'
            + '<div class="lockNo"><b>?</b><i>' + c.i.slice(1) + '</i></div></div>';
        }
      }
    });
    h += '</div>';
    h += pager(view.bkPg, pages, 'book');

    main.innerHTML = h;

    main.querySelectorAll('#bkg button').forEach(function (b) {
      b.addEventListener('click', function () { view.bkG = b.dataset.g; view.bkPg = 0; renderBook(); });
    });
    main.querySelectorAll('.bcell').forEach(function (b) {
      b.addEventListener('click', function () {
        var c = BYID[b.dataset.cid]; if (!c) return;
        if (S.fulls[c.i]) {
          sheet('<h3>' + cardLabel(c) + '</h3><div class="sub">' + c.t + ' · 已合璧</div>'
            + '<div class="stage">' + fullWrap(c) + '</div>'
            + '<button class="btn ghost" onclick="__close()">关闭</button>');
        } else {
          var sd = (S.halfs[c.i + '_a'] ? 'a' : (S.halfs[c.i + '_b'] ? 'b' : null));
          if (sd) {
            sheet('<h3>' + cardLabel(c) + '</h3><div class="sub">还差' + sideLabel(c, sd === 'a' ? 'b' : 'a') + '</div>'
              + '<div class="stage">' + halfWrap(c, sd) + '</div>'
              + '<p>这面在你手上，另一面在别人那儿。挂到换卡台，或者用交换码换回来。</p>'
              + '<button class="btn" onclick="__close()">去换卡台</button>'
              + '<button class="btn ghost" onclick="__close()">关闭</button>');
          } else {
            toast('这个台口还没开过');
          }
        }
      });
    });
    bindPager();
  }

  /* ---------- 存档码 ---------- */
  function exportSave() {
    var raw = JSON.stringify(S);
    var code = btoa(unescape(encodeURIComponent(raw)));
    sheet('<h3>存档码</h3>'
      + '<div class="code" style="max-height:170px;overflow:auto;font-size:12px">' + code + '</div>'
      + '<p>换机、清缓存前先复制存好，到新设备导入。</p>'
      + '<button class="btn" id="cp2">复制</button>'
      + '<button class="btn ghost" onclick="__close()">关闭</button>');
    $('#cp2').addEventListener('click', function () {
      copyText(code).then(function () { toast('已复制'); })
        .catch(function () { toast('复制失败，请长按选中'); });
    });
  }
  function importSave() {
    sheet('<h3>导入存档码</h3>'
      + '<textarea id="svIn" placeholder="粘贴存档码"></textarea>'
      + '<p>导入会覆盖本机进度，先导出备份。</p>'
      + '<button class="btn" id="svOk">导入</button>'
      + '<button class="btn ghost" onclick="__close()">取消</button>');
    $('#svOk').addEventListener('click', function () {
      try {
        var raw = decodeURIComponent(escape(atob($('#svIn').value.trim())));
        var d = JSON.parse(raw);
        if (!d || d.v !== 2) throw 0;
        d.pools = d.pools || {}; d.halfs = d.halfs || {};
        d.fulls = d.fulls || {}; d.offers = d.offers || {}; d.rr = d.rr || {};
        S = d; save(); closeSheet(); render(); toast('存档已导入');
      } catch (e) { toast('存档码无效'); }
    });
  }

  /* ---------- 每日 ---------- */
  (function daily() {
    var t = new Date();
    var key = t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate();
    if (S.day !== key) {
      S.day = key; S.cu += 10; save();
      setTimeout(function () { toast('签到 +10 杵'); }, 500);
    }
  })();

  /* ---------- 起手 ---------- */
  DANG_CLOUD.ping().then(function () { paintCloudBtn(); });
  render();
})();
