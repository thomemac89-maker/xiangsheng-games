/* 搭档江湖 · 玩法（v8）
   一包 25 张，1 杵。每一对搭档只能开到自己的一半，另一半必须找人换，两面都到手才算整卡。
   全服唯一一张「马三立·张庆森」，只在档上传过云存档的人里抽，抽走全服可见。
   开包舞台 / 卡包皮肤 / 卡面一律照旧站（shots/index.html）原样搬，不做二次设计。
*/
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var main = $('#main');
  var LS = 'DANG_HJ_V3';
  var SEED = 'dang-hebi-2026';

  var GROUP = { pair: '搭档', actor: '人物', work: '作品' };
  var PACK_SIZE = 25;      /* 一包 25 张 */
  var PACK_COST = 1;       /* 一包 1 杵 */
  var HALF_RATE = 0.1;     /* 这一对还没到手时，每包出其中一边的概率 */
  var LEGEND_RATE = 0.004; /* 全服唯一卡：每个包 0.4% 掷一次（还要有云存档、还要没被抽走） */
  var LEGEND_ID = 'p070';
  var CU_START = 20;
  var CU_SIGN = 8;
  var CU_FULL = 5;         /* 合璧一对 */
  var CU_MILE = 6;         /* 图鉴每满 50 张 */
  var MILE_STEP = 50;
  var TASK = { open: 5, offer: 1, swap: 1 };
  var TASK_CU = { open: 2, offer: 2, swap: 4 };
  var RETIRED = { p066: 1 };   /* 孙弢·薄浩文不是搭档，下架 */

  /* ---------- 索引 ---------- */
  for (var ri = CARDS.length - 1; ri >= 0; ri--) if (RETIRED[CARDS[ri].i]) CARDS.splice(ri, 1);
  var BYID = {}, GROUPS = { pair: [], actor: [], work: [] };
  CARDS.forEach(function (c) { BYID[c.i] = c; GROUPS[c.g].push(c); });
  var NORMAL = GROUPS.actor.concat(GROUPS.work);
  var PAIRS = GROUPS.pair;
  var PAIR_IDX = {};
  PAIRS.forEach(function (c, i) { PAIR_IDX[c.i] = i; });

  /* 卡包配色：旧站 PACKS 的 c1/c2 走法，这里按序轮排 */
  var TONES = [
    ['#b8281e', '#6e140f'], ['#1f5f66', '#0d3336'], ['#4a2a70', '#241436'],
    ['#a8721e', '#5a3a08'], ['#2d6b4a', '#123a26'], ['#8a2a44', '#4a1022'],
    ['#2b4a8a', '#122546'], ['#6b3a1a', '#33180a'], ['#7a2f6a', '#3d1236']
  ];
  function toneOf(cid) { return TONES[(PAIR_IDX[cid] || 0) % TONES.length]; }

  /* ---------- 存档 ---------- */
  var S = load();
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(LS) || 'null');
      if (d && (d.v === 3 || d.v === 2)) {
        d.v = 3;
        d.fulls = d.fulls || {}; d.halfs = d.halfs || {};
        d.offers = d.offers || {}; d.rr = d.rr || {}; d.pk = d.pk || {};
        d.dry = d.dry || {};
        d.dt = d.dt || {};
        d.log = d.log || [];
        d.cu = typeof d.cu === 'number' ? d.cu : CU_START;
        d.day = d.day || '';
        d.nf = d.nf || 0;
        d.ms = typeof d.ms === 'number' ? d.ms : 0;
        d.ann = d.ann || '';
        return d;
      }
    } catch (e) { }
    return {
      v: 3, cu: CU_START, fulls: {}, halfs: {}, offers: {}, rr: {}, pk: {},
      dry: {}, dt: {}, log: [], nf: 0, ms: 0, day: '', ann: ''
    };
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

  /* ---------- 卡面（旧站 .card-face 结构；一律普通卡 set-N，不出评级徽章） ---------- */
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
  function artHtml(c, side, cls) {
    return '<div class="card-art' + (cls ? ' ' + cls : '') + '" style="--opos:18%">' + artBody(c, side) + '</div>';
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
      return '<div class="dcard half tb only-' + side + ' set-N">'
        + '<div class="card-face">' + faceInner(c, side) + '</div>'
        + '<div class="hole ' + (side === 'b' ? 'bot' : 'top') + '"><span>另半在别人手上</span></div>'
        + '</div>';
    }
    return '<div class="dcard half lr only-' + side + ' set-N">'
      + '<div class="card-face">' + faceInner(c, side) + '</div>'
      + '<div class="hole"><span>另半在别人手上</span></div>'
      + '<div class="halfMark">半</div>'
      + '</div>';
  }
  function fullWrap(c) {
    if (c.s === 'lr') {
      return '<div class="dcard lr full duo set-N">'
        + '<div class="card-face solo">' + duoArtHtml(c) + duoInfoHtml(c) + '</div>'
        + '</div>';
    }
    return '<div class="dcard tb full set-N">'
      + '<div class="card-face">' + artHtml(c, 'b') + infoHtml(c, 'a') + '</div>'
      + '</div>';
  }

  /* 大卡：旧站 .card3d，正反两面、可拖动旋转、松手回正 */
  var CBACK = 'data:image/svg+xml;utf8,'
    + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 236 336">'
      + '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
      + '<stop offset="0" stop-color="#2e4055"/><stop offset="1" stop-color="#0f1722"/></linearGradient></defs>'
      + '<rect width="236" height="336" fill="url(#g)"/>'
      + '<rect x="12" y="12" width="212" height="312" fill="none" stroke="#d9b97a" stroke-opacity=".45"/>'
      + '<rect x="19" y="19" width="198" height="298" fill="none" stroke="#d9b97a" stroke-opacity=".22"/>'
      + '<text x="118" y="176" text-anchor="middle" font-family="KaiTi,serif" font-size="34" fill="#d9b97a" fill-opacity=".85" letter-spacing="8">搭档江湖</text>'
      + '</svg>');

  function bigCard(c, side) {
    var front, half = false;
    if (c.g === 'pair' && side) { front = faceInner(c, side); half = true; }
    else if (c.g === 'pair') { front = duoArtHtml(c) + duoInfoHtml(c); }
    else { front = artHtml(c, 'b') + infoHtml(c, 'a'); }
    var hole = '';
    if (half) {
      var vert = (c.s === 'tb');
      hole = '<div class="hole ' + (vert ? 'v' : 'h') + ' ' + (side === 'b' ? 's1' : 's2') + '"><span>另半在别人手上</span></div>';
    }
    return '<div class="card3d' + (half ? ' is-half' : '') + '" data-flip="1">'
      + '<div class="card-face tex-gloss">' + front + '</div>'
      + '<div class="card-back">'
      + '<img src="' + CBACK + '" alt="">'
      + '<div class="bkTag">搭档江湖 · 点卡翻转</div></div>'
      + hole
      + '</div>';
  }
  function bindCardSpin(el, base) {
    if (!el || el.__spin) return;
    var ry = base || 0, rx = 0, dragging = false, moved = false, sx = 0, sy = 0, ry0 = 0, rx0 = 0;
    var apply = function () {
      el.style.setProperty('--ry', ry + 'deg');
      el.style.setProperty('--rx', rx + 'deg');
    };
    /* 初始不写内联 --ry：.card3d 默认 180（背面起手），.flip 类负责翻到正面。
       一旦拖动过才用内联变量接管，否则内联会盖住 .flip。 */
    el.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button !== 0) return;
      try { el.style.transition = 'none'; } catch (x) { }
      clearTimeout(el.__snapT);
      var cur = parseFloat(getComputedStyle(el).getPropertyValue('--ry'));
      var curx = parseFloat(getComputedStyle(el).getPropertyValue('--rx'));
      if (!isNaN(cur)) ry = cur;
      if (!isNaN(curx)) rx = curx;
      dragging = true; moved = false; sx = e.clientX; sy = e.clientY; ry0 = ry; rx0 = rx;
      try { el.setPointerCapture(e.pointerId); } catch (x) { }
    });
    el.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
      ry = ry0 + dx * 0.85;
      rx = Math.max(-34, Math.min(34, rx0 - dy * 0.22));
      apply();
    });
    var end = function (e) {
      if (!dragging) return;
      dragging = false;
      try { el.releasePointerCapture(e.pointerId); } catch (x) { }
      if (moved) {
        ry = Math.round(ry / 180) * 180; rx = 0;
        try { el.style.transition = 'transform .4s cubic-bezier(.2,.85,.25,1)'; } catch (x) { }
        apply();
        clearTimeout(el.__snapT);
        el.__snapT = setTimeout(function () { try { el.style.transition = ''; } catch (x) { } }, 450);
      }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('click', function (e) {
      if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; return; }
      /* 翻面：拖动过之后内联变量生效，必须由这里改，不能再靠 .flip 类 */
      var cur = parseFloat(el.style.getPropertyValue('--ry'));
      if (isNaN(cur)) cur = parseFloat(getComputedStyle(el).getPropertyValue('--ry'));
      if (isNaN(cur)) cur = 180;
      ry = Math.round((cur + 180) / 180) * 180;
      rx = 0;
      try { el.style.transition = 'transform .62s cubic-bezier(.22,.8,.28,1)'; } catch (x) { }
      apply();
      clearTimeout(el.__snapT);
      el.__snapT = setTimeout(function () { try { el.style.transition = ''; } catch (x) { } }, 650);
    }, true);
    el.__spin = true;
  }

  function cardLabel(c) {
    if (c.g === 'pair') return c.a.n + ' · ' + c.b.n;
    return c.a.n;
  }
  function sideLabel(c, side) {
    if (c.s === 'tb') return side === 'b' ? '上半' : '下半';
    return side === 'a' ? '左半' : '右半';
  }

  /* ---------- 交换码：DP-<卡号>-<面>-<持码人标记>-<签名> ----------
     带对方标记是为了「不能自己换自己」：你自己生成的两面，标记都是你自己的，输入会被拒。
     这仍是信任制（离线没法验证对方真握着那一面），只防手滑，不防存心。 */
  function uidTag() {
    var u = String(DANG_CLOUD.uid || 'guest');
    return u.slice(-6).toUpperCase();
  }
  function sig(cid, side, tag) {
    var s = SEED + '|' + cid + '|' + side + '|' + tag, h = 5381, i;
    for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) & 0x7fffffff;
    return ('000' + h.toString(36)).slice(-5).toUpperCase();
  }
  function makeCode(cid, side) {
    var tag = uidTag();
    return 'DP-' + cid.toUpperCase() + '-' + side.toUpperCase() + '-' + tag + '-' + sig(cid, side, tag);
  }
  function parseCode(t) {
    var m = String(t || '').toUpperCase().replace(/\s+/g, '')
      .match(/DP-([PAW]\d{3})-([AB])-([0-9A-Z]{4,8})-([0-9A-Z]{5})/);
    if (!m) return null;
    var cid = m[1].toLowerCase(), side = m[2].toLowerCase(), tag = m[3];
    if (!BYID[cid]) return null;
    if (sig(cid, side, tag) !== m[4]) return null;
    return { cid: cid, side: side, tag: tag };
  }

  /* ---------- 全服唯一卡：本机看到的那一条播报 ---------- */
  var LEGEND = null;      /* {uid, nick, at} 被人抽走时才有 */

  /* ---------- 杵 ---------- */
  function today() { return new Date().toISOString().slice(0, 10); }
  function ensureDay() {
    var t = today();
    if (!S.dt || S.dt.d !== t) S.dt = { d: t, open: 0, offer: 0, swap: 0, got: {} };
    S.dt.got = S.dt.got || {};
    return S.dt;
  }
  function logCu(n, why) {
    S.log = S.log || [];
    S.log.unshift({ t: Date.now(), n: n, w: why });
    if (S.log.length > 12) S.log.length = 12;
  }
  function addCu(n, why) {
    S.cu = Math.max(0, S.cu + n);
    logCu(n, why || '');
    save();
    if (why) toast(why + '　+' + n + ' 杵');
    var el = $('#cuNum'); if (el) el.textContent = S.cu;
  }
  function spendCu(n, why) {
    if (S.cu < n) return false;
    S.cu -= n; logCu(-n, why || '');
    save();
    var el = $('#cuNum'); if (el) el.textContent = S.cu;
    return true;
  }
  /* 每日任务：开包 / 挂单 / 换成一单，各给一点杵 */
  function taskStep(k, n) {
    var d = ensureDay();
    d[k] = (d[k] || 0) + (n || 1);
    if (d[k] >= TASK[k] && !d.got[k]) {
      d.got[k] = 1;
      S.cu += TASK_CU[k];
      logCu(TASK_CU[k], '任务完成');
      setTimeout(function () { toast('今日任务完成　+' + TASK_CU[k] + ' 杵'); }, 1200);
    }
    save();
  }

  /* 半边一变就同步到云：只同步「谁持有什么面」，大厅配对要靠它校验 */
  function syncCloud() {
    if (!DANG_CLOUD.isOn()) return;
    var halfs = {};
    Object.keys(S.halfs).forEach(function (k) { halfs[k] = 1; });
    DANG_CLOUD.sync(halfs);
  }
  /* 服务端已合璧、但本地没有的（多半是别人换走了你的挂单）：补记整卡 + 合璧奖励 */
  function syncDone() {
    if (!DANG_CLOUD.isOn()) return;
    DANG_CLOUD.mine().then(function (r) {
      if (!r || !r.ok || !r.done) return;
      var gain = 0;
      r.done.forEach(function (x) {
        if (!x || !x.cid || !BYID[x.cid]) return;
        if (S.fulls[x.cid]) return;
        S.fulls[x.cid] = 1;
        delete S.halfs[x.cid + '_a']; delete S.halfs[x.cid + '_b'];
        delete S.offers[x.cid];
        gain++;
      });
      if (gain) {
        S.cu += CU_FULL * gain;
        logCu(CU_FULL * gain, '合璧 ×' + gain);
        taskStep('swap', gain);
        save(); render();
        toast('有 ' + gain + ' 对成交了　+' + (CU_FULL * gain) + ' 杵');
      }
    });
  }

  /* ---------- 视图 ---------- */
  var view = { tab: 'pack', q: '' };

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
  function renderPacks() {
    var full = 0, held = 0;
    PAIRS.forEach(function (c) {
      var st = pairState(c.i);
      if (st === 'full') full++;
      if (st === 'half') held++;
    });
    var d = ensureDay();
    var h = '';

    /* 全服唯一卡：一条常驻播报 */
    var lc = BYID[LEGEND_ID];
    var gotIt = lc && hasFull(LEGEND_ID);
    h += '<div class="legendBar" id="legendBar">'
      + '<div class="li">★</div><div class="lf"><b>全服唯一 · ' + (lc ? esc(lc.a.n + '·' + lc.b.n) : '马三立·张庆森') + '</b>'
      + '<span>' + (gotIt ? '已经在你的册子里了' : (LEGEND
        ? esc(LEGEND.nick || '某人') + ' 抽到了 · 全服就这一张'
        : '还没人抽到 · 只有上传过云存档的人才够格'))
      + '</span></div><div class="lb">' + (gotIt ? '在手' : (LEGEND ? '已归人' : '待有缘')) + '</div></div>';

    h += '<p class="hint">一包 <b>25 张</b>，<b>1 杵</b>。每一对搭档，你自己只能开到<b>其中一边</b>；'
      + '另一边必须找人换——<b>不换，永远凑不齐</b>。</p>';

    h += '<div class="sec"><h2>今日</h2><span>任务做完回一点杵</span></div>'
      + '<div class="taskBox">'
      + taskRow('open', '开 ' + TASK.open + ' 包', d.open || 0)
      + taskRow('offer', '挂 ' + TASK.offer + ' 单到换卡台', d.offer || 0)
      + taskRow('swap', '换成一单（或合璧一次）', d.swap || 0)
      + '</div>';

    h += '<div class="sec"><h2>卡包</h2><span>搭档整卡 ' + full + '/' + PAIRS.length
      + '　半边 ' + held + '</span></div>';
    h += '<div class="packRail">';

    PAIRS.forEach(function (c) {
      var st = pairState(c.i), tag = '', t = toneOf(c.i);
      var disabled = false, btn = '', sub = '25 张：普通卡 + 这两人之一的一边';
      if (c.legend) sub = '25 张普通卡 · 全服唯一那张也藏在这一包里';
      if (st === 'full') {
        tag = '<span class="qchip qDone">已合璧</span>';
        disabled = true; btn = '已合璧';
        sub = '整卡在手，这一对不用再开了';
      } else if (st === 'half') {
        tag = '<span class="qchip qHold">已有' + sideLabel(c, halfSideOf(c.i)) + '</span>';
        disabled = true; btn = '去换另一边';
        sub = '你已经拿到这一边，另一边只能找人换';
      } else if (c.legend && LEGEND) {
        tag = '<span class="qchip qHold">已归 ' + esc(LEGEND.nick || '某人') + '</span>';
        disabled = true; btn = '已归他人';
        sub = '全服就这一张，已经被人抽走了';
      }
      if (!disabled) btn = '开包 ' + PACK_COST + ' 杵';
      h += '<div class="packCard" data-pk="' + c.i + '">'
        + '<div class="pv" style="--c1:' + t[0] + ';--c2:' + t[1] + '">'
        + '<div class="pv-top"></div><div class="pv-seal">' + (c.legend ? '★' : esc(c.a.n.slice(0, 1))) + '</div>'
        + '<div class="pv-foil"></div></div>'
        + '<div class="packInfo">'
        + '<div class="packName">' + esc(c.a.n) + ' · ' + esc(c.b.n) + '</div>'
        + '<div class="packSub">' + esc(sub) + '</div>'
        + '<div class="qchips">' + tag
        + '<span class="qchip qT">普通卡 ×' + NORMAL.length + '</span>'
        + (c.legend ? '<span class="qchip qSSR">全服唯一</span>' : '<span class="qchip qSSR">出半边 ' + Math.round(HALF_RATE * 100) + '%</span>')
        + '</div>'
        + '<div class="packMeta">已开 ' + (S.pk[c.i] || 0) + ' 包</div>'
        + '</div>'
        + '<div class="pbtnWrap"><button class="pbtn open" data-open="' + c.i + '"'
        + (disabled ? ' disabled style="filter:grayscale(.7);opacity:.62"' : '') + '>' + btn + '</button></div>'
        + '</div>';
    });
    h += '</div>';
    main.innerHTML = h;

    main.querySelectorAll('[data-open]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (b.disabled) return;
        openFlow(b.dataset.open);
      });
    });
    main.querySelectorAll('[data-pk]').forEach(function (el) {
      el.addEventListener('click', function () { peekPair(el.dataset.pk); });
    });
    var lgb = $('#legendBar');
    if (lgb) lgb.addEventListener('click', function () { showCard(LEGEND_ID); });
  }

  function taskRow(k, label, n) {
    var done = (ensureDay().got || {})[k];
    return '<div class="tk' + (done ? ' done' : '') + '">'
      + '<div class="td">' + (done ? '✓' : '') + '</div>'
      + '<div class="tt">' + esc(label) + '　' + Math.min(n, TASK[k]) + '/' + TASK[k] + '</div>'
      + '<div class="tg">+' + TASK_CU[k] + ' 杵</div></div>';
  }

  function peekPair(cid) {
    var c = BYID[cid], st = pairState(cid);
    var html = '<h3>' + esc(c.a.n) + ' · ' + esc(c.b.n) + '</h3>'
      + '<div class="sub">' + esc(c.d || '搭档合集卡') + '</div>'
      + '<div class="stage">' + (st === 'full' ? fullWrap(c) : halfWrap(c, halfSideOf(cid) || 'a')) + '</div>';
    if (st === 'full') html += '<p>已经合璧，整卡在手。</p>';
    else if (st === 'half') {
      var sd = halfSideOf(cid);
      html += '<p>你手上是<b>' + sideLabel(c, sd) + '</b>。这一对的另一半<b>你自己开不出来</b>，'
        + '只能挂到换卡台等人换，或者把交换码发给朋友。</p>';
    } else {
      html += '<p>这一对，你自己<b>只能开到一边</b>。每包有 <b>' + Math.round(HALF_RATE * 100)
        + '%</b> 概率掉出其中一边，另一边只能找人换——<b>不换就凑不齐</b>。</p>';
      if (c.legend) html += '<p>这张是全服唯一的一张，<b>只有上传过云存档的人</b>才抽得到。</p>';
    }
    if (st === 'none') {
      html += '<button class="btn" data-buy="' + cid + '">开包 · ' + PACK_COST + ' 杵</button>';
    }
    html += '<button class="btn ghost" onclick="__close()">关上</button>';
    sheet(html);
    var b = document.querySelector('#mask [data-buy]');
    if (b) b.addEventListener('click', function () { closeSheet(); openFlow(cid); });
  }

  /* ---------- 抽普通卡 ---------- */
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function pickNormals(n) {
    var pool = [], got = [], i;
    for (i = 0; i < NORMAL.length; i++) (hasFull(NORMAL[i].i) ? got : pool).push(NORMAL[i]);
    var p = shuffle(pool.slice()), out = [];
    while (out.length < n && p.length) out.push(p.pop());
    while (out.length < n) {
      if (got.length) out.push(got[(Math.random() * got.length) | 0]);
      else out.push(NORMAL[(Math.random() * NORMAL.length) | 0]);
    }
    return out;
  }

  /* ---------- 开包舞台（旧站 PLASTIC PACK 原样移植） ---------- */
  var tearCtl = null, opening = false;

  function hexRgb(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function setPackSkin(pk, t) {
    var a = hexRgb(t[0]), b = hexRgb(t[1]);
    pk.style.setProperty('--ink-1', a.join(','));
    pk.style.setProperty('--ink-2', b.join(','));
    pk.style.setProperty('--ink-3', b.map(function (v) { return Math.round(v * 0.5); }).join(','));
  }

  /* 拖拽撕开 + 高光跟随：IDLE→ARMED→DRAGGING→SETTLE */
  function makeTear(pk, onDone) {
    var st = 'idle', sy = 0, tear = 0, twRaf = 0, peRaf = 0, pnd = null, closed = false;
    if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) pk.classList.add('p-lite');
    function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
    function setTear(v) { tear = clamp(v, 0, 1); pk.style.setProperty('--tear', tear.toFixed(3)); }
    function stopTween() { if (twRaf) { cancelAnimationFrame(twRaf); twRaf = 0; } }
    function tween(to, dur, done) {
      stopTween();
      var from = tear, t0 = performance.now();
      var step = function (t) {
        var k = clamp((t - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
        setTear(from + (to - from) * e);
        if (k < 1) twRaf = requestAnimationFrame(step);
        else { twRaf = 0; if (done) done(); }
      };
      twRaf = requestAnimationFrame(step);
    }
    function trackPointer(ev) {
      pnd = ev;
      if (peRaf) return;
      peRaf = requestAnimationFrame(function () {
        peRaf = 0;
        if (!pnd || closed) return;
        var r = pk.getBoundingClientRect();
        if (!r.width) return;
        var px = clamp((pnd.clientX - r.left) / r.width, 0, 1);
        var py = clamp((pnd.clientY - r.top) / r.height, 0, 1);
        pk.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        pk.style.setProperty('--my', (py * 100).toFixed(1) + '%');
        pk.style.setProperty('--tilt-y', ((px - .5) * 7).toFixed(2) + 'deg');
        pk.style.setProperty('--tilt-x', ((.5 - py) * 5).toFixed(2) + 'deg');
      });
    }
    pk.addEventListener('pointerdown', function (e) {
      if (closed) return;
      stopTween();
      try { pk.setPointerCapture(e.pointerId); } catch (x) { }
      pk.classList.add('p-grab');
      st = 'armed'; sy = e.clientY;
      trackPointer(e);
    });
    pk.addEventListener('pointermove', function (e) {
      if (closed) return;
      trackPointer(e);
      if (st === 'idle') return;
      var dy = sy - e.clientY;
      if (st === 'armed' && dy > 10) st = 'drag';
      if (st === 'drag') {
        var eased = 140 * (1 - Math.exp(-Math.max(0, dy) / 90));
        setTear(Math.max(tear, eased / 140));
      }
    });
    var up = function () {
      if (closed) return;
      pk.classList.remove('p-grab');
      if (st === 'drag') {
        st = 'idle';
        if (tear >= .42) {
          closed = true;
          tween(1, 420, function () { onDone('tear'); });
        } else tween(0, 300);
        return;
      }
      st = 'idle';
      closed = true;
      onDone('tap');
    };
    pk.addEventListener('pointerup', up);
    pk.addEventListener('pointercancel', function () {
      pk.classList.remove('p-grab'); st = 'idle'; tween(0, 300);
    });
    function tap() {
      if (closed) return;
      closed = true; st = 'idle';
      onDone('tap');
    }
    pk.addEventListener('click', tap);
    return {
      close: function () { closed = true; stopTween(); if (peRaf) cancelAnimationFrame(peRaf); },
      reset: function () { stopTween(); st = 'idle'; setTear(0); },
      tap: tap
    };
  }

  function stageHtml(c) {
    var seal = c.legend ? ('★ ' + esc(c.a.n) + ' · ' + esc(c.b.n))
      : (esc(c.a.n) + ' · ' + esc(c.b.n));
    return '<button class="opClose" id="opClose">×</button>'
      + '<div class="halo"></div><div class="orbit"><i></i></div><div class="orbit second"><i></i></div>'
      + '<div class="packShadow"></div>'
      + '<div class="p-wrap"><div class="p-pack" id="pack3d">'
      + '<div class="p-inside"></div><div class="p-film"></div><div class="p-orange"></div>'
      + '<div class="p-pattern"></div><div class="p-crease"></div><div class="p-streak"></div>'
      + '<div class="p-rim"></div><div class="p-tear"></div>'
      + '<div class="p-crimp top"></div><div class="p-crimp bottom"></div>'
      + '<div class="p-seal wide"><span>' + seal + '</span></div>'
      + '</div></div>'
      + '<div class="opHint" id="opHint">按住卡包 · 向上撕开</div>';
  }

  function openFlow(cid) {
    if (opening) return;
    var c = BYID[cid];
    if (!c) return;
    if (pairState(cid) === 'full') { toast('这一对已经合璧了'); return; }
    if (pairState(cid) === 'half') { toast('你已经有一边，另一边只能找人换'); return; }
    if (S.cu < PACK_COST) { toast('杵不够了，去「更多」看看今天的任务'); return; }

    var mask = $('#openMask');
    mask.innerHTML = stageHtml(c);
    mask.classList.add('on');
    opening = true;

    var pk = $('#pack3d');
    setPackSkin(pk, toneOf(cid));

    if (tearCtl && tearCtl.close) tearCtl.close();
    tearCtl = makeTear(pk, function (how) {
      if (how === 'tap') {
        pk.style.animation = 'packout .5s cubic-bezier(.5,0,.9,.4) both';
        setTimeout(function () { doReveal(cid, mask); }, 460);
      } else {
        pk.style.animation = 'packout .34s ease-out both';
        setTimeout(function () { doReveal(cid, mask); }, 300);
      }
    });

    $('#opHint').addEventListener('click', function () {
      if (tearCtl) tearCtl.tap();
    });

    $('#opClose').addEventListener('click', function () {
      tearCtl && tearCtl.close();
      mask.classList.remove('on'); mask.innerHTML = ''; opening = false;
      render();
    });
  }

  function doReveal(cid, mask) {
    var c = BYID[cid];
    /* 扣杵：撕开才算数 */
    if (!spendCu(PACK_COST, '开包 · ' + cardLabel(c))) {
      mask.classList.remove('on'); mask.innerHTML = ''; opening = false; render();
      toast('杵不够了'); return;
    }
    S.pk[cid] = (S.pk[cid] || 0) + 1;
    taskStep('open', 1);

    /* 这一对还没到手：这一包可能掉出其中一边（只给一边） */
    var half = null;
    if (!c.legend && pairState(cid) === 'none' && Math.random() < HALF_RATE) {
      half = { cid: cid, side: Math.random() < 0.5 ? 'a' : 'b' };
    }

    /* 全服唯一：每个包都掷一次，专属包概率更高 */
    var tryLg = !hasFull(LEGEND_ID) && !LEGEND
      && Math.random() < (c.legend ? LEGEND_RATE * 6 : LEGEND_RATE);

    save();
    if (tryLg) { legendTry(function () { settlePair(cid, half, mask); }); return; }
    settlePair(cid, half, mask);
  }

  /* 全服唯一卡：服务端判定「有没有云存档」+「有没有被人抽走」 */
  function legendTry(done) {
    if (!DANG_CLOUD.isOn()) { done(); return; }
    if (!S.sv) { toast('这张要有云存档才够格 · 去「更多」上传'); done(); return; }
    DANG_CLOUD.legend().then(function (r) {
      if (r && r.ok && r.taken) {
        S.fulls[LEGEND_ID] = 1;
        LEGEND = { nick: DANG_CLOUD.nick, uid: DANG_CLOUD.uid, at: Date.now() };
        save(); syncCloud();
        legendWin($('#openMask')); return;
      }
      if (r && r.holder) LEGEND = r.holder;
      if (r && r.code === 'nosave') { S.sv = 0; save(); toast('要先上传云存档'); }
      done();
    });
  }

  function legendWin(mask) {
    var c = BYID[LEGEND_ID];
    hiFeedback(['#ffd76a', '#fff8d0']);
    mask.innerHTML = '<div class="opResult on" style="justify-content:center">'
      + '<div class="opResultTitle">全 服 独 一 份</div>'
      + '<div class="card-stage"><div class="bigCardWrap" id="lgW"></div></div>'
      + '<div class="opHalfTip" style="color:#ffe4a2">'
      + '这一张，全服只出一次。抽到的是 <b style="color:#ffd76a">' + esc(DANG_CLOUD.nick) + '</b>，'
      + '全服播报已经发出去了。</div>'
      + '<div class="opActions"><button class="btnGold" id="lgOk">收 好</button></div></div>';
    var w = $('#lgW');
    if (w && c) {
      w.innerHTML = bigCard(c, null);
      var cd = w.querySelector('.card3d');
      if (cd) {
        bindCardSpin(cd, 180);
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { cd.classList.add('flip'); });
        });
      }
    }
    $('#lgOk').addEventListener('click', function () {
      mask.classList.remove('on'); mask.innerHTML = ''; opening = false; render();
    });
  }

  function settlePair(cid, half, mask) {
    var c = BYID[cid];
    var list = pickNormals(PACK_SIZE - (half ? 1 : 0));
    if (half) list.unshift({ i: half.cid, half: half.side });
    list.forEach(function (x) {
      if (x.half) { S.halfs[x.i + '_' + x.half] = 1; return; }
      S.fulls[x.i] = 1;
    });
    checkMilestone();
    save(); render();

    var lead = null;
    if (half && BYID[half.cid]) lead = { c: BYID[half.cid], side: half.side };
    else lead = pickLead(list);

    if (half) {
      hiFeedback(['#ffb53a', '#fff2b8']);
      syncCloud();
    }

    renderResult(mask, {
      list: list, lead: lead, half: !!half,
      title: half ? '出 半 边 了' : '开 包 · 25 张',
      note: half ? ('这张是 <b>' + esc(cardLabel(BYID[half.cid])) + '</b> 的'
        + sideLabel(BYID[half.cid], half.side)
        + '。另一半你自己开不出来，<br>去换卡台挂单，或把交换码发给持另一边的人') : '',
      again: half ? '去换卡台' : '再开一包',
      onAgain: half
        ? function () { closeResult(); view.tab = 'swap'; render(); }
        : function () { openFlow(cid); }
    });
  }

  /* 大卡优先出有照片的，避免第一眼是空名帖 */
  function hasPic(c) {
    if (!c) return false;
    if (c.a && PHOTOS[c.a.n]) return true;
    if (c.b && PHOTOS[c.b.n]) return true;
    if (c.u && PHOTOS[c.u]) return true;
    if (c.a && c.a.p && PHOTOS[c.a.p]) return true;
    return false;
  }
  function pickLead(list) {
    var i, c;
    for (i = 0; i < list.length; i++) {
      if (list[i].half) continue;
      c = BYID[list[i].i];
      if (hasPic(c)) return { c: c };
    }
    for (i = 0; i < list.length; i++) {
      if (list[i].half) continue;
      c = BYID[list[i].i];
      if (c) return { c: c };
    }
    return null;
  }

  function checkMilestone() {
    var got = 0;
    CARDS.forEach(function (c) { if (S.fulls[c.i] || halfSideOf(c.i)) got++; });
    while (got >= (S.ms + 1) * MILE_STEP) {
      S.ms += 1; S.cu += CU_MILE;
      logCu(CU_MILE, '图鉴满 ' + (S.ms * MILE_STEP) + ' 张');
      setTimeout(function () { toast('图鉴满 ' + (S.ms * MILE_STEP) + ' 张　+' + CU_MILE + ' 杵'); }, 1400);
    }
  }

  function closeResult() {
    var mask = $('#openMask');
    if (!mask) return;
    mask.classList.remove('on'); mask.innerHTML = ''; opening = false;
    render();
  }

  function renderResult(mask, o) {
    var h = '<button class="opClose" id="opClose2">×</button>'
      + '<div class="opResult on">'
      + '<div class="opResultTitle" id="opResTitle">' + o.title + '</div>'
      + '<div class="card-stage' + (o.half ? ' set-ZR' : ' set-N') + ' is-revealing" id="cardStage">'
      + '<div class="rays"></div><div class="bigCardWrap" id="bigW"></div></div>';
    if (o.note) h += '<div class="opHalfTip">' + o.note + '</div>';
    h += '<div class="opActions">'
      + '<button class="btnGray" id="opAll">看全部 25 张</button>'
      + '<button class="btnGold" id="opAgain">' + o.again + '</button></div>'
      + '<div class="gridWrap" id="gridWrap"></div></div>';
    mask.innerHTML = h;

    var w = $('#bigW');
    if (o.lead) {
      w.innerHTML = bigCard(o.lead.c, o.lead.side);
      var cd = w.querySelector('.card3d');
      bindCardSpin(cd, 180);
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { if (cd) cd.classList.add('flip'); });
      });
    }
    setTimeout(function () {
      var st = $('#cardStage'); if (st) st.classList.remove('is-revealing');
    }, 900);

    $('#opAll').addEventListener('click', function () {
      var gw = $('#gridWrap');
      if (!gw.innerHTML) {
        var g = '<div class="tenGrid">';
        o.list.forEach(function (x, i) {
          var cc = BYID[x.i];
          if (!cc) return;
          var key = x.half ? (cc.a.p || cc.a.n)
            : ((cc.a.p && PHOTOS[cc.a.p]) ? cc.a.p : (PHOTOS[cc.a.n] ? cc.a.n : (cc.u || '')));
          g += '<div class="tenCell' + (x.half ? ' set-ZR hi' : ' set-N') + '"'
            + ' style="animation-delay:' + (Math.min(i * 0.035, 0.42)).toFixed(3) + 's">'
            + '<div class="tpic">'
            + (PHOTOS[key] ? '<img src="' + PHOTOS[key] + '" alt="" loading="lazy">'
              : '<div class="art-none sm"><div class="seal">' + esc(String(cc.a.n || '？').slice(0, 1)) + '</div></div>')
            + (x.half ? '<div class="tnew">半</div>' : '')
            + '</div><div class="tname2">' + esc(x.half ? cardLabel(cc) : cc.a.n) + '</div></div>';
        });
        g += '</div>';
        gw.innerHTML = g;
      }
      var on = gw.classList.toggle('on');
      $('#opAll').textContent = on ? '收起' : '看全部 25 张';
      var st = $('#cardStage');
      if (st) st.style.display = on ? 'none' : '';
      var tip = mask.querySelector('.opHalfTip');
      if (tip) tip.style.display = on ? 'none' : '';
    });
    $('#opAgain').addEventListener('click', function () {
      mask.classList.remove('on'); mask.innerHTML = ''; opening = false; render();
      setTimeout(o.onAgain, 70);
    });
    $('#opClose2').addEventListener('click', function () {
      mask.classList.remove('on'); mask.innerHTML = ''; opening = false;
      render(); syncCloud();
    });
  }

  function hiFeedback(g) {
    var f = $('#flash');
    if (!f) return;
    f.style.setProperty('--glow', g[0]);
    f.style.setProperty('--glow2', g[1]);
    f.classList.remove('go', 'hi', 'mid', 'soft');
    void f.offsetWidth;
    f.classList.add('hi');
    burst(g[0]);
    var mk = $('#openMask');
    if (mk) {
      mk.classList.add('boom');
      setTimeout(function () { mk.classList.remove('boom'); }, 600);
    }
  }
  function burst(color) {
    var el = document.createElement('div');
    el.className = 'burstRing';
    el.style.setProperty('--bc', color);
    el.innerHTML = '<i></i><i></i><i></i>';
    document.body.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1700);
  }

  /* ---------- 半卡页 ---------- */
  function renderHalf() {
    var keys = Object.keys(S.halfs);
    var h = '<p class="hint">手上的半边。挂到换卡台等人来换，或者生成<b>交换码</b>直接发给朋友；'
      + '也可以花 1 杵<b>重撕</b>，重新随机这一对的一边（每对最多 3 次，不保证换到另一边）。</p>';
    if (!keys.length) {
      h += '<div class="empty">还没有半边<br>去开卡包碰碰运气</div>';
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
      + '<p>把这一串发给持<b>另一边</b>的人。他输入你的码，你输入他的码，两人各自合璧。'
      + '码里带着各自的标记，<b>自己的码换不了自己</b>。</p>'
      + '<button class="btn" id="cpBtn">复制</button>'
      + '<button class="btn ghost" onclick="__close()">关上</button>');
    $('#cpBtn').addEventListener('click', function () {
      copyText(code).then(function () { toast('复制好了'); });
    });
  }

  function rerollHalf(cid) {
    var c = BYID[cid]; if (!c) return;
    if (hasFull(cid)) { toast('这一对已经合璧了'); return; }
    var cur = halfSideOf(cid);
    if (!cur) { toast('手上没有这一对的半边'); return; }
    if (S.offers[cid]) { toast('这一对还挂在换卡台上，先撤单'); return; }
    var n = S.rr[cid] || 0;
    if (n >= 3) { toast('这一对重撕过 3 次了，去换卡台找人换'); return; }
    if (!spendCu(1, '重撕')) { toast('杵不够了'); return; }
    S.rr[cid] = n + 1;
    delete S.halfs[cid + '_a']; delete S.halfs[cid + '_b'];
    var side = Math.random() < 0.5 ? 'a' : 'b';
    S.halfs[cid + '_' + side] = 1;
    save(); render(); syncCloud();
    toast(side === cur ? '还是' + sideLabel(c, side) + '，白撕一次' : '重撕成' + sideLabel(c, side));
  }

  /* ---------- 挂单 / 换卡台 ---------- */
  function onOffer(cid, side) {
    var c = BYID[cid];
    function accepted(matched, nick) {
      S.offers[cid] = side; save();
      taskStep('offer', 1);
      if (matched) {
        delete S.halfs[cid + '_a']; delete S.halfs[cid + '_b'];
        delete S.offers[cid];
        S.fulls[cid] = 1;
        addCu(CU_FULL, '合璧');
        taskStep('swap', 1);
        save(); syncCloud(); render();
        sheet('<h3>合璧了</h3><div class="sub">对方也在等这一张</div>'
          + '<div class="stage">' + fullWrap(c) + '</div>'
          + '<p>和 <b>' + esc(nick || '某人') + '</b> 换成了整卡。<b>搭档卡 +1</b></p>'
          + '<button class="btn" onclick="__close()">收好</button>');
      } else {
        render();
        toast('挂上了，等人来换');
      }
    }
    if (DANG_CLOUD.isOn()) {
      DANG_CLOUD.offer(cid, side).then(function (r) {
        if (r && r.ok) accepted(r.matched, r.other_nick);
        else if (r && r.code === 'off') { S.offers[cid] = side; save(); render(); toast('云端不可用，先本地挂单'); }
        else toast('挂单失败：' + ((r && r.code) || '网络'));
      });
    } else {
      S.offers[cid] = side; save(); taskStep('offer', 1); render();
      toast('已本地挂单（云端不通时只能靠交换码）');
    }
  }

  function renderSwap() {
    var h = '<p class="hint">换卡台是全服的：<b>你握着这一边，他握着那一边</b>，谁点一下「换」，两人同时合璧。'
      + '找不到人，就用下面的<b>交换码</b>手抄互换。</p>';
    h += '<div class="sec"><h2>台上挂着的</h2><span id="swapCnt">—</span></div>'
      + '<div class="plist" id="boardList"><div class="empty">读取中…</div></div>'
      + '<div class="row" style="margin:12px 0"><button class="btn ghost" id="refreshBoard">刷新</button></div>';
    h += '<div class="sec"><h2>我的挂单</h2><span id="myCnt">—</span></div>'
      + '<div class="plist" id="myList"><div class="empty">没有挂单</div></div>';
    h += '<div class="sec"><h2>交换码</h2><span>离线互换</span></div>'
      + '<textarea id="codeIn" placeholder="粘贴对方的交换码，例如 DP-P005-A-AB12CD-XXXXX"></textarea>'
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
      S.fulls[cid] = 1;
      addCu(CU_FULL, '合璧');
      taskStep('swap', 1);
      save(); syncCloud(); render();
      sheet('<h3>合璧了</h3><div class="stage">' + fullWrap(c) + '</div>'
        + '<p>和 <b>' + esc(r.other_nick || '某人') + '</b> 成交，<b>搭档卡 +1</b></p>'
        + '<button class="btn" onclick="__close()">收好</button>');
    });
  }
  function redeemCode(p) {
    var c = BYID[p.cid];
    if (S.fulls[p.cid]) { toast('这一对你已经合璧了'); return; }
    if (p.tag === uidTag()) { toast('这是你自己生成的码，得用对方那一串'); return; }
    var mine = halfSideOf(p.cid);
    if (!mine) { toast('你没有这一对的另一边，换不了'); return; }
    if (mine === p.side) { toast('这是你自己那一面'); return; }
    S.fulls[p.cid] = 1;
    delete S.halfs[p.cid + '_a']; delete S.halfs[p.cid + '_b']; delete S.offers[p.cid];
    addCu(CU_FULL, '合璧');
    taskStep('swap', 1);
    save(); syncCloud(); render();
    sheet('<h3>合璧了</h3><div class="stage">' + fullWrap(c) + '</div>'
      + '<p>用对面的 <b>' + sideLabel(c, p.side) + '</b> 补上了你缺的那半，<b>搭档卡 +1</b></p>'
      + '<p style="font-size:11px;color:#8fa0ae">交换码互换的整卡进图鉴，<b>不计入榜单</b>；'
      + '要上榜，走换卡台成交。</p>'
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
    var todayS = today();
    var signed = S.day === todayS;
    var gotN = 0;
    CARDS.forEach(function (c) { if (S.fulls[c.i] || halfSideOf(c.i)) gotN++; });
    var d = ensureDay();    var h = '<div class="sec"><h2>我的收藏</h2><span>' + gotN + '/' + CARDS.length + '</span></div>'
      + '<div class="cuBox"><div class="cuBig"><b>' + S.cu + '</b><span>杵</span></div>'
      + '<div class="cuTip">一包 1 杵 · 25 张<br>今日任务回 ' + (TASK_CU.open + TASK_CU.offer + TASK_CU.swap) + ' 杵</div></div>';

    h += '<div class="sec"><h2>今日任务</h2><span>' + todayS + '</span></div>'
      + '<div class="taskBox">'
      + taskRow('open', '开 ' + TASK.open + ' 包', d.open || 0)
      + taskRow('offer', '挂 ' + TASK.offer + ' 单到换卡台', d.offer || 0)
      + taskRow('swap', '换成一单（或合璧一次）', d.swap || 0)
      + '</div>';

    if (S.log && S.log.length) {
      h += '<div class="sec"><h2>杵的流水</h2><span>最近 ' + Math.min(S.log.length, 6) + ' 笔</span></div>'
        + '<div class="taskBox"><div class="ledger">'
        + S.log.slice(0, 6).map(function (x) {
          return '<div class="lrow' + (x.n > 0 ? ' plus' : '') + '"><span>' + esc(x.w || '—') + '</span>'
            + '<b>' + (x.n > 0 ? '+' : '') + x.n + '</b></div>';
        }).join('')
        + '</div></div>';
    }

    h += '<div class="menuList">'
      + '<div class="menuRow" id="mAnn"><span class="mi">📣</span><span class="mt">更新公告 · 为什么换了个地方</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mCodex"><span class="mi">📖</span><span class="mt">图鉴 · 全部 ' + CARDS.length + ' 张</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mSign"><span class="mi">🪙</span><span class="mt">每日签到 +' + CU_SIGN + ' 杵' + (signed ? '（今天已签）' : '') + '</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mNick"><span class="mi">✏️</span><span class="mt">改昵称 · 榜单与换卡台上显示</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mHow"><span class="mi">📜</span><span class="mt">玩法说明 · 为什么必须换</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mSave"><span class="mi">💾</span><span class="mt">存档备份 / 云存档' + (S.sv ? '（已上传）' : '') + '</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mPay"><span class="mi">🍵</span><span class="mt">请作者喝碗茶 · 纯属自愿</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mAbout"><span class="mi">ℹ️</span><span class="mt">关于本站</span><span class="mgo">›</span></div>'
      + '</div>';
    main.innerHTML = h;
    $('#mAnn').addEventListener('click', function () { showAnn(true); });
    $('#mCodex').addEventListener('click', openCodex);
    $('#mSign').addEventListener('click', doSign);
    $('#mNick').addEventListener('click', showNick);
    $('#mHow').addEventListener('click', showHow);
    $('#mSave').addEventListener('click', showSave);
    $('#mPay').addEventListener('click', payShow);
    $('#mAbout').addEventListener('click', showAbout);
  }

  function doSign() {
    var todayS = today();
    if (S.day === todayS) { toast('今天签过了，明天再来'); return; }
    S.day = todayS; save();
    addCu(CU_SIGN, '签到');
    render();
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
      + '<p><b>一、一包 25 张，1 杵。</b>里面的普通卡抽到就是你的，重复的也算收藏进度。</p>'
      + '<p><b>二、每一对搭档，你自己只能开到一边。</b>这一对还没到手时，每包有 <b>'
      + Math.round(HALF_RATE * 100) + '%</b> 概率掉出其中一边——给了甲，就不会再给你乙。</p>'
      + '<p><b>三、不换，永远凑不齐。</b>缺的那一边只能去<b>换卡台</b>找持对面的人，'
      + '或者用<b>交换码</b>手抄互换。合璧一对，<b>+' + CU_FULL + ' 杵</b>。</p>'
      + '<p><b>四、有人不止一对搭档。</b>同一个角儿换个人捧，就是另一张卡：'
      + '高峰与栾云平是一张，与裘英俊又是另一张，各自独立算。</p>'
      + '<p><b>五、全服唯一一张。</b>马三立·张庆森，全服只有一张。'
      + '只有<b>上传过云存档</b>的人才够格抽；抽走之后全服都看得见是谁。</p>'
      + '<p><b>六、榜。</b>榜上只数搭档整卡，普通卡不算。</p>'
      + '<p><b>杵从哪来。</b>开局 ' + CU_START + ' 杵；每日签到 +' + CU_SIGN
      + '；今日任务三项共 +' + (TASK_CU.open + TASK_CU.offer + TASK_CU.swap)
      + '；合璧一对 +' + CU_FULL + '；图鉴每满 ' + MILE_STEP + ' 张 +' + CU_MILE + '。</p>'
      + '<button class="btn ghost" onclick="__close()">知道了</button>');
  }

  function saveData() {
    return { fulls: S.fulls, halfs: S.halfs, ms: S.ms, cu: S.cu, pk: S.pk, dt: S.dt };
  }

  function showSave() {
    var dump = JSON.stringify(S);
    var kb = Math.max(1, Math.round(dump.length / 1024));
    sheet('<h3>存档备份</h3>'
      + '<div class="sub">本机 ' + kb + 'KB · 云存档 ' + (S.sv ? '已上传' : '还没上传') + '</div>'
      + '<textarea id="saveTxt" style="min-height:96px">' + esc(dump) + '</textarea>'
      + '<button class="btn" id="upBtn">上传云存档（可抽全服唯一那张）</button>'
      + '<div class="row" style="margin-top:8px"><button class="btn ghost" id="expBtn">复制</button>'
      + '<button class="btn ghost" id="downBtn">从云端取回</button></div>'
      + '<button class="btn ghost" id="impBtn" style="margin-top:8px">贴入恢复</button>'
      + '<p style="font-size:11px">云存档只存收集进度，不含照片。换设备时用它接上，也顺带够格抽全服唯一那张。</p>');

    $('#expBtn').addEventListener('click', function () {
      copyText(dump).then(function () { toast('复制好了'); });
    });
    $('#upBtn').addEventListener('click', function () {
      if (!DANG_CLOUD.isOn()) { toast('云端没连上，先用复制带走'); return; }
      DANG_CLOUD.saveCloud(saveData()).then(function (r) {
        if (r && r.ok) { S.sv = 1; save(); closeSheet(); render(); toast('云存档上传好了'); }
        else toast('上传失败：' + ((r && r.code) || '网络'));
      });
    });
    $('#downBtn').addEventListener('click', function () {
      if (!DANG_CLOUD.isOn()) { toast('云端没连上'); return; }
      DANG_CLOUD.loadCloud().then(function (r) {
        if (!r || !r.ok || !r.row) { toast('云端没有这个设备的存档'); return; }
        var d = r.row.data || {};
        if (d.fulls) S.fulls = d.fulls;
        if (d.halfs) S.halfs = d.halfs;
        if (typeof d.ms === 'number') S.ms = d.ms;
        if (typeof d.cu === 'number') S.cu = d.cu;
        S.sv = 1; save(); closeSheet(); render(); syncCloud(); toast('从云端接上了');
      });
    });
    $('#impBtn').addEventListener('click', function () {
      try {
        var d = JSON.parse($('#saveTxt').value);
        if (!d || !d.fulls) { toast('这段不像存档'); return; }
        d.v = 3; d.halfs = d.halfs || {}; d.offers = d.offers || {}; d.rr = d.rr || {};
        d.pk = d.pk || {}; d.dt = d.dt || {}; d.log = d.log || []; d.ms = d.ms || 0;
        S = d; save(); closeSheet(); render(); syncCloud(); toast('恢复好了');
      } catch (e) { toast('解析失败'); }
    });
  }

  function showAbout() {
    sheet('<h3>关于</h3><p>《搭档江湖》是《相声人物志》的变体玩法：所有卡都是普通卡，'
      + '只有搭档需要两面合璧。</p>'
      + '<p style="font-size:11px;color:#8fa0ae">' + WM + '</p>'
      + '<button class="btn ghost" onclick="__close()">关上</button>');
  }

  /* ---------- 打赏 ---------- */
  var RW_PICK = 0.9;
  var RW_ALI = 'https://qr.alipay.com/fkx134659s7sii5uqego5d9';
  var IN_WX = /MicroMessenger/i.test(navigator.userAgent);
  var RW_GAP = 30 * 60 * 1000;
  var RW_DAY = 'DANG_RW_DAY', RW_LAST = 'DANG_RW_LAST';

  function payShow() {
    var m = $('#payMask');
    var amts = [0.9, 4.9, 9.9, 19.9];
    m.innerHTML = '<div class="payCard">'
      + '<button class="x" id="payX">×</button>'
      + '<h3>请 作 者 喝 碗 茶</h3>'
      + '<div class="payWords">我是鸡翅，这事不是我一个人在做。'
      + '皮克斯、传奇也如风、身骑白马、语霖铃、多多，还有后天也不能努力，'
      + '每天在群里捋资料、比评级、翻老照片。<b>你要觉得这事有点意思，请我们喝碗茶。</b>'
      + '钱贴进下一批卡，集卡这边永远不收钱。'
      + '<span class="sign">—— 鸡翅</span></div>'
      + '<div class="payAmts" id="payAmts">'
      + amts.map(function (a) {
        return '<button class="payAmt' + (a === RW_PICK ? ' on' : '') + '" data-amt="' + a + '">¥' + a + '</button>';
      }).join('')
      + '<button class="payAmt" data-amt="0">自定义</button></div>'
      + '<div class="payHint" id="payHint"></div>'
      + '<div class="payGrid">'
      + '<div class="payBox" data-pay="wx"><img src="rw_wx.png" alt="微信收款码"><b>微信</b></div>'
      + '<div class="payBox" data-pay="ali"><img src="rw_ali.png" alt="支付宝收款码"><b>支付宝</b></div>'
      + '</div>'
      + '<div class="payNote">集卡永不收费 · 打赏全凭心意<br>不换卡、不换概率、不换稀有度</div>'
      + '</div>';
    m.classList.add('on');

    function hint() {
      $('#payHint').innerHTML = RW_PICK > 0
        ? ('已选 <b>¥' + RW_PICK + '</b> · 点下面的码完成')
        : '自定义金额 · 付款页自己填';
    }
    hint();
    m.querySelectorAll('#payAmts .payAmt').forEach(function (b) {
      b.addEventListener('click', function () {
        RW_PICK = parseFloat(b.dataset.amt);
        m.querySelectorAll('#payAmts .payAmt').forEach(function (x) { x.classList.toggle('on', x === b); });
        hint();
      });
    });
    m.querySelectorAll('[data-pay]').forEach(function (b) {
      b.addEventListener('click', function () { payZoom(b.dataset.pay); });
    });
    $('#payX').addEventListener('click', payClose);
    m.addEventListener('click', function (e) { if (e.target.id === 'payMask') payClose(); });
  }
  function payClose() { var m = $('#payMask'); m.classList.remove('on'); m.innerHTML = ''; }

  function payZoom(kind) {
    var img = document.createElement('img');
    img.src = kind === 'wx' ? 'rw_wx.png' : 'rw_ali.png';
    img.alt = '收款码';
    var box = $('#pzImg'); box.innerHTML = ''; box.appendChild(img);

    var raw = $('#pzRaw');
    raw.href = img.src; raw.style.display = '';

    var steps = $('#pzSteps'), act = $('#pzAct');
    act.classList.remove('on'); act.onclick = null;

    if (kind === 'wx') {
      $('#pzTitle').textContent = RW_PICK > 0 ? ('微信收款 · ¥' + RW_PICK) : '微信收款 · 金额自填';
      steps.style.display = '';
      steps.innerHTML =
        '<div class="st"><span class="n">1</span><span><b>长按</b>上面的码 → 选「保存图片」</span></div>'
        + '<div class="st"><span class="n">2</span><span>回微信首页，点右上角 <b>「+」→「扫一扫」</b></span></div>'
        + '<div class="st"><span class="n">3</span><span>点扫一扫 <b>右下角「相册」</b> → 选刚存的那张 → 付款</span></div>';
      act.style.display = 'none';
      $('#pzTip').textContent = '微信不让长按直接识别个人收款码，只能走「扫一扫 → 相册」这条路。';
    } else {
      $('#pzTitle').textContent = RW_PICK > 0 ? ('支付宝收款 · ¥' + RW_PICK) : '支付宝收款';
      steps.style.display = 'none';
      if (IN_WX) {
        act.style.display = 'none';
        $('#pzTip').innerHTML = '微信里打不开支付宝：<br>点右上角 ··· 选「在浏览器打开」再来。';
      } else {
        act.style.display = '';
        act.textContent = RW_PICK > 0 ? ('去支付宝付 ¥' + RW_PICK) : '打开支付宝';
        act.classList.add('on');
        act.onclick = function () {
          toast('正在打开支付宝 · 金额请在页面填 ¥' + RW_PICK);
          setTimeout(function () { location.href = RW_ALI; }, 300);
        };
        $('#pzTip').textContent = '金额在支付宝页面自己填，这里选多少只是个提醒。';
      }
    }
    $('#payZoom').classList.add('on');
  }

  /* 三分钟一弹：跟旧站一样，进站满 3 分钟问一次；当天不想看就不再弹 */
  function payMaybe() {
    try {
      if (localStorage.getItem(RW_DAY) === today()) return;
      if (Date.now() - (+localStorage.getItem(RW_LAST) || 0) < RW_GAP) return;
      if ($('#openMask') && $('#openMask').classList.contains('on')) return;
      localStorage.setItem(RW_LAST, String(Date.now()));
      var m = $('#payMask');
      m.innerHTML = '<div class="payCard" style="max-width:340px;text-align:center">'
        + '<button class="x" id="ppX">×</button>'
        + '<h3 style="letter-spacing:2px">🍵 喝 碗 茶</h3>'
        + '<div class="payWords" style="text-align:center;background:transparent;border:0;font-size:13px;line-height:2">'
        + '这儿有几个人在认真打理这事。<br>茶水够，就多做几张；<br>不送，也照样看得见全部卡。</div>'
        + '<button class="btn" id="ppGo">去打赏</button>'
        + '<button class="btn ghost" id="ppToday" style="margin-top:8px">今天别再弹了</button></div>';
      m.classList.add('on');
      $('#ppX').addEventListener('click', payClose);
      $('#ppGo').addEventListener('click', function () { payClose(); payShow(); });
      $('#ppToday').addEventListener('click', function () {
        try { localStorage.setItem(RW_DAY, today()); } catch (e) { }
        payClose();
      });
    } catch (e) { }
  }
  setTimeout(payMaybe, 3 * 60 * 1000);

  /* ---------- 公告 ---------- */
  var ANN_KEY = 'ann-v8';
  function showAnn(manual) {
    var m = $('#mask');
    m.innerHTML = '<div class="dlg ann">'
      + '<button class="x" onclick="__close()">×</button>'
      + '<h3>换 个 地 方 开 卡</h3>'
      + '<div class="sub">2026-12-13</div>'
      + '<div class="annBody">'
      + '<p>原来的站，图太多、人太多，<b>服务器顶不住</b>，点开常常就是转圈。'
      + '所以先把这一版做出来，让大家有个地方开卡。</p>'
      + '<p>这里只留「开卡包」：一包 <b>25 张</b>，卡一律是普通卡，没有评级。能上榜的只有<b>搭档整卡</b>。</p>'
      + '<p>搭档卡是<b>两面</b>：每一对，你自己只能开到<b>其中一边</b>。另一边必须找人换——'
      + '<b>不换，永远凑不齐</b>。换卡台和交换码都还在。</p>'
      + '<p>全服还留了一张 <b>马三立·张庆森</b>，只有一张。'
      + '上传过云存档的人才够格抽，抽走之后全服看得见是谁。</p>'
      + '<p>杵不卖、也不收费。每天签到、做任务、合璧都会回一点；'
      + '一包 1 杵，花完明天再来。</p>'
      + '<p>存档在本机。换设备记得在「更多 → 存档备份」里上传或抄一份带走。</p>'
      + '</div>'
      + '<button class="btn" onclick="__close()">知道了</button>'
      + '</div>';
    m.classList.add('on');
    if (!manual) { S.ann = ANN_KEY; save(); }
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
        if (c.g === 'pair' && (c.u && PHOTOS[c.u])) key = c.u;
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
    if (c.g === 'pair' && st !== 'full' && !c.legend) {
      html = '<h3>' + esc(cardLabel(c)) + '</h3>'
        + '<div class="sub">' + (st === 'half' ? '你手上有 ' + sideLabel(c, halfSideOf(cid)) : '还没集齐') + '</div>'
        + '<div class="stage">' + (st === 'half' ? halfWrap(c, halfSideOf(cid)) : fullWrap(c)) + '</div>';
    } else if (c.legend && st !== 'full') {
      html = '<h3>' + esc(cardLabel(c)) + '</h3>'
        + '<div class="sub">全服唯一 · ' + (LEGEND ? ('已被 ' + esc(LEGEND.nick || '某人') + ' 抽走') : '还没人抽到') + '</div>'
        + '<div class="stage">' + fullWrap(c) + '</div>'
        + '<p>这一张全服只出一张。<b>只有上传过云存档的人</b>才够格。</p>';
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
    b.addEventListener('click', function () { view.tab = b.dataset.t; render(); });
  });

  $('#codexClose').addEventListener('click', closeCodex);
  $('#codexSearch').addEventListener('input', function (e) { view.q = e.target.value; renderCodex(); });
  $('#pzClose').addEventListener('click', function () { $('#payZoom').classList.remove('on'); });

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
    open: openFlow, reroll: rerollHalf, big: bigCard,
    cost: function () { return PACK_COST; },
    legend: function () { return LEGEND; },
    win: legendWin, pay: payShow, pop: payMaybe,
    halfs: function () { return Object.keys(S.halfs); }
  };

  render();
  paintCloud();
  if (DANG_CLOUD.ping) {
    DANG_CLOUD.ping().then(function (ok) {
      paintCloud();
      if (!ok) return;
      syncCloud();
      syncDone();
      DANG_CLOUD.legendGet().then(function (r) {
        if (r && r.ok && r.holder) { LEGEND = r.holder; if (view.tab === 'pack') renderPacks(); }
      });
    });
  }
  if (S.ann !== ANN_KEY) setTimeout(function () { showAnn(false); }, 400);
})();
