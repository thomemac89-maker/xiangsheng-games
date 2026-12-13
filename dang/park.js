/* 拾笑园 · 园子经营（搭档江湖 v14）
   五场：开场(单人)·头场·腰·倒二·攒底，权重 0.08/0.14/0.20/0.25/0.33
   五维：活 量 底 稳 火 —— 稳定发挥下限，火定发挥上限（数据见 park-data.js）
   班子：你收藏里出现过的每个人都能上；同一个人可以跟历史上搭过的任何一位重配（多搭档）
   两本账：洋（园子流水，只在本园里花）/ 人心（五档，影响发挥与押底命中）
*/
(function () {
  'use strict';

  if (!window.PARK_DATA) return;
  var D = window.PARK_DATA;

  /* ---------- 常量（照定稿） ---------- */
  var PRICE = [15, 25, 40];
  var SHARE = [0.72, 0.22, 0.06];
  var PICKV = [0, 3, 8];
  var OPENCOST = [0, 0.75, 5];
  var COEF = [0.70, 0.85, 0.95, 1.00, 1.10, 1.20, 1.30, 1.45];
  var TIERNAME = ['泥了', '闭住了', '很温馨', '小呲牙', '大咔嚓', '山崩地', '兜四角', '挑房盖'];
  var TH = [25, 40, 53, 65, 77, 87, 95];
  var WEIGHT = [0.08, 0.14, 0.20, 0.25, 0.33];
  var POSNAME = ['开场', '头场', '腰', '倒二', '攒底'];
  var RENNAME = ['铁了心要走', '有怨气', '还行', '服你', '死心塌地'];
  var LEVELS = [
    { n: '摆地', sign: 0, seats: 40 },
    { n: '搭棚', sign: 200, seats: 60 },
    { n: '小园子', sign: 600, seats: 80 },
    { n: '正经园子', sign: 1400, seats: 120 },
    { n: '老字号', sign: 2600, seats: 200 }
  ];
  var WAGE = 50, START_CASH = 3000;
  /* 场租水电：园子越大越贵，升级不是白给 */
  function fixedCost() { return Math.round(60 + S.seats * 0.9); }
  var STREET = [1.1, 0.85, 1.3, 0.95, 1.15, 0.9, 1.05];

  /* 开局班底：六对，都是池子里真有的搭档，评级中等——强的得自己去集 */
  var STARTER = ['王玥波', '高晓攀', '尤宪超', '金霏', '陈曦', '张九龄', '王九龙',
    '李寅飞', '叶蓬', '董建春', '李丁', '陈印泉', '侯振鹏'];

  var G = { pickSlot: -1, pickFirst: null, bet: null, busy: false, cache: [] };
  var S = null;          /* 引用存档里的 park 段 */
  var root = null;

  /* ---------- 工具 ---------- */
  function el(id) { return document.getElementById(id); }
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) { return Math.round(n).toLocaleString('en-US'); }
  function sgn(n) { return (n < 0 ? '−' : '+') + num(Math.abs(n)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function info(name) { return D[name]; }
  function levelOf(sign) {
    var lv = 0;
    for (var i = 0; i < LEVELS.length; i++) if (sign >= LEVELS[i].sign) lv = i;
    return lv;
  }

  /* ---------- 班子：收藏里的人都在这 ---------- */
  function ownedNames() {
    var out = {}, st = window.__qa && window.__qa.state ? window.__qa.state() : null;
    if (!st) return out;
    var BY = window.__qa.byId;
    Object.keys(st.fulls || {}).forEach(function (cid) {
      var c = BY(cid); if (!c) return;
      if (c.g === 'pair') { out[c.a.n] = 1; out[c.b.n] = 1; }
      else if (c.g === 'actor') out[c.a.n] = 1;
    });
    Object.keys(st.halfs || {}).forEach(function (k) {
      var side = k.slice(-2), cid = k.slice(0, -2);
      if (side !== '_a' && side !== '_b') return;
      var c = BY(cid); if (!c || c.g !== 'pair') return;
      out[(side === '_a' ? c.a : c.b).n] = 1;
    });
    return out;
  }

  function roster() {
    var have = ownedNames(), list = [];
    STARTER.forEach(function (n) { if (D[n] && !have[n]) { have[n] = 2; } });
    Object.keys(have).forEach(function (n) { if (D[n]) list.push(n); });
    /* 单人活的排前面，方便你填开场 */
    list.sort(function (a, b) {
      var sa = D[a].s ? 1 : 0, sb = D[b].s ? 1 : 0;
      if (sa !== sb) return sb - sa;
      return sum(D[b].v) - sum(D[a].v);
    });
    return list;
  }
  function sum(v) { return v[0] + v[1] + v[2] + v[3] + v[4]; }

  /* ---------- 存档 ---------- */
  function newState() {
    var cast = {};
    STARTER.forEach(function (n) { cast[n] = { ren: 0, fa: 0 }; });
    return {
      sign: 0, cash: START_CASH, day: 1, season: 1, seats: 40,
      cast: cast, mo: {}, lineup: [null, null, null, null, null],
      mix: [32, 6, 2], weather: '晴', guide: 0, nights: 0
    };
  }
  function bindStore() {
    var st = window.__qa && window.__qa.state ? window.__qa.state() : null;
    if (!st) return false;
    if (!st.park) st.park = newState();
    S = st.park;
    if (!S.cast) S.cast = {};
    if (!S.mo) S.mo = {};
    if (!S.mix || S.mix.length !== 3) S.mix = [32, 6, 2];
    roster().forEach(function (n) { if (!S.cast[n]) S.cast[n] = { ren: 0, fa: 0 }; });
    return true;
  }
  function persist() { if (window.__qa && window.__qa.save) window.__qa.save(); }

  function renOf(n) { return (S.cast[n] && S.cast[n].ren) || 0; }
  function faOf(n) { return (S.cast[n] && S.cast[n].fa) || 0; }
  function moOf(a, b) {
    if (!a || !b) return 50;
    var hist = D[a] && D[a].p && D[a].p.indexOf(b) >= 0;
    var k = a < b ? a + '|' + b : b + '|' + a;
    return clamp((hist ? 70 : 20) + (S.mo[k] || 0) * 3, 0, 100);
  }

  /* ---------- 五维合成 ---------- */
  function pairDims(sl) {
    if (!sl || !D[sl.a]) return null;
    var A = D[sl.a].v;
    if (!sl.b || !D[sl.b]) {
      return { huo: A[0], liang: A[1], di: A[2], wen: A[3], bao: A[4], sum: sum(A) };
    }
    var B = D[sl.b].v;
    var dou = sl.dou === 'b' ? B : A, peng = sl.dou === 'b' ? A : B;
    var di = Math.round((A[2] + B[2]) / 2), wen = Math.round((A[3] + B[3]) / 2);
    return {
      huo: dou[0], liang: peng[1], di: di, wen: wen, bao: dou[4],
      sum: dou[0] + peng[1] + di + wen + dou[4]
    };
  }
  function lineupWeighted() {
    var s = 0;
    for (var i = 0; i < 5; i++) {
      var d = pairDims(S.lineup[i]);
      if (d) s += WEIGHT[i] * (d.sum / 100);
    }
    return s;
  }

  /* ---------- 客流与座位 ---------- */
  function weatherMul(w) { return w === '雨' ? 0.85 : w === '节' ? 1.3 : 1.0; }
  /* 街上的七家邻居各走各的：按戏台日慢慢涨，不跟着你。你涨得比他们快，才抢得到人。 */
  function streetPot() {
    var base = 4.2 * ((S.nights || 0) + 1);
    var others = STREET.map(function (m) { return base * m; });
    var avg = (S.sign + others.reduce(function (a, b) { return a + b; }, 0)) / 8;
    return { pot: 8 * 30 * (1 + avg / 600), avg: avg, others: others };
  }
  function seatCalc(Dm, cap) {
    var need = [Dm * SHARE[0], Dm * SHARE[1], Dm * SHARE[2]];
    var u = [0, 0, 0], spill = 0;
    for (var i = 2; i >= 0; i--) {
      var want = need[i] + spill;
      u[i] = Math.min(cap[i], want);
      spill = Math.max(0, want - cap[i]) * 0.30;
    }
    var occ = u[0] + u[1] + u[2];
    var pick = occ > 0 ? (u[0] * PICKV[0] + u[1] * PICKV[1] + u[2] * PICKV[2]) / occ : 0;
    return {
      occ: occ, pick: pick, u: u,
      gross: u[0] * PRICE[0] + u[1] * PRICE[1] + u[2] * PRICE[2],
      openCost: cap[1] * OPENCOST[1] + cap[2] * OPENCOST[2]
    };
  }
  function crowd() {
    var sp = streetPot();
    var wMine = Math.pow(S.sign + 60, 0.7) * lineupWeighted() * weatherMul(S.weather);
    var wOther = 0;
    sp.others.forEach(function (s) {
      wOther += Math.pow(s + 60, 0.7) * 0.68 * weatherMul(S.weather);
    });
    return { pot: sp.pot, got: sp.pot * wMine / (wMine + wOther) };
  }

  /* ---------- 单场发挥 ---------- */
  function act(sl, pick, pad, noRen) {
    var d = pairDims(sl);
    var n1 = sl.a, n2 = sl.b;
    var ren = noRen ? 0 : (renOf(n1) + (n2 ? renOf(n2) : renOf(n1))) / (n2 ? 2 : 1);
    var bonus = ren * 8 + (moOf(n1, n2) - 50) / 10 + pad - pick - Math.min(faOf(n1), n2 ? faOf(n2) : 99);
    var lo = 8 + d.wen * 2.2 + bonus;
    var hi = Math.max(lo + 8, 25 + d.bao * 3.6 + bonus);
    var v = rnd(clamp(lo, 1, 200), clamp(hi, 1, 240));
    if (!n2) v *= (D[n1].s ? 1.02 : 0.90);   /* 一个人撑一场，不是单干的活要吃亏 */
    var t = 0;
    for (var k = 0; k < TH.length; k++) if (v >= TH[k]) t = k + 1;
    return { v: v, t: t };
  }

  /* 押底：只按公开五维算概率，人心不入账——那是你自己的信息差 */
  function betChance(N) {
    var sl = S.lineup[4];
    if (!sl) return [];
    var d = pairDims(sl), mo = (moOf(sl.a, sl.b) - 50) / 10;
    var lo = 8 + d.wen * 2.2 + mo, hi = Math.max(lo + 8, 25 + d.bao * 3.6 + mo);
    var cnt = [0, 0, 0, 0, 0, 0, 0, 0], i, k;
    for (i = 0; i < N; i++) {
      var v = rnd(lo, hi);
      if (!sl.b) v *= (D[sl.a].s ? 1.02 : 0.90);
      var t = 0;
      for (k = 0; k < TH.length; k++) if (v >= TH[k]) t = k + 1;
      cnt[t]++;
    }
    var out = [];
    for (k = 3; k <= 7; k++) {
      var p = 0;
      for (i = k; i < 8; i++) p += cnt[i] / N;
      out.push({ line: k, p: p });
    }
    return out;
  }

  /* ---------- 一晚 ---------- */
  function runNight() {
    var seats = S.seats;
    var pre = seatCalc(crowd().got, S.mix);
    var gate = seats * 0.15;
    var empty = S.lineup.some(function (x) { return !x; });

    if (pre.occ < gate || empty) {
      return {
        back: true, occ: pre.occ, gate: gate, acts: [], whole: 0, encore: 0,
        gross: 0, real: 0, wage: WAGE * 5 * 0.5, fixed: fixedCost() * 0.5,
        openCost: 0, net: -(WAGE * 5 * 0.5 + fixedCost() * 0.5), pressed: 0, bet: null
      };
    }

    var acts = [], prevSum = 0, prevN = 0, i;
    for (i = 0; i < 5; i++) {
      var pad = i === 4 ? (prevN ? (prevSum / prevN - 3.5) * 4 : 0) : 0;
      var r = act(S.lineup[i], pre.pick, pad);
      acts.push({ t: r.t, v: r.v });
      if (i < 4) { prevSum += r.t; prevN++; }
    }
    /* 倒二不能盖攒底 */
    var pressed = 0, d2 = pairDims(S.lineup[3]), dc = pairDims(S.lineup[4]);
    if (d2 && dc) {
      pressed = Math.max(0, (d2.sum - dc.sum) / 3);
      if (pressed > 0) {
        var v2 = Math.max(1, acts[4].v - pressed), t2 = 0;
        for (i = 0; i < TH.length; i++) if (v2 >= TH[i]) t2 = i + 1;
        acts[4].t = t2; acts[4].v = v2;
      }
    }

    var bot = COEF[acts[4].t];
    var others = (COEF[acts[0].t] + COEF[acts[1].t] + COEF[acts[2].t] + COEF[acts[3].t]) / 4;
    var whole = bot * 0.6 + others * 0.4;
    var encore = acts[4].t >= 6 ? 0.12 : 0;
    var real = pre.gross * (whole + encore);
    var net = real - WAGE * 5 - fixedCost() - pre.openCost;

    var bet = null;
    if (G.bet) {
      var cell = G.cache.filter(function (x) { return x.line === G.bet.line; })[0];
      var odds = (1 - 0.07) / Math.max(0.02, cell ? cell.p : 0.02);
      var win = acts[4].t >= G.bet.line;
      bet = {
        win: win, line: G.bet.line, amount: G.bet.amount, odds: odds,
        delta: win ? Math.round(G.bet.amount * (odds - 1)) : -G.bet.amount
      };
    }

    return {
      back: false, occ: pre.occ, gate: gate, acts: acts, whole: whole, encore: encore,
      gross: pre.gross, real: real, wage: WAGE * 5, fixed: fixedCost(), openCost: pre.openCost,
      net: net + (bet ? bet.delta : 0), pressed: pressed, bet: bet
    };
  }

  function applyResult(r) {
    S.cash += r.net;
    var onStage = {};
    S.lineup.forEach(function (sl) { if (sl) { onStage[sl.a] = 1; if (sl.b) onStage[sl.b] = 1; } });

    if (r.back) {
      S.sign = Math.max(0, S.sign - Math.max(4, S.sign * 0.08));
      Object.keys(onStage).forEach(function (n) {
        if (S.cast[n]) S.cast[n].ren = clamp(S.cast[n].ren - 1, -2, 2);
      });
    } else {
      S.sign += 0.35 * r.occ * (1 - S.sign / 3500);
      var t = r.acts[4].t;
      var dRen = t <= 1 ? -2 : t === 2 ? -1 : t >= 7 ? 2 : t >= 5 ? 1 : 0;
      Object.keys(onStage).forEach(function (n) {
        if (!S.cast[n]) return;
        S.cast[n].ren = clamp(S.cast[n].ren + dRen, -2, 2);
      });
      if (t >= 6) {
        var s5 = S.lineup[4];
        [s5.a, s5.b].forEach(function (n) {
          if (!n || !S.cast[n]) return;
          S.cast[n].ren = clamp(S.cast[n].ren + 1, -2, 2);
          S.cast[n].fa = 3;                     /* 返场累，明天这场 −3 */
        });
      }
      for (var i = 1; i < 5; i++) {
        var sl = S.lineup[i];
        if (!sl || !sl.b) continue;
        var k = sl.a < sl.b ? sl.a + '|' + sl.b : sl.b + '|' + sl.a;
        S.mo[k] = Math.min(12, (S.mo[k] || 0) + 1);
      }
    }

    /* 疲劳递减 + 人心会凉 */
    roster().forEach(function (n) {
      var c = S.cast[n]; if (!c) return;
      c.fa = onStage[n] ? Math.max(0, c.fa - 1) : 0;
      if (c.ren >= 2 && Math.random() < 0.30) c.ren = 1;
    });

    /* 押中/押错，全场陪着你的人心浮动 */
    if (r.bet) {
      var dv = r.bet.win ? 1 : -1;
      Object.keys(onStage).forEach(function (n) {
        if (S.cast[n]) S.cast[n].ren = clamp(S.cast[n].ren + dv, -2, 2);
      });
    }

    S.day++;
    S.nights++;
    if (S.day > 30) { S.day = 1; S.season++; }

    var lv = levelOf(S.sign);
    if (lv > 0 && LEVELS[lv].seats > S.seats) {
      S.seats = LEVELS[lv].seats;
      S.mix = [Math.round(S.seats * 0.8), Math.round(S.seats * 0.15), 0];
      S.mix[2] = S.seats - S.mix[0] - S.mix[1];
    }
  }

  /* ---------- 渲染 ---------- */
  function mount(box) {
    if (!bindStore()) { box.innerHTML = '<div class="pkWait">收藏还没读出来，稍后重进这个页签</div>'; return; }
    root = box;
    root.innerHTML = ''
      + '<div class="pk">'
      + '  <div class="pkTop">'
      + '    <div class="pkName"><b>拾笑园</b><i id="pkLevel">摆地</i></div>'
      + '    <div class="pkNums">'
      + '      <div><i>招牌</i><b id="pkSign">0</b></div>'
      + '      <div><i>洋</i><b id="pkCash">0</b></div>'
      + '      <div><i>戏台日</i><b id="pkDay">1</b></div>'
      + '    </div>'
      + '  </div>'
      + '  <div class="pkSec"><h3>五场</h3><span id="pkSeatHint"></span></div>'
      + '  <div class="pkBoard" id="pkBoard"></div>'
      + '  <div class="pkSec"><h3>座位怎么分</h3><b id="pkMixNum"></b></div>'
      + '  <div class="pkMix" id="pkMixBox"></div>'
      + '  <div class="pkEst" id="pkEst"></div>'
      + '  <div class="pkSec"><h3>押底</h3><span>不想赌就跳过</span></div>'
      + '  <div class="pkBet" id="pkBetBox"></div>'
      + '  <button class="pkPlay" id="pkPlay">开 演</button>'
      + '  <div class="pkFoot"><button id="pkHelp">玩法</button>'
      + '    <button id="pkReset">重开一局</button>'
      + '    <span>班子 ' + roster().length + ' 人 · 上过 ' + (S.nights || 0) + ' 夜</span></div>'
      + '</div>';
    paint();
    if ((S.guide || 0) < GUIDE.length) showGuide();
  }

  function paint() {
    if (!root || !el('pkBoard')) return;
    var lv = levelOf(S.sign);
    el('pkLevel').textContent = LEVELS[lv].n;
    el('pkSign').textContent = num(S.sign);
    el('pkCash').textContent = num(S.cash);
    el('pkCash').className = S.cash < 0 ? 'neg' : '';
    el('pkDay').textContent = S.day + (S.season > 1 ? '·' + S.season + '季' : '');
    el('pkSeatHint').textContent = S.seats + ' 个座位 · 来 ' + Math.floor(S.seats * 0.15) + ' 位就开门';
    paintBoard();
    paintMix();
    paintBet();
    paintPlay();
  }

  function paintBoard() {
    var h = '';
    for (var i = 0; i < 5; i++) {
      var sl = S.lineup[i], who;
      if (!sl) {
        who = '<span class="pkWho-t">' + (i === 0 ? '选一个人 · 单口 / 快板 / 评书'
          : i === 4 ? '选一对 · 火 12 以上才压得住' : '选一对') + '</span>';
      } else if (!sl.b) {
        who = '<span class="pkNm">' + esc(sl.a) + '</span>'
          + '<span class="pkTag">' + (D[sl.a].s ? '单活' : '不是单干的活') + '</span>';
      } else {
        var dou = sl.dou === 'b' ? sl.b : sl.a, peng = sl.dou === 'b' ? sl.a : sl.b;
        who = '<span class="pkNm d">' + esc(dou) + '</span><span class="pkSep">·</span>'
          + '<span class="pkNm p">' + esc(peng) + '</span>'
          + '<span class="pkMo">默契 ' + moOf(sl.a, sl.b) + '</span>';
      }
      h += '<div class="pkSlot' + (sl ? '' : ' empty') + (i === 4 ? ' key' : '') + '" data-slot="' + i + '">'
        + '<span class="pkIdx">' + (i + 1) + '</span>'
        + '<span class="pkPos">' + POSNAME[i] + '</span>'
        + '<span class="pkWho">' + who + '</span>'
        + (sl ? '<span class="pkX" data-clear="' + i + '">×</span>' : '')
        + '</div>';
    }
    el('pkBoard').innerHTML = h;
  }

  function paintMix() {
    var names = ['池子 15 洋', '雅座 25 洋', '单间 40 洋'];
    var subs = ['人来得多', '贵一点', '最贵、最挑'];
    var h = '';
    for (var i = 0; i < 3; i++) {
      h += '<div class="pkMrow"><div class="pkMlb"><b>' + names[i] + '</b><i>' + subs[i] + '</i></div>'
        + '<input type="range" min="0" max="' + S.seats + '" value="' + S.mix[i] + '" data-mi="' + i + '">'
        + '<div class="pkMnum">' + S.mix[i] + '</div></div>';
    }
    el('pkMixBox').innerHTML = h;
    var total = S.mix[0] + S.mix[1] + S.mix[2];
    el('pkMixNum').textContent = total + ' / ' + S.seats;
    el('pkMixNum').className = total === S.seats ? '' : 'warn';

    var full = S.lineup.every(function (x) { return x; });
    if (!full) { el('pkEst').textContent = '排满五场，这里给个大概数'; el('pkEst').className = ''; return; }
    var pre = seatCalc(crowd().got, S.mix);
    var est = pre.gross * 0.95 - WAGE * 5 - fixedCost() - pre.openCost;
    el('pkEst').textContent = '大概来 ' + Math.round(pre.occ) + ' 位 · 一晚约 ' + sgn(est) + ' 洋';
    el('pkEst').className = est > 0 ? 'good' : 'warn';
  }

  function paintBet() {
    var box = el('pkBetBox');
    if (!S.lineup[4]) {
      box.innerHTML = '<div class="pkBrow"><span>先把攒底排上</span></div>';
      G.cache = []; return;
    }
    G.cache = betChance(1200).filter(function (x) { return x.p >= 0.02 && x.p <= 0.95; });
    if (!G.cache.length) {
      box.innerHTML = '<div class="pkBrow"><span>这个攒底够不着开盘线，没得押</span></div>';
      return;
    }
    var amt = (G.bet && G.bet.amount) || 100;
    var h = '';
    G.cache.forEach(function (x) {
      var odds = (1 - 0.07) / x.p;
      var on = G.bet && G.bet.line === x.line;
      h += '<div class="pkBrow"><span class="pkBl">押到「' + TIERNAME[x.line] + '」以上</span>'
        + '<span class="pkBp">' + Math.round(x.p * 100) + '%</span>'
        + '<button class="pkChip' + (on ? ' on' : '') + '" data-line="' + x.line + '">'
        + '赔 ' + odds.toFixed(1) + ' 倍</button></div>';
    });
    h += '<div class="pkBrow pkAmt"><span class="pkBl">押多少</span>';
    [100, 500, 2000].forEach(function (a) {
      var dis = S.cash < a;
      h += '<button class="pkChip' + (amt === a ? ' on' : '') + '" data-amt="' + a + '"'
        + (dis ? ' disabled' : '') + '>' + a + '</button>';
    });
    h += '</div>';
    if (G.bet) h += '<div class="pkBtip">已押 ' + G.bet.amount + ' 洋：押中拿 '
      + Math.round(G.bet.amount * ((1 - 0.07) / Math.max(0.02, (G.cache.filter(function (x) { return x.line === G.bet.line; })[0] || { p: 1 }).p) - 1))
      + ' 洋，押空全赔。</div>';
    else h += '<div class="pkBtip">赌的是你的眼力：赔率按公开五维算，人心在你手上。</div>';
    box.innerHTML = h;
  }

  function paintPlay() {
    var btn = el('pkPlay'), full = S.lineup.every(function (x) { return x; });
    var total = S.mix[0] + S.mix[1] + S.mix[2];
    if (!full) { btn.disabled = true; btn.textContent = '排满五场才能开演'; return; }
    if (S.lineup[0] && S.lineup[0].b) { btn.disabled = true; btn.textContent = '开场只能一个人'; return; }
    if (total !== S.seats) { btn.disabled = true; btn.textContent = '座位' + (total > S.seats ? '分多了 ' : '还差 ') + Math.abs(total - S.seats) + ' 个'; return; }
    btn.disabled = false;
    btn.textContent = '开 演 · 第 ' + S.day + ' 夜';
  }

  /* ---------- 选人面板 ---------- */
  function sheet(html) {
    var m = el('pkMask');
    if (!m) {
      m = document.createElement('div');
      m.id = 'pkMask';
      m.className = 'pkMask';
      document.body.appendChild(m);
      m.addEventListener('click', function (e) {
        if (e.target === m || (e.target.dataset && e.target.dataset.pclose !== undefined)) {
          if (m.classList.contains('pkGuideOn')) {          /* 点边上关掉引导，就别再弹了 */
            m.classList.remove('on'); m.classList.remove('pkGuideOn');
            if (S) { S.guide = GUIDE.length; persist(); }
            var lit = document.querySelectorAll('.pkLit');
            for (var k = 0; k < lit.length; k++) lit[k].classList.remove('pkLit');
            return;
          }
          closeSheet();
        }
      });
    }
    m.innerHTML = '<div class="pkSheet">' + html + '</div>';
    m.classList.add('on');
  }
  function closeSheet() { var m = el('pkMask'); if (m) m.classList.remove('on'); }

  function openPick(i) {
    G.pickSlot = i; G.pickFirst = null;
    sheet('<div class="pkSh-hd"><b>' + (i === 0 ? '开场 · 只能一个人' : POSNAME[i] + ' · 选一对') + '</b>'
      + '<button class="pkSh-x" data-pclose="1">撤</button></div>'
      + '<div class="pkSh-bd" id="pkPickList"></div>');
    paintPick();
  }

  function usedNames(except) {
    var s = {};
    S.lineup.forEach(function (sl, i) {
      if (!sl || i === except) return;
      s[sl.a] = 1; if (sl.b) s[sl.b] = 1;
    });
    return s;
  }

  function paintPick() {
    var box = el('pkPickList'); if (!box) return;
    var slot = G.pickSlot, used = usedNames(slot);
    var h = '';

    if (G.pickFirst) {
      h += '<div class="pkBanner">已选 <b>' + esc(G.pickFirst) + '</b>，再点一个搭档。'
        + '有史可依的默契 70 起步，硬凑的 20，得一场一场磨。</div>'
        + '<div class="pkPitem" data-reset="1"><div class="pkAva">×</div>'
        + '<div class="pkInfo"><div class="pkN1">重选</div><div class="pkN2">取消刚才那个人</div></div></div>';
    }

    var cands = roster().filter(function (n) {
      if (used[n]) return false;
      if (slot === 0) return !G.pickFirst ? true : n !== G.pickFirst;
      return n !== G.pickFirst;
    });
    if (G.pickFirst) {
      cands.sort(function (a, b) {
        var ha = D[a].p.indexOf(G.pickFirst) >= 0 ? 1 : 0;
        var hb = D[b].p.indexOf(G.pickFirst) >= 0 ? 1 : 0;
        if (ha !== hb) return hb - ha;
        return sum(D[b].v) - sum(D[a].v);
      });
    } else if (slot === 0) {
      cands.sort(function (a, b) {
        var sa = D[a].s ? 1 : 0, sb = D[b].s ? 1 : 0;
        if (sa !== sb) return sb - sa;
        return sum(D[b].v) - sum(D[a].v);
      });
    }

    if (!cands.length) {
      h += '<div class="pkBanner bad">没闲人了。要么把上面的人换下来，要么去集卡添人。</div>';
    }

    cands.forEach(function (n) {
      var v = D[n].v, hist = G.pickFirst && D[n].p.indexOf(G.pickFirst) >= 0;
      var role = slot === 0 ? '' : '<i class="pkRole">' + (v[1] >= v[4] ? '捧' : '逗') + '</i>';
      var tags = [];
      if (D[n].s) tags.push('<i class="pkRole s">单活</i>');
      if (D[n].p.length > 1) tags.push('<i class="pkRole m">' + D[n].p.length + ' 个搭档</i>');
      h += '<div class="pkPitem" data-name="' + esc(n) + '">'
        + '<div class="pkAva">' + esc(n.charAt(0)) + '</div>'
        + '<div class="pkInfo"><div class="pkN1">' + esc(n) + role + tags.join('') + '</div>'
        + '<div class="pkN2">人心 ' + RENNAME[renOf(n) + 2]
        + (D[n].p.length ? '　搭过 ' + esc(D[n].p.slice(0, 2).join('、')) : '') + '</div>'
        + '<div class="pkDims">'
        + '<span>活<b>' + v[0] + '</b></span><span>量<b>' + v[1] + '</b></span>'
        + '<span>底<b>' + v[2] + '</b></span><span>稳<b>' + v[3] + '</b></span>'
        + '<span>火<b>' + v[4] + '</b></span></div></div>'
        + '<div class="pkSt">' + (hist ? '<em>搭过</em>' : '') + '</div></div>';
    });
    box.innerHTML = h;
  }

  function choose(name) {
    var slot = G.pickSlot;
    if (slot === 0) {
      S.lineup[0] = { a: name, b: null };
      G.bet = null; closeSheet(); persist(); paint();
      return;
    }
    if (!G.pickFirst) { G.pickFirst = name; paintPick(); return; }
    var a = G.pickFirst, b = name;
    var A = D[a].v, B = D[b].v;
    var dou = A[0] > B[0] ? a : B[0] > A[0] ? b : (A[1] <= B[1] ? a : b);
    S.lineup[slot] = { a: a, b: b, dou: dou === a ? 'a' : 'b' };
    G.pickFirst = null; G.bet = null;
    closeSheet(); persist(); paint();
  }

  /* ---------- 开演 ---------- */
  function play() {
    if (G.busy) return;
    G.busy = true;
    var r = runNight();
    applyResult(r);
    persist();
    paint();
    showResult(r);
    G.bet = null;
    G.busy = false;
  }

  function showResult(r) {
    var h = '<div class="pkSh-hd"><b>' + (r.back ? '回场' : '掰把') + '</b>'
      + '<button class="pkSh-x" data-pclose="1">收</button></div><div class="pkSh-bd">';

    if (r.back) {
      h += '<div class="pkBanner bad"><b>回场</b>：只来了 ' + Math.round(r.occ) + ' 位，不够 '
        + Math.floor(r.gate) + ' 位，今晚不开门。票钱全退，演员结半价车钱，戏台日照样过。</div>'
        + line('来的观众', Math.round(r.occ) + ' 位（门槛 ' + Math.floor(r.gate) + '）')
        + line('票房', '全退，分文不收')
        + line('演员车钱（半价）', '−' + num(r.wage))
        + line('场租水电（减半）', '−' + num(r.fixed))
        + line('今晚净利', sgn(r.net) + ' 洋', r.net >= 0 ? 'good big' : 'neg big')
        + '<button class="pkGo" data-pclose="1">进入第 ' + S.day + ' 夜</button>';
      sheet(h + '</div>');
      return;
    }

    h += '<div class="pkRows">';
    for (var i = 0; i < 5; i++) {
      h += '<div class="pkTier t' + r.acts[i].t + '"><span class="pkPin">' + POSNAME[i] + '</span>'
        + '<span class="pkTn">' + TIERNAME[r.acts[i].t] + '</span>'
        + '<span class="pkBar"><i style="width:' + ((r.acts[i].t + 1) / 8 * 100) + '%"></i></span>'
        + '<span class="pkFo">' + COEF[r.acts[i].t].toFixed(2) + '</span></div>';
    }
    h += '</div>';

    if (r.pressed > 0) {
      h += '<div class="pkBanner">倒二压过了攒底，攒底接不住，扣了 ' + r.pressed.toFixed(1)
        + ' 点发挥。下次把强的往前挪。</div>';
    }
    h += line('来的观众', Math.round(r.occ) + ' 位（门槛 ' + Math.floor(r.gate) + '）')
      + line('毛票房', '＋' + num(r.gross))
      + line('整场', '×' + r.whole.toFixed(2) + (r.encore ? ' ＋返场' : ''))
      + line('实收', '＋' + num(r.real))
      + line('开启成本', '−' + num(r.openCost))
      + line('演员（五场散活）', '−' + num(r.wage))
      + line('场租水电', '−' + num(r.fixed));
    if (r.bet) {
      h += line('押底（押到' + TIERNAME[r.bet.line] + '）',
        r.bet.win ? '＋' + num(r.bet.delta) : '−' + num(r.bet.amount),
        r.bet.win ? 'good' : 'neg');
    }
    h += line('今晚净利', sgn(r.net) + ' 洋', r.net >= 0 ? 'good big' : 'neg big');

    if (r.bet) {
      h += '<div class="pkBanner ' + (r.bet.win ? 'good' : 'bad') + '">'
        + (r.bet.win ? '押中了。你当着满园子押他，他给你卖命，上台的人心各 +1。'
          : '押空了。当着同行丢人，上台的人心各 −1。') + '</div>';
    }
    if (r.acts[4].t >= 6) {
      h += '<div class="pkBanner good"><b>返场</b>：' + TIERNAME[r.acts[4].t]
        + '，台下不走、鼓掌不歇。票房加了一成二，另付 30 洋返场钱，攒底明天累一场。</div>';
    }
    if (S.day === 1) {
      h += '<div class="pkBanner"><b>封箱</b>：第 ' + (S.season - 1) + ' 季走完，招牌 '
        + Math.round(S.sign) + '，字号「' + LEVELS[levelOf(S.sign)].n + '」。开箱重起一季。</div>';
    }
    h += line('招牌', Math.round(S.sign) + '　' + LEVELS[levelOf(S.sign)].n)
      + '<button class="pkGo" data-pclose="1">进入第 ' + S.day + ' 夜</button>';
    sheet(h + '</div>');
  }

  function line(k, v, cls) {
    return '<div class="pkLine' + (cls ? ' ' + cls : '') + '"><span>' + k + '</span><b>' + v + '</b></div>';
  }

  /* ---------- 引导 ---------- */
  var GUIDE = [
    { t: '排满五场就能开门', d: '开场只能一个人（单口 / 快板 / 评书最好使），后面四场都是一对搭档。点空位选人。', sel: '#pkBoard' },
    { t: '攒底最值钱', d: '攒底占整场三分之一的权重。他弱，整场就弱；倒二还比他强，他上台接不住。', sel: '#pkBoard' },
    { t: '座位要自己分', d: '池子 15 洋人多，单间 40 洋人少还贵。单间每开一间得养一个伙计，全留单间必回场。', sel: '#pkMixBox' },
    { t: '押底是你的眼力', d: '赔率按公开五维算，真实概率还得看人心。人心养好了，押就是赚的。不押也能过夜。', sel: '#pkBetBox' }
  ];
  function litGuide(i) {
    var all = document.querySelectorAll('.pkLit');
    for (var k = 0; k < all.length; k++) all[k].classList.remove('pkLit');
    var g = GUIDE[i]; if (!g) return;
    var n = el(g.sel.replace('#', ''));
    if (n) { n.classList.add('pkLit'); try { n.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { } }
  }
  function showGuide() {
    var i = S.guide || 0, g = GUIDE[i];
    if (!g) return;
    var m = el('pkMask');
    if (!m) {
      m = document.createElement('div');
      m.id = 'pkMask'; m.className = 'pkMask';
      document.body.appendChild(m);
    }
    m.innerHTML = '<div class="pkGuideCard">'
      + '<div class="pkGstep">' + (i + 1) + ' / ' + GUIDE.length + '</div>'
      + '<b>' + g.t + '</b><p>' + g.d + '</p>'
      + '<button class="pkGo" id="pkGnext">' + (i === GUIDE.length - 1 ? '开始' : '下一步') + '</button></div>';
    m.classList.add('on');
    m.classList.add('pkGuideOn');
    litGuide(i);
  }
  function nextGuide() {
    S.guide = (S.guide || 0) + 1;
    persist();
    var m = el('pkMask');
    if (S.guide >= GUIDE.length) {
      if (m) { m.classList.remove('on'); m.classList.remove('pkGuideOn'); }
      var all = document.querySelectorAll('.pkLit');
      for (var k = 0; k < all.length; k++) all[k].classList.remove('pkLit');
      return;
    }
    showGuide();
  }

  /* ---------- 玩法 ---------- */
  function showHelp() {
    sheet('<div class="pkSh-hd"><b>拾笑园怎么玩</b><button class="pkSh-x" data-pclose="1">撤</button></div>'
      + '<div class="pkSh-bd">'
      + '<div class="pkBanner"><b>你是穴头</b>，管一个园子。街上有八家园子，观众是街上共有的——你多拉一个，隔壁就少一个。</div>'
      + '<div class="pkRule"><b>1. 班子就是你的收藏</b>你手上有过谁的卡（整卡算，半边也算），谁就能进园子上台。'
      + '开场一个人，其余四场都是一对。</div>'
      + '<div class="pkRule"><b>2. 一个人能换搭档</b>马三立跟赵佩茹搭过，也跟张庆森、王凤山搭过。'
      + '有史可依的默契 70 起步，硬凑的 20，一场涨 3。默契直接进发挥。</div>'
      + '<div class="pkRule"><b>3. 五维看什么</b>活=会使的段子，量=捧得住，底=压得住场，'
      + '稳=出不出错（定发挥下限），火=炸不炸得起来（定上限）。卖不到 12 的人不配攒底。</div>'
      + '<div class="pkRule"><b>4. 座位是每晚的算术</b>池子 15 洋 / 雅座 25 洋 / 单间 40 洋，'
      + '三拨客人互不替代。客流变了，最优配比就变，押错要亏钱，全留单间必回场。</div>'
      + '<div class="pkRule"><b>5. 六个人才开门</b>来的观众不满六个，今晚回场：票全退、结半价车钱、'
      + '戏台日照样过，人心掉一档。字号越高，开门门槛越高。</div>'
      + '<div class="pkRule"><b>6. 押底是赌人心</b>开演前押攒底到第几档，赔率按公开五维算，'
      + '每局抽水 7%。押中人心 +1、押错 −1；人心为负，盘口就不开了。</div>'
      + '<div class="pkRule"><b>7. 八档效果</b>泥了 / 闭住了 / 很温馨 / 小呲牙 / 大咔嚓 / 山崩地 / 兜四角 / 挑房盖。'
      + '后两档触发返场，票房加一成二，但攒底明天累一场。</div>'
      + '<div class="pkRule dim">这一版只做园子本身：洋只在园子里花，兑不成杵；'
      + '人市、撬人、摆知、对台还没开。</div>'
      + '</div>');
  }

  /* ---------- 重开 ---------- */
  function reset() {
    if (!window.confirm('重开一局？园子里的招牌、洋、人心全清，收藏不动。')) return;
    var st = window.__qa.state();
    st.park = newState();
    S = st.park;
    G.bet = null;
    persist();
    mount(root);
    paint();
  }

  /* ---------- 事件（全部委托，主视图换页也不丢） ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.id === 'pkPlay') { play(); return; }
    if (t.id === 'pkHelp') { showHelp(); return; }
    if (t.id === 'pkReset') { reset(); return; }
    if (t.id === 'pkGnext') { nextGuide(); return; }

    var clr = t.dataset && t.dataset.clear;
    if (clr !== undefined && clr !== null && clr !== '') {
      var i = +clr;
      S.lineup[i] = null;
      if (i === 4) G.bet = null;
      persist(); paint(); return;
    }
    var slot = t.closest && t.closest('.pkSlot');
    if (slot) {
      var si = +slot.dataset.slot;
      if (S.lineup[si]) { S.lineup[si] = null; if (si === 4) G.bet = null; persist(); paint(); }
      openPick(si);
      return;
    }
    var chip = t.closest && t.closest('.pkChip');
    if (chip && !chip.disabled) {
      var ln = +chip.dataset.line;
      var amt0 = (G.bet && G.bet.amount) || 100;
      if (S.cash < amt0) amt0 = 100;
      if (G.bet && G.bet.line === ln) G.bet = null;
      else G.bet = { line: ln, amount: amt0 };
      paintBet(); paintPlay(); persist();
      return;
    }
    var am = t.closest && t.closest('[data-amt]');
    if (am && !am.disabled) {
      var av = +am.dataset.amt;
      if (S.cash < av) return;
      if (G.bet) G.bet.amount = av;
      paintBet(); persist();
      return;
    }
    var pi = t.closest && t.closest('.pkPitem');
    if (pi) {
      if (pi.dataset.reset) { G.pickFirst = null; paintPick(); return; }
      if (pi.dataset.name) choose(pi.dataset.name);
      return;
    }
  });

  document.addEventListener('input', function (e) {
    if (!e.target || e.target.dataset.mi === undefined) return;
    var i = +e.target.dataset.mi, v = clamp(+e.target.value, 0, S.seats);
    var o = [0, 1, 2].filter(function (x) { return x !== i; });
    var rest = S.seats - v, s0 = S.mix[o[0]], s1 = S.mix[o[1]], sm = s0 + s1 || 1;
    S.mix[i] = v;
    S.mix[o[0]] = Math.round(rest * s0 / sm);
    S.mix[o[1]] = rest - S.mix[o[0]];
    paintMix(); paintPlay(); persist();
  });

  window.PARK = { mount: mount, paint: paint, state: function () { return S; }, runNight: runNight, apply: applyResult };
})();
