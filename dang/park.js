/* 园子经营 v19
   ────────────────────────────────────────────────
   一、班子只认真搭档卡
     能上台的一对，必须是卡池里真实存在过的搭档（马三立能配张庆森/王凤山/赵佩茹）。
     你有卡的人越多，能排的戏越多——集卡直接决定你能开什么场。
   二、四个子页，一页一件事
     戏单（今晚怎么排）· 班子（我有谁、谁跟谁能搭）· 园子（花钱升级）· 账房（流水）
   三、升级两条线
     字号：招牌够了再花钱挂匾，座位跟着涨（40→60→80→120→200）
     设施：门脸 / 茶房 / 后台 / 科班，各三级，全部真接进数值
   ──────────────────────────────────────────────── */
(function () {
  'use strict';

  if (!window.PARK_DATA) return;
  var D = window.PARK_DATA;

  /* ---------- 常量 ---------- */
  var PRICE = [15, 25, 40];
  var SHARE = [0.72, 0.22, 0.06];
  var PICKV = [0, 3, 8];
  var OPENCOST = [0, 0.75, 5];
  var COEF = [0.70, 0.85, 0.95, 1.00, 1.10, 1.20, 1.30, 1.45];
  var TIERNAME = ['泥了', '闭住了', '很温馨', '小呲牙', '大咔嚓', '山崩地', '兜四角', '挑房盖'];
  var TH = [25, 40, 53, 65, 77, 87, 95];
  var WEIGHT = [0.08, 0.14, 0.20, 0.25, 0.33];
  var POSNAME = ['开场', '头场', '腰', '倒二', '攒底'];
  var POSSUB = ['一个人', '第一对', '第二对', '第三对', '压场'];
  var RENNAME = ['铁了心要走', '有怨气', '还行', '服你', '死心塌地'];
  var WAGE = 44, START_CASH = 3000, CAP = 24;
  /* 连演：一夜不落地开门，票价往上走。断一晚归零——这是"天天开锣"的唯一硬回报 */
  var STREAK_STEP = 0.02, STREAK_MAX = 15;
  var ENCORE_FEE = 30;      /* 返场另付的钱 */
  var BROKE_LINE = -2000;   /* 欠到这个数就关张 */
  var STREET_N = 7;         /* 真人不够时，用几家虚拟同行补位（只影响展示，客流按全服算） */
  var DEF_NAME = '笑林园';   /* 默认园子名，玩家可改 */
  var NAME_SET = ['笑林园', '拾笑园', '同乐轩', '开怀社', '包袱铺'];
  var NAME_MAX = 10;        /* 最多十个字 */
  /* 虚拟邻居：真人不够时按我的招牌等比补位，保证「多大的棚子吃多大的名声」这条尺度不乱 */
  var DUMMY = [1.15, 0.90, 1.30, 0.75, 1.05, 0.85, 1.20];
  var POS7 = ['东邻', '西邻', '对门', '南头', '北头', '巷口', '街尾'];
  var POT_K = 520;          /* 街市总客源的刻度：招牌到这个数，客流刚好坐满同级座位 */
  var NEI_C = 0.70;         /* 邻居的权重系数（玩家的 lineup 系数在 0.6~1.1 之间浮动） */
  var MIL = 10000;          /* 累计净利每跨这个数，提一次打赏；同一档只提一次 */
  /* 骑一道：把角儿支到外头使活，跟他说一个价，差的那点自己留着（捂杵）。
     一夜最多派两个——外头也吃不下更多，再多就成白刷了 */
  var RIDE_MAX = 2;
  /* 听腻：同一对连演到第 FRESH_WARM 夜还没换，台下就乏了。
     每多一夜发挥掉 FRESH_STEP，最多掉到 FRESH_FLOOR；换下去歇几夜就回来。 */
  var FRESH_WARM = 12, FRESH_STEP = 0.03, FRESH_FLOOR = 0.72, FRESH_REST = 3;
  /* 历练：上台一次记一点，攒够 EXP_NEED 补最弱那一维。
     每个人有自己的上限——底档 + POT_GAP，永远到不了 CAP。 */
  var EXP_NEED = 6, POT_GAP = 5;
  var RIDE_TIER = [
    { k: 'honest', n: '照 实 说', cut: 0, risk: 0, say: '他拿全额', f: '实' },
    { k: 'light', n: '留 两 成', cut: 0.20, risk: 0.10, say: '跟他说八成', f: '两' },
    { k: 'deep', n: '留 四 成', cut: 0.40, risk: 0.26, say: '跟他说六成', f: '四' }
  ];

  var LEVELS = [
    { n: '摆地', sign: 0, seats: 40, plaque: 0 },
    { n: '搭棚', sign: 200, seats: 60, plaque: 1500 },
    { n: '小园子', sign: 600, seats: 80, plaque: 5000 },
    { n: '正经园子', sign: 1400, seats: 120, plaque: 15000 },
    { n: '老字号', sign: 2600, seats: 200, plaque: 40000 }
  ];

  var FAC = [
    {
      k: 'face', n: '门脸', sub: '匾额 · 门前灯',
      cost: [800, 2000, 5000],
      now: function (l) { return '客流 +' + (6 * l) + '%，招牌快 ' + (40 * l) + '%'; },
      nxt: function (l) { return '客流 +' + (6 * (l + 1)) + '%，招牌快 ' + (40 * (l + 1)) + '%'; },
      tip: '同一条街上八家园子抢人，门脸亮的先被看见。客流权重按比例往上加，招牌也涨得更快。'
    },
    {
      k: 'tea', n: '茶房', sub: '茶水 · 小伙计',
      cost: [800, 2000, 5000],
      now: function (l) { return '单间开启 ' + (OPENCOST[2] - l) + ' 洋/间'; },
      nxt: function (l) { return '单间开启 ' + (OPENCOST[2] - l - 1) + ' 洋/间'; },
      tip: '单间最贵也最挑，每开一间得养一个伙计。茶房好了才敢多留单间——它会改掉最优配比。'
    },
    {
      k: 'back', n: '后台', sub: '火炉 · 扮戏房',
      cost: [800, 2000, 5000],
      now: function (l) { return '整场系数 +' + (4 * l) + '%'; },
      nxt: function (l) { return '整场系数 +' + (4 * (l + 1)) + '%'; },
      tip: '后台顺，台口就顺：整场发挥按比例往上抬。越到后面场子越大，这 4% 越值钱。'
    },
    {
      k: 'school', n: '科班', sub: '学徒 · 说功',
      cost: [1200, 3000, 7000],
      now: function (l) { return l ? '每晚 ' + l + ' 张练功券' : '不练人'; },
      nxt: function (l) { return '每晚 ' + (l + 1) + ' 张练功券'; },
      tip: '每张券练一个人，补他最短那一项、五维 +1，你自己挑人。这是唯一能把庸才磨成角儿的路。'
    }
  ];

  /* 开局班子：1 个单口 + 5 对真搭档（高峰手上两条线，一开局就能碰上"换搭档"） */
  var STARTER = ['王玥波', '高晓攀', '尤宪超', '金霏', '陈曦',
    '张九龄', '王九龙', '高峰', '栾云平', '裘英俊'];

  var G = { tab: 'bill', slot: -1, first: null, bet: null, busy: false, cache: [], milArm: 0, gs: [] };
  var S = null, root = null;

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
  function sum(v) { return v[0] + v[1] + v[2] + v[3] + v[4]; }

  /* ---------- 找 人 ---------- */
  /* 班子一长，翻名字就翻不动了。统一一套：搜名字、搜团体、搜他搭过的人 */
  var SX = { troupe: '', pick: '', market: '', board: '', train: '' };
  function hitQ(q, n) {
    if (!q) return true;
    var d = D[n] || {}, ps = d.p || [], i;
    if (String(n).indexOf(q) >= 0) return true;
    if ((d.g || '').indexOf(q) >= 0) return true;
    for (i = 0; i < ps.length; i++) if (String(ps[i]).indexOf(q) >= 0) return true;
    return false;
  }
  function sBox(id, q, ph) {
    return '<div class="p2-srch"><input id="' + id + '" data-sq="' + id + '" value="' + esc(q || '') + '"'
      + ' placeholder="' + esc(ph) + '" autocomplete="off" spellcheck="false" enterkeyhint="search">'
      + '<button class="p2-sx' + (q ? '' : ' hide') + '" data-sclear="' + id + '" aria-label="清空">清</button>'
      + '</div>';
  }
  function levelOf(sign) {
    var lv = 0;
    for (var i = 0; i < LEVELS.length; i++) if (sign >= LEVELS[i].sign) lv = i;
    return lv;
  }

  /* ---------- 班子：开局班底 + 收藏 + 人市买断 ---------- */
  function ownedSet() {
    var out = {}, st = window.__qa && window.__qa.state ? window.__qa.state() : null;
    STARTER.forEach(function (n) { if (D[n]) out[n] = 1; });
    /* 人市买断的人不占收藏，只进班子 */
    if (S && S.bought) Object.keys(S.bought).forEach(function (n) { if (D[n]) out[n] = 1; });
    if (!st || !window.__qa.byId) return out;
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

  /* 台上的一对：卡池里真有这对搭档才算 */
  function legal(a, b) {
    if (!a || !b || a === b) return false;
    var A = D[a], B = D[b];
    return !!(A && B && A.p && A.p.indexOf(b) >= 0);
  }
  function partnersInHand(n, pool) {
    var have = ownedSet(), out = [];
    ((D[n] && D[n].p) || []).forEach(function (p) {
      if (!have[p] || !D[p]) return;
      if (pool && pool[p]) return;
      out.push(p);
    });
    return out;
  }

  var _roster = null;
  function roster() {
    if (_roster) return _roster;
    var have = ownedSet(), list = Object.keys(have).filter(function (n) { return !!D[n]; });
    list.sort(function (a, b) {
      var sa = D[a].s ? 1 : 0, sb = D[b].s ? 1 : 0;
      if (sa !== sb) return sb - sa;
      return sum(dims(b)) - sum(dims(a));
    });
    _roster = list;
    return list;
  }
  function bust() { _roster = null; }

  /* 班子里能凑出的所有真搭档对 */
  function allPairs() {
    var list = roster(), out = [];
    for (var i = 0; i < list.length; i++) {
      for (var j = i + 1; j < list.length; j++) {
        if (legal(list[i], list[j])) out.push([list[i], list[j]]);
      }
    }
    return out;
  }
  function pairScore(a, b) {
    var A = dims(a), B = dims(b);
    var dou = A[0] > B[0] ? A : B, peng = A[0] > B[0] ? B : A;
    var di = Math.round((A[2] + B[2]) / 2), wen = Math.round((A[3] + B[3]) / 2);
    return (dou[0] + peng[1] + di + wen + dou[4]) + dou[4] * 6;
  }
  /* 一键排：挑四对最强的，最强的压攒底，次强的倒二，剩下填头场和腰 */
  function autoLineup() {
    var ps = allPairs().map(function (p) {
      return {
        a: p[0], b: p[1],
        sc: pairScore(p[0], p[1]) * freshRank({ a: p[0], b: p[1] })
      };
    }).filter(function (q) { return !isOut(q.a) && !isOut(q.b); })
      .sort(function (x, y) { return y.sc - x.sc; });
    var chosen = [], used = {}, i;
    for (i = 0; i < ps.length && chosen.length < 4; i++) {
      var q = ps[i];
      if (used[q.a] || used[q.b]) continue;
      chosen.push(q); used[q.a] = 1; used[q.b] = 1;
    }
    /* 取次强当倒二，但要满足"倒二不盖攒底"：两强之间先排好 */
    if (chosen.length >= 2 && chosen[1].sc > chosen[0].sc) {
      var t = chosen[0]; chosen[0] = chosen[1]; chosen[1] = t;
    }
    var rest = chosen.slice(2);
    var arr = [null, rest[0] || null, rest[1] || null, chosen[1] || null, chosen[0] || null];

    /* 开场：单活里最压得住的，且没被上面用掉 */
    var solos = roster().filter(function (n) { return D[n].s && !used[n] && !isOut(n); });
    solos.sort(function (a, b) { var A = dims(a), B = dims(b); return (B[3] + B[2] + B[4]) - (A[3] + A[2] + A[4]); });
    if (solos.length) arr[0] = { a: solos[0], b: null };

    var mk = function (c) {
      if (!c) return null;
      var A = dims(c.a), B = dims(c.b);
      var dou = A[0] > B[0] ? c.a : B[0] > A[0] ? c.b : (A[1] <= B[1] ? c.a : c.b);
      return { a: c.a, b: c.b, dou: dou === c.a ? 'a' : 'b' };
    };
    for (i = 1; i < 5; i++) arr[i] = mk(arr[i]);
    S.lineup = arr;
    G.bet = null;
    persist(); render();
    return arr.filter(function (x) { return !!x; }).length;
  }

  /* 五维：底档 + 科班练出来的增量 */
  function dims(n) {
    var base = (D[n] && D[n].v) || [10, 10, 10, 10, 10];
    var tr = S && S.train && S.train[n];
    if (!tr) return base;
    var out = [];
    for (var i = 0; i < 5; i++) out.push(clamp(base[i] + (tr[i] || 0), 0, CAP));
    return out;
  }

  /* 一个人的潜力上限：底档往上开 POT_GAP 格，永远够不到满值 24。
     所以练出来的角儿能顶班，顶不到"天生就最好那一档"。 */
  function potOf(n) {
    var base = (D[n] && D[n].v) || [10, 10, 10, 10, 10];
    return base.map(function (b) { return Math.min(CAP, b + POT_GAP); });
  }
  function potRoom(n) {
    var p = potOf(n), v = dims(n), best = 99, bi = -1;
    for (var i = 0; i < 5; i++) if (v[i] < p[i] && v[i] < best) { best = v[i]; bi = i; }
    return bi;
  }
  /* 历练：上台一次一点，满了补最弱那一维。返回涨的是第几维，没涨返回 -1。
     越往上越难：练出来的维越多，下一次要的夜数越长（6、8、10、12、14 夜） */
  function expNeed(n) {
    var tr = (S.train && S.train[n]) || [], k = 0;
    for (var i = 0; i < 5; i++) k += (tr[i] || 0);
    return EXP_NEED + 2 * k;
  }
  function gainExp(n) {
    if (!n || !D[n] || potRoom(n) < 0) return -1;
    if (!S.exp) S.exp = {};
    S.exp[n] = (S.exp[n] || 0) + 1;
    if (S.exp[n] < expNeed(n)) return -1;
    S.exp[n] = 0;
    var p = potOf(n), v = dims(n), best = 99, bi = -1;
    for (var i = 0; i < 5; i++) {
      if (v[i] < p[i] && v[i] < best) { best = v[i]; bi = i; }
    }
    if (bi < 0) return -1;
    if (!S.train[n]) S.train[n] = [0, 0, 0, 0, 0];
    S.train[n][bi] = (S.train[n][bi] || 0) + 1;
    return bi;
  }

  /* 一对活的新鲜度：连演到第 FRESH_WARM 夜还不换，观众就乏了 */
  function pairKey(a, b) {
    if (!a || !b) return '';
    return a < b ? a + '|' + b : b + '|' + a;
  }
  function freshOf(a, b) {
    if (!a || !b || !S || !S.fresh) return 0;
    return S.fresh[pairKey(a, b)] || 0;
  }
  function freshMul(sl) {
    if (!sl || !sl.b) return 1;
    var n = freshOf(sl.a, sl.b);
    if (n <= FRESH_WARM) return 1;
    return Math.max(FRESH_FLOOR, 1 - FRESH_STEP * (n - FRESH_WARM));
  }
  function freshPct(sl) { return Math.round((1 - freshMul(sl)) * 100); }
  /* 排座用的罚分：一旦过了 12 夜，直接把这位按到替补后头去——
     不然"帮我排"只会把听腻的一对从倒二挪到腰，还是它在台上。 */
  function freshRank(sl) {
    if (!sl || !sl.b) return 1;
    return freshOf(sl.a, sl.b) <= FRESH_WARM ? 1 : 0.55;
  }

  /* ---------- 存档 ---------- */
  function newState() {
    var cast = {};
    STARTER.forEach(function (n) { cast[n] = { ren: 0, fa: 0 }; });
    return {
      name: DEF_NAME,
      sign: 0, cash: START_CASH, day: 1, season: 1, nights: 0, total: 0,
      level: 0, seats: LEVELS[0].seats,
      up: { face: 0, tea: 0, back: 0, school: 0 },
      cast: cast, train: {}, mo: {}, bought: {}, fresh: {}, exp: {},
      bets: { n: 0, w: 0, net: 0 },
      lineup: [null, null, null, null, null],
      mix: [32, 6, 2], quota: 0, guide: 0, broke: 0, market: null,
      streak: 0, bestStreak: 0, poach: 0, news: 0,
      out: {}, sus: {}, ride: 0, kept: 0,
      history: []
    };
  }
  function bindStore() {
    var st = window.__qa && window.__qa.state ? window.__qa.state() : null;
    if (!st) return false;
    if (!st.park || typeof st.park.level !== 'number' || !st.park.seats) st.park = newState();
    S = st.park;
    if (!S.cast) S.cast = {};
    if (!S.mo) S.mo = {};
    if (!S.train) S.train = {};
    if (!S.bought) S.bought = {};
    if (!S.fresh) S.fresh = {};
    if (!S.exp) S.exp = {};
    if (!S.out) S.out = {};
    if (!S.sus) S.sus = {};
    if (typeof S.ride !== 'number') S.ride = 0;
    if (typeof S.kept !== 'number') S.kept = 0;
    if (typeof S.quota !== 'number') S.quota = 0;
    if (typeof S.total !== 'number') S.total = 0;
    if (typeof S.name !== 'string' || !S.name) S.name = DEF_NAME;
    if (!S.bets || typeof S.bets.n !== 'number') S.bets = { n: 0, w: 0, net: 0 };
    if (!S.history) S.history = [];
    if (!S.up) S.up = { face: 0, tea: 0, back: 0, school: 0 };
    if (typeof S.streak !== 'number') S.streak = 0;
    if (typeof S.bestStreak !== 'number') S.bestStreak = 0;
    if (typeof S.poach !== 'number') S.poach = 0;
    if (typeof S.news !== 'number') S.news = 0;
    S.seats = LEVELS[S.level].seats;
    if (!S.mix || S.mix.length !== 3) S.mix = defaultMix();
    roster().forEach(function (n) { if (!S.cast[n]) S.cast[n] = { ren: 0, fa: 0 }; });
    return true;
  }
  function defaultMix() {
    var s = S.seats;
    var a = Math.round(s * 0.80), b = Math.round(s * 0.15);
    return [a, b, s - a - b];
  }
  function persist() { if (window.__qa && window.__qa.save) window.__qa.save(); }

  function renOf(n) { return (S.cast[n] && S.cast[n].ren) || 0; }
  function faOf(n) { return (S.cast[n] && S.cast[n].fa) || 0; }
  /* 门派：同一个班社 / 家族 / 院团出来的，算同门。
     注意同门只加默契、不放开上台资格——"真搭过才上得了台"这条不动。 */
  function guildOf(n) { return (D[n] && D[n].k) || ''; }
  function sameGuild(a, b) {
    var A = guildOf(a), B = guildOf(b);
    return !!(A && B && A === B);
  }
  function guildMate(a, b) { return (a && b && sameGuild(a, b)) ? 10 : 0; }
  function moOf(a, b) {
    if (!a || !b) return 50;
    var k = a < b ? a + '|' + b : b + '|' + a;
    return clamp((legal(a, b) ? 70 : 20) + guildMate(a, b) + (S.mo[k] || 0) * 3, 0, 100);
  }

  /* ---------- 五维合成一场 ---------- */
  function pairDims(sl) {
    if (!sl || !D[sl.a]) return null;
    var A = dims(sl.a);
    if (!sl.b || !D[sl.b]) {
      return { huo: A[0], liang: A[1], di: A[2], wen: A[3], bao: A[4], sum: sum(A) };
    }
    var B = dims(sl.b);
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

  /* ---------- 街坊 ----------
     客流按"招牌最接近的十来家"分（同字号真玩家优先占位），
     不够的位子用"虚拟同行"补——虚拟同行的招牌跟着你等比长，
     所以第一个进游戏的人也永远有 7 个对手，不会自己一个人把客全吃了。 */
  var NEI = { lv: -1, sign: -1, at: 0, n: 0, avg: 0, list: [] };
  var BORD = { n: 0, list: [], me: null, at: 0 };   /* 全服榜 */
  var HOLD = { list: [], at: 0 };                   /* 全服：谁家记着哪个角儿 */

  function meUid() { return (window.DANG_CLOUD && window.DANG_CLOUD.uid) || ''; }
  function holdOf(n) {
    for (var i = 0; i < HOLD.list.length; i++) if (HOLD.list[i].actor === n) return HOLD.list[i];
    return null;
  }
  function pullHolds(cb) {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkHolds) { if (cb) cb(); return; }
    C.parkHolds().then(function (d) {
      if (d && d.ok && d.list) { HOLD.list = d.list; HOLD.at = Date.now(); }
      if (cb) cb();
    });
  }
  /* 被撬的回执：让台费已经在服务端记进累计，这里把它落到本机账上 */
  function pullNews() {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkNews) return;
    C.parkNews().then(function (d) {
      if (!d || !d.ok || !d.list || !d.list.length) return;
      var amt = d.amt || 0;
      if (amt) { S.cash += amt; S.total = (S.total || 0) + amt; }
      S.news = (S.news || 0) + d.list.length;
      persist();
      if (root) render();
      /* 引导还没走完就先不弹，免得两个弹层叠在一起；钱已经到账了 */
      if ((S.guide || 0) < GUIDE.length) { toast('让台费到账 +' + num(amt)); return; }
      sheet('<h3>有人撬你的人</h3><div class="sub">让台费已经记到你账上</div>'
        + d.list.map(function (x) {
          return '<div class="p2-line"><span>' + esc(x.txt) + '</span><b class="good">+'
            + num(x.amt || 0) + '</b></div>';
        }).join('')
        + (amt ? '<p>合计 <b>+' + num(amt) + ' 洋</b>，直接进了你的账。</p>' : '')
        + '<button class="btn" onclick="__close()">收好</button>');
    });
  }
  function toast(t) {
    var d = el('p2Toast');
    if (!d) {
      d = document.createElement('div'); d.id = 'p2Toast'; d.className = 'p2-toast';
      document.body.appendChild(d);
    }
    d.textContent = t; d.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { d.classList.remove('on'); }, 1800);
  }

  function setStreet(list, lv, sign, n, avg) {
    NEI = {
      lv: lv, sign: sign, at: Date.now(),
      n: Math.max(0, +n || 0), avg: Math.max(0, +avg || 0),
      list: list || []
    };
  }
  function neighbours() {
    var out = [], real = (NEI.list || []).slice(0, 12);
    real.forEach(function (n) {
      out.push({
        nick: (n.nick || '同行'), sign: Math.max(0, +n.sign || 0),
        occ: Math.max(0, +n.occ || 0), lv: Math.max(0, +n.lv || 0),
        total: Math.max(0, +n.total || 0), pair: n.pair || '', real: true
      });
    });
    var base = signEff();
    var need = Math.max(0, STREET_N - out.length);
    for (var i = 0; i < need; i++) {
      var ds = Math.max(0, base * DUMMY[i % DUMMY.length]);
      out.push({
        nick: POS7[i % POS7.length], sign: ds,
        occ: 0, lv: S.level, total: Math.round(ds * 7), pair: '', real: false
      });
    }
    return out;
  }
  /* 街上八家的名气，决定这条街总共能来多少人；你占多大份额，看各自名气 */
  /* 客流：招牌相近的十来家分同一批客（这才是"街"），
     但全服同字号有多少家决定"卷"的程度（eff，次线性，上限 9 家）。
     这样新开张的不会被上百家老字号按平均值碾死，老字号也躲不掉人多。 */
  function streetPot() {
    var nb = neighbours();
    var realN = NEI.n || 0;
    /* 基准就是 7 家：人少不会更松，人多最多挤到 9 家 */
    var eff = realN > 1
      ? Math.max(STREET_N, Math.min(9, 3 + 4 * Math.pow(realN / 8, 0.4)))
      : STREET_N;
    var tot = signEff(), i;
    for (i = 0; i < nb.length; i++) tot += Math.max(0, nb[i].sign);
    var avg = tot / (nb.length + 1);
    return { pot: 8 * 30 * (1 + avg / POT_K), nb: nb, n: realN, eff: eff, avg: avg };
  }
  function crowd() {
    var sp = streetPot(), i;
    var wMine = (signEff() + 60) * lineupWeighted() * (1 + 0.06 * (S.up.face || 0));
    var wOther = 0;
    for (i = 0; i < sp.nb.length; i++) wOther += (Math.max(0, sp.nb[i].sign) + 60) * NEI_C;
    /* 全服同字号人越多，这条街上抢客的越多；以 7 家为基准，最多再挤 29% */
    wOther *= sp.eff / STREET_N;
    return {
      pot: sp.pot, got: sp.pot * wMine / (wMine + wOther),
      nb: sp.nb, n: sp.n, eff: sp.eff, share: wMine / (wMine + wOther)
    };
  }
  function openStart() { return Math.max(1, OPENCOST[2] - (S.up.tea || 0)); }
  /* 字号越老，同样的座卖得越贵——这是字号真正的回报，不只是多几把椅子 */
  function parkMul() { return (1 + 0.08 * S.level) * (1 + STREAK_STEP * Math.min(S.streak || 0, STREAK_MAX)); }
  /* 多大的棚子，吃得下多大的名声。摆地的摊子招牌再响，也就那么些人愿意来挤。 */
  function signCap() { var nx = LEVELS[S.level + 1]; return nx ? nx.sign : 3000; }
  function signEff() { return Math.min(S.sign, signCap()); }
  /* 茶房好，单间才卖得动：份额 0.06 → 0.09 / 0.12 / 0.15 */
  function shareOf(i) { return i === 2 ? SHARE[2] + 0.03 * (S.up.tea || 0) : SHARE[i]; }
  function fixedCost() { return Math.round(52 + S.seats * 1.6); }

  function seatCalc(Dm, cap) {
    var need = [Dm * shareOf(0), Dm * shareOf(1), Dm * shareOf(2)];
    var u = [0, 0, 0], spill = 0;
    for (var i = 2; i >= 0; i--) {
      var want = need[i] + spill;
      u[i] = Math.min(cap[i], want);
      spill = Math.max(0, want - cap[i]) * 0.30;
    }
    var occ = u[0] + u[1] + u[2];
    return {
      occ: occ, u: u,
      gross: (u[0] * PRICE[0] + u[1] * PRICE[1] + u[2] * PRICE[2]) * parkMul(),
      openCost: cap[1] * OPENCOST[1] + cap[2] * openStart()
    };
  }

  /* ---------- 单场发挥 ----------
     bonusOf 是唯一口径：赔率（betChance）和实演（act）都从它走。
     v17 之前 betChance 只算默契、act 还算人心和疲劳，两边对不上，
     结果"人心死心塌地时押 4 线"变成稳赚 27% 的套利——这里改死。 */
  function bonusOf(sl) {
    var n1 = sl.a, n2 = sl.b;
    var ren = n2 ? (renOf(n1) + renOf(n2)) / 2 : renOf(n1);
    return ren * 5 + (moOf(n1, n2) - 50) / 10
      - Math.min(faOf(n1), n2 ? faOf(n2) : 99);
  }
  function tierOf(v) {
    var t = 0;
    for (var k = 0; k < TH.length; k++) if (v >= TH[k]) t = k + 1;
    return t;
  }

  /* 倒二盖底：倒二比攒底还火，攒底上台接不住，发挥要挨这一刀。
     实演（runNight）和赔率（betChance）必须共用这一处，
     v18 之前赔率没算它，公布的命中率虚高十几点——所以老觉得押不中。 */
  function pressedOf() {
    if (!S.lineup[3] || !S.lineup[4]) return 0;
    var d2 = pairDims(S.lineup[3]), dc = pairDims(S.lineup[4]);
    if (!d2 || !dc) return 0;
    return Math.max(0, (d2.sum - dc.sum) / 3);
  }

  /* 这个攒底今晚能落到哪个区间（含倒二的那一刀） */
  function rangeOf() {
    var sl = S.lineup[4];
    if (!sl) return null;
    var d = pairDims(sl), bonus = bonusOf(sl);
    var mul = !sl.b ? (D[sl.a].s ? 1.02 : 0.90) : 1;
    var fm = freshMul(sl);
    var rawLo = 6 + d.wen * 2.0 + bonus;
    var lo = clamp(rawLo, 1, 200);
    var hi = clamp(Math.max(rawLo + 10, 20 + d.bao * 3.4 + bonus), 1, 240);
    var pr = pressedOf();
    return {
      lo: lo * mul * fm, hi: hi * mul * fm, pr: pr,
      tLo: tierOf(Math.max(1, lo * mul * fm - pr)), tHi: tierOf(Math.max(1, hi * mul * fm - pr))
    };
  }

  function act(sl) {
    var d = pairDims(sl);
    var bonus = bonusOf(sl);
    var lo = 6 + d.wen * 2.0 + bonus;
    var hi = Math.max(lo + 10, 20 + d.bao * 3.4 + bonus);
    var v = rnd(clamp(lo, 1, 200), clamp(hi, 1, 240));
    if (!sl.b) v *= (D[sl.a].s ? 1.02 : 0.90);
    v *= freshMul(sl);
    return { v: v, t: tierOf(v) };
  }

  /* 押底命中率：发挥是 lo~hi 的均匀分布，直接解析，不采样
     （采样会让赔率每次开弹层都抖，玩家能反复刷到最高点再押）。 */
  function betChance() {
    var rg = rangeOf();
    if (!rg) return [];
    var out = [], k;
    for (k = 3; k <= 7; k++) {
      var p;
      if (rg.hi <= rg.lo) p = rg.lo - rg.pr >= TH[k - 1] ? 1 : 0;
      else p = clamp((rg.hi - rg.pr - TH[k - 1]) / (rg.hi - rg.lo), 0, 1);
      out.push({ line: k, p: p });
    }
    return out;
  }

  /* ---------- 一晚 ---------- */
  function runNight() {
    var pre = seatCalc(crowd().got, S.mix);
    var gate = S.seats * 0.15;
    var empty = S.lineup.some(function (x) { return !x; });

    if (pre.occ < gate || empty) {
      return {
        back: true, occ: pre.occ, gate: gate, acts: [], whole: 0, encore: 0,
        gross: 0, real: 0, wage: WAGE * 5 * 0.5, fixed: fixedCost() * 0.5,
        openCost: 0, net: -(WAGE * 5 * 0.5 + fixedCost() * 0.5),
        pressed: 0, bet: null, signGain: 0, occ_u: pre.u
      };
    }

    var acts = [], i;
    for (i = 0; i < 5; i++) {
      var r = act(S.lineup[i]);
      acts.push({ t: r.t, v: r.v });
    }
    /* 倒二不能盖攒底 */
    var pressed = pressedOf();
    if (pressed > 0) {
      var v2 = Math.max(1, acts[4].v - pressed);
      acts[4].t = tierOf(v2); acts[4].v = v2;
    }

    var bot = COEF[acts[4].t];
    var others = (COEF[acts[0].t] + COEF[acts[1].t] + COEF[acts[2].t] + COEF[acts[3].t]) / 4;
    var whole = (bot * 0.6 + others * 0.4) * (1 + 0.04 * (S.up.back || 0));
    var encore = acts[4].t >= 6 ? 0.12 : 0;
    var real = pre.gross * (whole + encore);
    /* 返场不是白来的：另付一份钱，攒底明天嗓子是哑的 */
    var encFee = encore ? ENCORE_FEE : 0;
    var net = real - WAGE * 5 - fixedCost() - pre.openCost - encFee;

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

    var faceMul = 1 + 0.40 * (S.up.face || 0);
    var signGain = 0.35 * pre.occ * (1 - S.sign / 3500) * faceMul;

    return {
      back: false, occ: pre.occ, gate: gate, acts: acts, whole: whole, encore: encore,
      gross: pre.gross, real: real, wage: WAGE * 5, fixed: fixedCost(), openCost: pre.openCost,
      encFee: encFee,
      net: net + (bet ? bet.delta : 0), pressed: pressed, bet: bet,
      signGain: signGain, occ_u: pre.u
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
      S.sign += r.signGain;
      var t = r.acts[4].t;
      /* 人心梯度：泥了/闭住了 −2，很温馨 −1，小呲牙 0，大咔嚓/山崩地 +1，兜四角/挑房盖 +2。
         原来大咔嚓是 0，演得漂亮人心一动不动，看着像判负。 */
      var dRen = t <= 1 ? -2 : t === 2 ? -1 : t === 3 ? 0 : t <= 5 ? 1 : 2;
      Object.keys(onStage).forEach(function (n) {
        if (!S.cast[n]) return;
        S.cast[n].ren = clamp(S.cast[n].ren + dRen, -2, 2);
      });
      if (t >= 6) {
        var s5 = S.lineup[4];
        [s5.a, s5.b].forEach(function (n) {
          if (!n || !S.cast[n]) return;
          S.cast[n].ren = clamp(S.cast[n].ren + 1, -2, 2);
        });
      }
      for (var i = 1; i < 5; i++) {
        var sl = S.lineup[i];
        if (!sl || !sl.b) continue;
        S.mo[pairKey(sl.a, sl.b)] = Math.min(12, (S.mo[pairKey(sl.a, sl.b)] || 0) + 1);
      }
      /* 听腻：今晚上过的 +1；没上的歇一夜回来 FRESH_REST 夜 */
      var played = {};
      for (var j = 1; j < 5; j++) {
        var sj = S.lineup[j];
        if (sj && sj.b) played[pairKey(sj.a, sj.b)] = 1;
      }
      Object.keys(S.fresh || {}).forEach(function (k) {
        if (played[k]) return;
        S.fresh[k] = Math.max(0, (S.fresh[k] || 0) - FRESH_REST);
        if (!S.fresh[k]) delete S.fresh[k];
      });
      Object.keys(played).forEach(function (k) { S.fresh[k] = Math.min(60, (S.fresh[k] || 0) + 1); });
      /* 历练：上过台的人记一点，攒够了补最弱那一维 */
      var ups = [];
      Object.keys(onStage).forEach(function (n) {
        var bi = gainExp(n);
        if (bi >= 0) ups.push({ n: n, i: bi });
      });
      if (ups.length) r.expUp = ups;
    }

    /* 疲惫：先还昨夜的账，再记今夜的（顺序反了返场就罚不到人） */
    var stageT = {};
    S.lineup.forEach(function (sl, idx) {
      if (!sl) return;
      var tt = r.acts[idx] ? r.acts[idx].t : 0;
      if (sl.a) stageT[sl.a] = Math.max(stageT[sl.a] === undefined ? -1 : stageT[sl.a], tt);
      if (sl.b) stageT[sl.b] = Math.max(stageT[sl.b] === undefined ? -1 : stageT[sl.b], tt);
    });
    roster().forEach(function (n) {
      var c = S.cast[n]; if (!c) return;
      c.fa = Math.max(0, (c.fa || 0) - 1);
      if (c.ren < 2) return;
      /* 满值回落只惩罚"没上台"和"没演好"（小呲牙及以下）；
         演到 大咔嚓 以上就稳住——否则押中 +1 隔夜就被吃掉，押中了跟没押一样。 */
      var tt = stageT[n];
      if (tt === undefined || tt <= 3) {
        if (Math.random() < 0.45) c.ren = 1;
      }
    });
    /* 返场：嗓子哑到明晚，明晚那一场发挥要挨 2 点 */
    if (!r.back && r.acts[4].t >= 6) {
      var sq = S.lineup[4];
      [sq.a, sq.b].forEach(function (n) {
        if (n && S.cast[n]) S.cast[n].fa = 2;
      });
    }

    /* 科班：每夜发练功券，练谁由你点（不再随机撒点） */
    S.quota = S.up.school || 0;

    /* 押的是攒底那一对，红的是他们、丢人的也是他们——不连坐开场说单口的 */
    if (r.bet) {
      var dv = r.bet.win ? 1 : -1;
      var sb = S.lineup[4];
      if (sb) [sb.a, sb.b].forEach(function (n) {
        if (n && S.cast[n]) S.cast[n].ren = clamp(S.cast[n].ren + dv, -2, 2);
      });
      if (!S.bets) S.bets = { n: 0, w: 0, net: 0 };
      S.bets.n++;
      if (r.bet.win) S.bets.w++;
      S.bets.net += Math.round(r.bet.delta);
    }

    /* 连演：开门就续上，回场就断。票价按它涨，账房记最长那一串 */
    if (r.back) {
      S.streak = 0;
    } else {
      S.streak = (S.streak || 0) + 1;
      S.bestStreak = Math.max(S.bestStreak || 0, S.streak);
    }

    /* 累计净利每跨一万，收场时提一次打赏（同一档只提一次，记在 S.rwSeen） */
    var t0 = S.total || 0;
    S.total = t0 + Math.round(r.net);
    var mNow = Math.floor(S.total / MIL), mOld = Math.floor(t0 / MIL);
    if (mNow > mOld && mNow > (S.rwSeen || 0)) G.milArm = mNow;
    S.history.unshift({
      d: S.day + (S.season > 1 ? '/' + S.season : ''),
      net: Math.round(r.net), occ: Math.round(r.occ), back: !!r.back,
      t: r.back ? -1 : r.acts[4].t, sk: S.streak || 0
    });
    if (S.history.length > 50) S.history.length = 50;

    S.day++;
    S.nights++;
    if (S.day > 30) { S.day = 1; S.season++; }
    bust();
    /* 欠到这个份上，园子就撑不住了：真结束，不是数字游戏 */
    S.broke = S.cash < BROKE_LINE ? 1 : 0;
    pushStreet(r);
  }

  /* 把门面上的数字送到街上（招牌、字号、座位、最近一夜），换回这条街的邻居 */
  function pushStreet(r) {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkPut) return;
    var s5 = S.lineup[4];
    var pair = s5 ? (s5.b ? s5.a + '·' + s5.b : s5.a) : '';
    C.parkPut({
      name: S.name,
      sign: Math.round(S.sign), lv: S.level, seats: S.seats,
      occ: Math.round((r || (S.history && S.history[0]) || {}).occ || 0),
      net: Math.round((r || (S.history && S.history[0]) || {}).net || 0),
      nights: S.nights, total: S.total || 0, pair: pair
    }).then(function (d) {
      if (d && d.ok && d.list) {
        setStreet(d.list, S.level, Math.round(S.sign), d.n, d.avg);
        if (root) { render(); pullBoard(); }
      }
    });
  }
  function pullBoard() {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkBoard) return;
    C.parkBoard(50).then(function (d) {
      if (d && d.ok) {
        BORD = { n: Math.max(0, +d.n || 0), list: d.list || [], me: d.me || null, at: Date.now() };
        if (root) render();
      }
    });
  }
  function pullStreet() {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkStreet) return;
    C.parkStreet(S.level, Math.round(S.sign)).then(function (d) {
      if (d && d.ok && d.list) {
        setStreet(d.list, S.level, Math.round(S.sign), d.n, d.avg);
        if (root) render();
      }
    });
  }

  /* 练功：指定一个人，补他最短那一项 */
  function trainOne(n) {
    if (!n || !D[n]) return false;
    if ((S.quota || 0) <= 0) return false;
    var v = dims(n), p = potOf(n), best = 99, bi = -1;
    for (var i = 0; i < 5; i++) { if (v[i] < p[i] && v[i] < best) { best = v[i]; bi = i; } }
    if (bi < 0) return false;
    if (!S.train[n]) S.train[n] = [0, 0, 0, 0, 0];
    S.train[n][bi] = (S.train[n][bi] || 0) + 1;
    S.quota--;
    bust(); persist();
    return true;
  }

  /* ================= 渲染 ================= */
  function mount(box) {
    if (!bindStore()) { box.innerHTML = '<div class="p2-wait">收藏还没读出来，稍后重进这个页签</div>'; return; }
    bust();
    root = box;
    root.innerHTML = '<div class="p2">'
      + '<div class="p2-hud" id="p2Hud"></div>'
      + '<div class="p2-nav" id="p2Nav">'
      + '<button data-tab="bill">戏 单</button>'
      + '<button data-tab="troupe">班 子</button>'
      + '<button data-tab="house">园 子</button>'
      + '<button data-tab="book">账 房</button>'
      + '</div>'
      + '<div class="p2-body" id="p2Body"></div>'
      + '<div class="p2-foot" id="p2Foot"></div>'
      + '</div>';
    render();
    pullStreet();
    pullBoard();
    pullHolds();
    pullNews();
    if ((S.guide || 0) < GUIDE.length) showGuide();
    /* 上次跨了档却没来得及弹（关页 / 换设备），进园子补一次 */
    else {
      var mm = Math.floor((S.total || 0) / MIL);
      if (mm > (S.rwSeen || 0)) showMilestone(mm);
    }
  }

  function render() {
    if (!root || !el('p2Body')) return;
    /* 后台拉榜/拉街回来会重画整页，正在搜索的那一格不能丢焦点 */
    var act = document.activeElement;
    var keep = (act && act.dataset && act.dataset.sq)
      ? { id: act.id, s: act.selectionStart, e: act.selectionEnd } : null;
    paintHud();
    var nav = el('p2Nav').children;
    for (var i = 0; i < nav.length; i++) {
      nav[i].className = nav[i].dataset.tab === G.tab ? 'on' : '';
    }
    if (G.tab === 'bill') { vBill(); }
    else if (G.tab === 'troupe') { el('p2Body').innerHTML = vTroupe(); el('p2Foot').innerHTML = footTroupe(); }
    else if (G.tab === 'house') { el('p2Body').innerHTML = vHouse(); el('p2Foot').innerHTML = footHouse(); }
    else { el('p2Body').innerHTML = vBook(); el('p2Foot').innerHTML = footBook(); }
    if (keep) {
      var kk = el(keep.id);
      if (kk) {
        try { kk.focus({ preventScroll: true }); kk.setSelectionRange(keep.s, keep.e); } catch (e2) { }
      }
    }
  }

  function paintHud() {
    var lv = levelOf(S.sign), cur = LEVELS[lv], nxt = LEVELS[lv + 1];
    var pct = nxt ? clamp((S.sign - cur.sign) / (nxt.sign - cur.sign) * 100, 0, 100) : 100;
    el('p2Hud').innerHTML = ''
      + '<div class="p2-title"><b id="p2Name" title="点一下改园名">' + esc(S.name) + '</b>'
      + '<span class="p2-seal">' + cur.n + '</span></div>'
      + '<div class="p2-hud-r">'
      + '  <div><i>洋</i><b class="' + (S.cash < 0 ? 'neg' : '') + '">' + num(S.cash) + '</b></div>'
      + '  <div><i>夜</i><b>' + S.day + '</b></div>'
      + '  <button class="p2-q" id="p2Help">?</button>'
      + '</div>'
      + '<div class="p2-sign">'
      + '  <div class="p2-sign-t"><span>招牌 <b>' + num(S.sign) + '</b>'
      + (S.streak ? '<i class="p2-sk">连演 ' + S.streak + ' 夜 · 票价 +'
        + Math.round(STREAK_STEP * Math.min(S.streak, STREAK_MAX) * 100) + '%</i>' : '')
      + '</span>'
      + '  <span>' + (nxt ? '到 ' + nxt.sign + ' 可挂匾「' + nxt.n + '」' : '已是最高字号') + '</span></div>'
      + '  <div class="p2-track"><i style="width:' + pct + '%"></i></div>'
      + '</div>';
  }

  /* ---------- 戏单 ---------- */
  /* 一行「现在该干什么」：每次进来先看见它，不用自己找下一步 */
  function nextTip() {
    var empty = 0;
    S.lineup.forEach(function (sl) { if (!sl) empty++; });
    if (empty) return { t: '还差 <b>' + empty + ' 场</b>没人上，点空牌位选人', a: 'lineup' };
    var lv = levelOf(S.sign), nxt = LEVELS[lv + 1];
    if (nxt && S.sign >= nxt.sign && S.cash >= nxt.plaque)
      return { t: '招牌够了，<b>可以挂匾「' + nxt.n + '」</b>', a: 'house' };
    if (S.cash < fixedCost() * 2)
      return { t: '账上紧了：<b>先开锣挣钱</b>，别急着扩座', a: 'play' };
    /* 听腻是直接扣钱的，排在连演前头说 */
    var tired = null;
    for (var q = 1; q < 5; q++) {
      var sq = S.lineup[q];
      if (!sq || !sq.b) continue;
      var pc = freshPct(sq);
      if (pc > 0 && (!tired || pc > tired.p)) tired = { n: sq.a + '·' + sq.b, p: pc };
    }
    if (tired) {
      var on = {};
      S.lineup.forEach(function (s2) { if (s2) { on[s2.a] = 1; if (s2.b) on[s2.b] = 1; } });
      var spare = allPairs().some(function (q2) { return !on[q2[0]] && !on[q2[1]]; });
      return {
        t: '<b>' + esc(tired.n) + '</b> 连着上太久，听腻了 −' + tired.p + '%：'
          + (spare ? '换一对，或点「帮我排」' : '班子里没别人顶上，得去集卡或人市添一对'),
        a: 'lineup'
      };
    }
    if (S.streak >= 3)
      return {
        t: '<b>连演 ' + S.streak + ' 夜</b>，今晚别断（票价 +'
          + Math.round(STREAK_STEP * Math.min(S.streak, STREAK_MAX) * 100) + '%）', a: 'play'
      };
    if (!S.streak) return { t: '排满了，<b>开锣</b>——连演从今天算起', a: 'play' };
    return { t: '排满了，<b>开锣</b>', a: 'play' };
  }
  function todoBar() {
    var tp = nextTip();
    return '<div class="p2-todo" data-todo="' + tp.a + '"><span>' + tp.t + '</span><i>›</i></div>';
  }
  function vBill() {
    var h = rankBar() + todoBar()
      + '<div class="p2-cap"><h4>今 夜 水 牌</h4><span>' + S.seats + ' 座 · 满 '
      + Math.floor(S.seats * 0.15) + ' 位开锣</span></div><div class="p2-plates" id="p2Plates">';

    for (var i = 0; i < 5; i++) {
      var sl = S.lineup[i], inner;
      if (!sl) {
        inner = '<span class="p2-empty-t">' + (i === 0 ? '点这里选一个人（单口 / 快板 / 评书）'
          : i === 4 ? '点这里选一对 · 火 12 以上才压得住' : '点这里选一对') + '</span>';
      } else {
        var d = pairDims(sl), who;
        if (!sl.b) {
          who = '<div class="p2-pn">' + esc(sl.a) + '<span class="s solo">单活</span></div>';
        } else {
          var dou = sl.dou === 'b' ? sl.b : sl.a;
          var peng = sl.dou === 'b' ? sl.a : sl.b;
          who = '<div class="p2-pn">' + esc(dou) + '<span class="s">逗</span>'
            + '<span class="s">·</span>' + esc(peng) + '<span class="s">捧</span></div>';
        }
        var sub = (sl.b ? '默契 ' + moOf(sl.a, sl.b)
            + (sameGuild(sl.a, sl.b) ? '<span class="p2-gm">同门</span>' : '') + '　' : '')
          + '底 ' + d.di + '　火 ' + d.bao;
        var fp = freshPct(sl);
        if (fp > 0) sub += '　<span class="warn">听腻了 −' + fp + '%</span>';
        if (i === 4 && d.bao < 12) sub += '　<span class="warn">火不够，压不住</span>';
        inner = who + '<div class="p2-psub">' + sub + '</div>';
      }
      h += '<div class="p2-plate' + (sl ? '' : ' empty') + (i === 4 ? ' key' : '') + '" data-slot="' + i + '">'
        + '<span class="p2-pno">' + (i + 1) + '</span>'
        + '<span class="p2-ppos">' + POSNAME[i] + '<i>·</i>' + POSSUB[i] + '</span>'
        + '<div class="p2-pwho">' + inner + '</div>'
        + (sl ? dvBars(sl) + '<span class="p2-px" data-clear="' + i + '">×</span>' : '')
        + '</div>';
    }
    h += '</div>';

    if (!S.lineup.every(function (x) { return x; })) {
      var np = allPairs().length, ns = roster().filter(function (n) { return D[n].s; }).length;
      h += '<div class="p2-notice">班子能排 <b>' + np + '</b> 对 · 单活 <b>' + ns + '</b> 个'
        + (np < 4 ? '——<b>不够排四场，去集卡</b>' : '')
        + '<button class="p2-buy" id="p2Auto" style="margin-left:8px">帮我排</button></div>';
    }
    h += '<div class="p2-venue">'
      + '<div class="vt">今 夜 台 口</div>'
      + '<div class="vr">'
      + '<div><b>' + S.mix[0] + '</b><span>池子 · 15 洋</span></div>'
      + '<div><b>' + S.mix[1] + '</b><span>雅座 · 25 洋</span></div>'
      + '<div><b>' + S.mix[2] + '</b><span>单间 · 40 洋</span></div>'
      + '</div>'
      + '<div class="vs">开门门槛 <b>' + Math.floor(S.seats * 0.15) + '</b> 位'
      + '　场租 <b>' + fixedCost() + '</b> 洋'
      + '　单间开启 <b>' + openStart() + '</b> 洋/间</div>'
      + (S.history.length
        ? '<div class="vh">' + S.history.slice(0, 5).reverse().map(function (r) {
          return '<i class="' + (r.back || r.net < 0 ? 'bad' : '') + '" style="height:'
            + clamp(Math.abs(r.net) / 12, 4, 30) + 'px"></i>';
        }).join('') + '<em>近 ' + Math.min(5, S.history.length) + ' 夜</em></div>'
        : '<div class="vh"><em>还没开过锣</em></div>')
      + '</div>';

    el('p2Body').innerHTML = h;
    el('p2Foot').innerHTML = footBill();
  }

  function dvBars(sl) {
    if (!sl) return '';
    var d = pairDims(sl), v = [d.huo, d.liang, d.di, d.wen, d.bao], h = '<div class="p2-dv">';
    for (var i = 0; i < 5; i++) {
      h += '<i class="' + (i === 4 && v[i] < 12 ? 'bad' : '') + '" style="height:'
        + Math.max(3, Math.round(v[i] / 24 * 20)) + 'px"></i>';
    }
    return h + '</div>';
  }

  function footBill() {
    var full = S.lineup.every(function (x) { return x; });
    var line = '';
    if (full) {
      var pre = seatCalc(crowd().got, S.mix);
      var est = pre.gross * 0.95 - WAGE * 5 - fixedCost() - pre.openCost;
      line = '<span>今夜约来 <b>' + Math.round(pre.occ) + '</b> 位</span>'
        + '<span>预估 <b class="' + (est >= 0 ? 'good' : 'bad') + '">' + sgn(est) + ' 洋</b></span>';
    } else {
      var n = S.lineup.filter(function (x) { return !x; }).length;
      line = '<span>还差 <b>' + n + '</b> 场</span><span>' + LEVELS[S.level].n + ' · ' + S.seats + ' 座</span>';
    }
    return '<div class="p2-forecast">' + line + '</div>'
      + '<button class="p2-go" id="p2Play"' + (full ? '' : ' disabled') + '>'
      + (full ? '开 锣' : '水牌没排满') + '</button>';
  }

  /* ---------- 班子 ---------- */
  function vTroupe() {
    var list = roster();
    var lackAll = list.filter(function (n) { return !D[n].s && !partnersInHand(n).length; });
    var h = '<div class="p2-cap"><h4>我 的 班 子</h4><span>上过 ' + (S.nights || 0) + ' 夜</span></div>';
    h += '<div class="p2-notice">台上的一对，只能是<b>真搭过的一对</b>。你手上有他的一半，'
      + '还得有另一半，才排得进戏单。'
      + (lackAll.length ? '下面 <b>' + lackAll.length + '</b> 个人缺搭档——去集卡。' : '') + '</div>';

    /* 闲着的人就是外活：不点开他，玩家不会知道能支出去 */
    var idle = list.filter(function (n) {
      return !isOut(n) && !S.lineup.some(function (sl) { return sl && (sl.a === n || sl.b === n); });
    });
    if (idle.length) {
      h += '<div class="p2-notice">闲着 <b>' + idle.length + '</b> 个人。点开他，能支到外头<b>骑一道</b>——'
        + '外头开一个价，你跟他说一个价。他今夜就不在园子了。</div>';
    }

    h += '<div class="p2-tools">'
      + sBox('p2Q_troupe', SX.troupe, '搜人名 / 团体 / 搭档')
      + '<button class="p2-tool" id="p2Gossip">闲 话<i>后 台</i></button>'
      + ((S.quota || 0) > 0
        ? '<button class="p2-tool" id="p2Train">练 功<i>剩 ' + S.quota + ' 张券</i></button>'
        : '')
      + '</div>';
    h += '<div id="p2TroupeList">' + troupeLists() + '</div>';

    h += '<div class="p2-cap" style="margin-top:16px"><h4>人 市</h4>'
      + '<span>花洋买断，不占收藏</span></div>'
      + '<button class="p2-buy" id="p2Market" style="width:100%;padding:11px">去 人 市 看 看</button>';
    return h;
  }

  /* 名单那几段单独出，搜索时只重画这一段，不动输入框 */
  function troupeLists() {
    var list = roster(), have = ownedSet(), q = SX.troupe;
    var can = [], lack = [], solo = [], hit = 0;
    list.forEach(function (n) {
      if (!hitQ(q, n)) return;
      hit++;
      if (D[n].s) { solo.push(n); return; }
      if (partnersInHand(n).length) can.push(n); else lack.push(n);
    });
    var h = '';
    if (q) {
      h += '<div class="p2-sqh">搜「<b>' + esc(q) + '</b>」：班子里有 <b>' + hit + '</b> 个人对上'
        + (hit ? '' : '——换个字试试，也许他还没进班子') + '</div>';
    }
    if (solo.length || can.length) {
      h += '<div class="p2-cap"><h4>能 上 台</h4><span>柱子从左到右：活 · 量 · 底 · 稳 · 火</span></div>';
      h += '<div class="p2-roster">';
      solo.forEach(function (n) { h += manRow(n, '开场单干'); });
      can.forEach(function (n) { h += manRow(n, '可搭 ' + partnersInHand(n).join(' / ')); });
      h += '</div>';
    }
    if (lack.length) {
      h += '<div class="p2-cap" style="margin-top:16px"><h4>缺 搭 档</h4><span>上不了场</span></div>';
      h += '<div class="p2-roster">';
      lack.forEach(function (n) {
        h += manRow(n, '缺 ' + D[n].p.filter(function (p) { return !have[p]; }).join(' / '));
      });
      h += '</div>';
    }
    return h;
  }

  function paintTroupeLists() {
    var b = el('p2TroupeList');
    if (b) b.innerHTML = troupeLists();
  }

  function manRow(n, sub) {
    var tr = S.train[n];
    var tags = '';
    if (D[n].s) tags += '<span class="tag g">单活</span>';
    if (D[n].p.length > 1) tags += '<span class="tag">' + D[n].p.length + ' 条线</span>';
    if (tr && sum(tr) > 0) tags += '<span class="tag">练 +' + sum(tr) + '</span>';
    if (isOut(n)) tags += '<span class="tag">今夜在外</span>';
    else if ((S.sus && S.sus[n]) > 0) tags += '<span class="tag">记着一笔</span>';
    var off = !D[n].s && !partnersInHand(n).length;
    return '<div class="p2-man' + (off ? ' off' : '') + '" data-man="' + esc(n) + '">'
      + '<div class="p2-ava">' + esc(n.charAt(0)) + '</div>'
      + '<div><div class="p2-mn">' + esc(n) + tags + '</div>'
      + '<div class="p2-msub">人心 <b>' + RENNAME[renOf(n) + 2] + '</b>　' + esc(sub) + '</div></div>'
      + dvBars({ a: n, b: null })
      + '</div>';
  }

  function footTroupe() {
    var np = allPairs().length, q = S.quota || 0;
    return '<div class="p2-forecast" style="margin:0"><span>班子 <b>' + roster().length + '</b> 人</span>'
      + '<span>凑得出 <b>' + np + '</b> 对真搭档</span>'
      + (q ? '<span>练功券 <b>' + q + '</b></span>' : '') + '</div>';
  }

  /* ---------- 街上这几家 ---------- */
  /* 累计净利是这条街的分数：钱花不完没关系，比谁多就行 */
  function shortNum(n) {
    n = Math.round(n || 0);
    if (Math.abs(n) >= 10000) return (n / 10000).toFixed(n >= 100000 ? 0 : 1) + '万';
    return num(n);
  }
  function stRow(nick, sign, me, extra) {
    var tag = me ? '<span class="tag me">我</span>'
      : extra && extra.real ? '<span class="tag">邻</span>' : '';
    var tot = me ? (S.total || 0) : (extra ? extra.total : 0);
    return '<div class="p2-st-row' + (me ? ' me' : '') + '">'
      + '<div class="nm">' + esc(nick) + tag + '</div>'
      + '<div class="sg">' + num(sign) + '</div>'
      + '<div class="oc">' + (tot ? shortNum(tot) : '—') + '</div>'
      + '</div>';
  }
  /* ---------- 江湖榜 ---------- */
  /* 戏单页顶上那一条：一眼看到自己排第几 */
  function rankBar() {
    var me = BORD.me, rk = me && me.rank ? me.rank : 0, n = BORD.n || 0;
    /* 没连上就别占一条：这一条本来就只是「我第几」 */
    if (!n && !rk) return '';
    return '<button class="p2-rank" id="p2Rank">'
      + '<span>江 湖 榜</span>'
      + '<b>' + (rk ? '第 ' + rk + ' 名' : '还没上') + '</b>'
      + '<i>全服 ' + n + ' 家 · 按累计净利</i>'
      + '</button>';
  }
  function bdRow(rk, name, nick, total, me) {
    return '<div class="p2-bd-row' + (me ? ' me' : '') + '">'
      + '<span class="rk">' + rk + '</span>'
      + '<div class="nm"><b>' + esc(name) + '</b>' + (nick ? '<i>' + esc(nick) + '</i>' : '') + '</div>'
      + '<span class="tt">' + shortNum(total) + '</span>'
      + '</div>';
  }
  function boardListHTML() {
    var q = SX.board;
    var myUid = (window.DANG_CLOUD && window.DANG_CLOUD.uid) || '';
    var h = '', shown = {}, n = 0;
    BORD.list.forEach(function (x) {
      var nm = x.name || x.nick || '无名园';
      if (q && String(nm).indexOf(q) < 0 && String(x.nick || '').indexOf(q) < 0) return;
      shown[x.uid] = 1; n++;
      h += bdRow(x.rank, nm, x.nick || '', x.total, x.uid === myUid);
    });
    var me = BORD.me;
    if (me && !shown[me.uid] && (!q || String(me.name || me.nick || '').indexOf(q) >= 0)) {
      if (h) h += '<div class="p2-bd-gap">⋯</div>';
      h += bdRow(me.rank, me.name || me.nick || '我的园子', me.nick || '', me.total, true);
    }
    if (q) {
      return '<div class="p2-sqh">搜「<b>' + esc(q) + '</b>」：榜上 <b>' + n + '</b> 家对上</div>'
        + (h || '<div class="p2-notice">榜上没这个园子。搜的是前五十与你自己。</div>');
    }
    return '<div class="p2-bd-hd"><span>名次</span><span>园 子</span><span>累 计</span></div>' + h;
  }

  function paintBoardList() {
    var b = el('p2BdList');
    if (b) b.innerHTML = boardListHTML();
  }

  function showBoard() {
    var h = '<div class="p2-sh-hd"><b>江 湖 榜</b><button class="p2-sh-x" data-pclose="1">撤</button></div>'
      + '<div class="p2-sh-bd">';
    if (!BORD.n) {
      h += '<div class="p2-notice">还没连上云端，榜单没拉到。</div>'
        + '<button class="p2-go" id="p2BoardRe" style="margin-top:12px">重 新 拉 一 次</button>';
    } else {
      h += sBox('p2Q_board', SX.board, '搜园名 / 昵称')
        + '<div id="p2BdList">' + boardListHTML() + '</div>'
        + '<div class="p2-notice">按累计净利排，全服 <b>' + BORD.n + '</b> 家；'
        + '三十天没开锣的掉榜。改园名点顶上的名字。</div>';
    }
    sheet(h + '</div>');
  }

  /* ---------- 改名 ---------- */
  function showRename() {
    var h = '<div class="p2-sh-hd"><b>给 园 子 起 个 名</b><button class="p2-sh-x" data-pclose="1">撤</button></div>'
      + '<div class="p2-sh-bd">'
      + '<div class="p2-notice">这名字挂在江湖榜上，全服都看得见。最多 ' + NAME_MAX + ' 个字。</div>'
      + '<div class="p2-ren"><input id="p2NameIn" maxlength="' + NAME_MAX + '" value="'
      + esc(S.name) + '" placeholder="园子名"></div>'
      + '<div class="p2-nset">';
    NAME_SET.forEach(function (n) {
      h += '<button data-nm="' + esc(n) + '">' + esc(n) + '</button>';
    });
    h += '</div><button class="p2-go" id="p2NameOk">挂 上 匾</button></div>';
    sheet(h);
    var inp = el('p2NameIn');
    if (inp) { try { inp.focus(); } catch (e) {} }
  }
  function saveName() {
    var inp = el('p2NameIn');
    var v = inp ? String(inp.value || '').replace(/\s+/g, '') : '';
    S.name = v ? v.slice(0, NAME_MAX) : DEF_NAME;
    persist();
    closeSheet();
    render();
    pushStreet(null);
    pullBoard();
  }

  /* 园子页底部：全服江湖榜（前八 + 我），不是只列隔壁几家 */
  function vStreet() {
    var sp = streetPot(), mine = crowd();
    var me = BORD.me, rk = me && me.rank ? me.rank : 0;
    var myUid = (window.DANG_CLOUD && window.DANG_CLOUD.uid) || '';

    var h = '<div class="p2-cap" style="margin-top:16px"><h4>江 湖 榜</h4>'
      + '<span>' + (BORD.n ? '全服 ' + BORD.n + ' 家' : '未连上') + (rk ? ' · 你第 ' + rk : '') + '</span></div>';

    if (!BORD.n) {
      h += '<div class="p2-notice">榜单要联网才看得到。你今夜这条街约来 <b>' + Math.round(sp.pot)
        + '</b> 位，分到 <b>' + Math.round(mine.got) + '</b> 位。</div>';
      return h;
    }

    var shown = {};
    h += '<div class="p2-st"><div class="p2-st-hd"><span>招 牌</span><span>累 计</span></div>';
    BORD.list.slice(0, 8).forEach(function (x) {
      shown[x.uid] = 1;
      h += stRow(x.name || x.nick || '同行', Math.round(x.sign), x.uid === myUid, x);
    });
    if (me && !shown[me.uid]) {
      h += '<div class="p2-st-gap">⋯</div>';
      h += stRow(me.name || me.nick || S.name, Math.round(me.sign), true, { total: me.total });
    }
    h += '</div>';
    h += '<button class="p2-rank wide" id="p2Rank"><span>江 湖 榜</span>'
      + '<b>看 全 部 ' + BORD.n + ' 家</b><i>点一下展开</i></button>';
    h += '<div class="p2-notice">今夜这条街约来 <b>' + Math.round(sp.pot) + '</b> 位，你分到 <b>'
      + Math.round(mine.got) + '</b> 位。全服同字号 <b>' + (sp.n || 1) + '</b> 家，'
      + '真正跟你抢客的是招牌最接近的十来家——榜是全服的，客是分街的。</div>';
    return h;
  }

  /* ---------- 人市：花洋买断一个人，进班子但不占收藏 ---------- */
  function priceOf(n) {
    var s = sum((D[n] && D[n].v) || [10, 10, 10, 10, 10]);
    return Math.round(Math.pow(s, 1.6) * 3 / 100) * 100;
  }
  function rollMarket(force) {
    if (!force && S.market && S.market.length === 6) return S.market;
    var have = ownedSet(), ready = [], solo = [], odd = [], out = [], i;
    Object.keys(D).forEach(function (n) {
      if (have[n]) return;
      /* 没搭档又不是单活的人，买来上不了台，不摆上货架 */
      if (!(D[n].p || []).length && !D[n].s) return;
      if (partnersInHand(n).length) ready.push(n);
      else if (D[n].s) solo.push(n);
      else odd.push(n);
    });
    /* 先摆能跟你手上的人立刻搭上的，再摆单活，最后才是缺搭档的 */
    var banks = [ready, solo, odd];
    var pick = function (arr, k) {
      for (var j = 0; j < k && arr.length; j++) {
        var q = Math.floor(Math.random() * arr.length);
        out.push(arr[q]); arr.splice(q, 1);
      }
    };
    pick(banks[0], 4);
    pick(banks[1], 2);
    while (out.length < 6 && (banks[1].length || banks[2].length)) {
      if (banks[1].length) pick(banks[1], 1); else pick(banks[2], 1);
    }
    S.market = out;
    persist();
    return out;
  }
  function holdTag(H, mine) {
    if (mine) return '<span class="p2-own">你 的 人</span>';
    if (H) return '<span class="p2-po">' + esc(String(H.nick || '同行').slice(0, 6)) + ' 的</span>';
    return '';
  }
  /* 搜的是整条街，不限于摆出来的那六个——反正「换一批」本来就不要钱 */
  function marketQuery(q) {
    var have = ownedSet(), out = [];
    Object.keys(D).forEach(function (n) {
      var d = D[n];
      if (have[n]) return;
      if (!(d.p || []).length && !d.s) return;
      if (!hitQ(q, n)) return;
      out.push(n);
    });
    out.sort(function (a, b) {
      var ra = partnersInHand(a).length ? 0 : D[a].s ? 1 : 2;
      var rb = partnersInHand(b).length ? 0 : D[b].s ? 1 : 2;
      if (ra !== rb) return ra - rb;
      return sum(dims(b)) - sum(dims(a));
    });
    return out;
  }

  function marketListHTML() {
    var q = SX.market, me = meUid();
    var all = q ? marketQuery(q) : (rollMarket() || []);
    var list = all.slice(0, 40);
    var h = '';
    if (q) {
      h += '<div class="p2-sqh">搜「<b>' + esc(q) + '</b>」：整条街有 <b>' + all.length + '</b> 个'
        + (all.length > list.length ? '，先摆前 ' + list.length + ' 个' : '') + '</div>';
    }
    if (!list.length) {
      return h + '<div class="p2-notice">' + (q ? '没这号人——要么已经在班子里，要么他没搭过任何人。'
        : '这条街上没有能挖的人了。') + '</div>';
    }
    /* 摆在眼前这批里有没有他的搭档：有就直说，省得买了人搭不上 */
    var inList = {};
    all.forEach(function (x) { inList[x] = 1; });
    h += '<div class="p2-pick">';
    list.forEach(function (n) {
      var p = priceOf(n), v = dims(n), H = holdOf(n), mine = !!(H && H.uid === me);
      var cost = mine ? 0 : (H ? Math.ceil(H.price * 1.5) : p);
      var can = S.cash >= cost;
      var ready = partnersInHand(n);
      var mate = (D[n].p || []).filter(function (x) { return inList[x]; })[0];
      var line2 = ready.length ? '能跟 ' + ready.join(' / ') + ' 搭'
        : D[n].s ? '一个人就能开场'
          : mate ? '他的搭档 <b>' + esc(mate) + '</b> 也在人市' : '搭档还没集到';
      /* 右侧露出他最弱那一项：买谁不买谁，看短板比看总价快 */
      var mv = Math.min.apply(null, v), mk = ['活', '量', '底', '稳', '火'][v.indexOf(mv)];
      h += '<div class="p2-pi' + (can && !mine ? ' hot' : '') + (can ? '' : ' poor')
        + '" data-hire="' + esc(n) + '">'
        + '<div class="p2-ava">' + esc(n.charAt(0)) + '</div>'
        + '<div><div class="p2-mn">' + esc(n) + holdTag(H, mine) + '</div>'
        + '<div class="p2-msub">' + (H && !mine ? '撬价 ' : '买断 ')
        + '<b>' + num(cost) + '</b> 洋 · ' + line2 + '</div></div>'
        + (mine ? '<span class="st dim">在 班</span>'
          : '<span class="st dim">' + mk + ' ' + mv + '</span>')
        + '</div>';
    });
    h += '</div>';
    h += q
      ? '<button class="p2-mini" data-sclear="p2Q_market" style="width:100%;padding:8px;margin-top:10px">看 摆 出 来 的 那 批</button>'
      : '<button class="p2-buy" id="p2Reroll" style="width:100%;padding:10px;margin-top:10px">换 一 批</button>';
    return h;
  }

  function paintMarketList() {
    var b = el('p2MarketList');
    if (b) b.innerHTML = marketListHTML();
  }

  function showMarket() {
    var h = '<div class="p2-sh-hd"><b>人 市</b><button class="p2-sh-x" data-pclose="1">撤</button></div>'
      + '<div class="p2-sh-bd">'
      + '<div class="p2-notice">买断一个人进班子，不占收藏。角儿全服只有一份——被别家记住的，'
      + '只能按 <b>1.5 倍</b>撬，撬价三成记到原主账上。</div>'
      + sBox('p2Q_market', SX.market, '搜人名 / 团体 / 搭过的人')
      + '<div id="p2MarketList">' + marketListHTML() + '</div>'
      + '</div>';
    sheet(h);
  }

  function doHire(n, p) {
    S.cash -= p;
    S.bought[n] = 1;
    S.market = null;
    bust(); persist(); render();
    pullHolds(function () { showMarket(); });
    toast('买断了 ' + n);
  }
  function buyMan(n) {
    if (!D[n]) return;
    var C = window.DANG_CLOUD, H = holdOf(n), mine = !!(H && H.uid === meUid());
    if (mine) { toast('这已经是你的人了'); return; }
    if (H) { poachMan(n); return; }

    var p = priceOf(n);
    if (S.cash < p) { toast('洋不够，先演几夜'); return; }
    /* 先问服务端：这角儿有没有刚被别家记住，别本地白花一笔 */
    if (C && C.parkHire) {
      C.parkHire(n, p).then(function (r) {
        if (r && r.code === 'held') {
          pullHolds(function () { showMarket(); });
          toast('刚被 ' + (r.nick || '同行') + ' 记住了，只能撬');
          return;
        }
        if (r && r.code === 'full') { toast('最多记三个人，先放走一个'); return; }
        doHire(n, p);
      });
      return;
    }
    doHire(n, p);
  }
  function poachMan(n) {
    var C = window.DANG_CLOUD, H = holdOf(n);
    var cost = H ? Math.ceil(H.price * 1.5) : priceOf(n);
    if (S.cash < cost) { toast('撬价 ' + num(cost) + ' 洋，还差一点'); return; }
    if (!C || !C.parkPoach) { toast('云端没连上，撬不动'); return; }
    C.parkPoach(n).then(function (r) {
      if (!r || !r.ok) {
        var m = { cool: '刚被撬过，等一分钟', own: '这已经是你的人', gone: '人市上没这号了' };
        toast(m[r && r.code] || '没撬成');
        pullHolds(function () { showMarket(); });
        return;
      }
      S.cash -= cost;
      S.bought[n] = 1;
      S.market = null;
      S.poach = (S.poach || 0) + 1;
      bust(); persist(); render();
      pullHolds();
      sheet('<h3>撬来了</h3><div class="sub">' + esc(n) + ' 现在在你这儿</div>'
        + '<div class="p2-bk" style="margin-top:8px">'
        + '<div class="p2-row"><span class="d">出手</span><span class="v bad">−' + num(cost) + '</span></div>'
        + '<div class="p2-row"><span class="d">原主拿到让台费</span><span class="v">' + num(r.comp || 0) + '</span></div>'
        + '</div>'
        + '<p>下次别人想撬他，得先出 <b>' + num(r.price || 0) + ' 洋</b>。</p>'
        + '<button class="btn" onclick="__close()">收好</button>');
    });
  }

  /* ---------- 骑一道 ----------
     外头来请人，报一个价；你跟他说另一个价，差的自己留着。
     钱不多不少，够疼：他今夜不在园子，戏单上那一场就得换人。
     蔓越旺越有人给他递话——所以"捂"这件事，越大的角儿越捂不住。 */
  /* 天数按"季 + 夜"一起记：不然上一季第 1 夜派走的人，这一季第 1 夜还算在外头 */
  function dayKey() { return (S.season || 1) * 100 + (S.day || 1); }
  function isOut(n) { return !!(S.out && S.out[n] === dayKey()); }
  function rideOutToday() {
    var c = 0, dk = dayKey();
    Object.keys(S.out || {}).forEach(function (n) { if (S.out[n] === dk) c++; });
    return c;
  }
  function rideQuote(n) {
    var v = dims(n), s = sum(v);
    var base = 40 + v[4] * 5 + s * 1.1;
    /* 字号大的园子，外头来请的价也高一分 */
    var lv = 1 + 0.10 * (S.level || 0);
    /* 被他记过账的，得抬价才请得动 */
    var sus = 1 + 0.15 * ((S.sus && S.sus[n]) || 0);
    return Math.round(base * lv * sus / 5) * 5;
  }
  function rideRisk(n, tier) {
    if (!tier.risk) return 0;
    var v = dims(n);
    /* 火越旺越有人递话；稳的自己也听得出行情 */
    var mul = 1 + Math.max(0, v[4] - 12) / 32 + Math.max(0, v[3] - 12) / 40;
    return clamp(tier.risk * mul, 0, 0.8);
  }
  /* 把某个人支走之后，班子还凑不凑得出四对 + 一个单活（五场满） */
  function rideRoom(excl) {
    var ps = allPairs().filter(function (p) {
      return p[0] !== excl && p[1] !== excl && !isOut(p[0]) && !isOut(p[1]);
    }).map(function (p) {
      return {
        a: p[0], b: p[1],
        sc: pairScore(p[0], p[1]) * freshRank({ a: p[0], b: p[1] })
      };
    }).sort(function (x, y) { return y.sc - x.sc; });
    var used = {}, c = 0;
    ps.forEach(function (q) {
      if (used[q.a] || used[q.b]) return;
      used[q.a] = 1; used[q.b] = 1; c++;
    });
    var solo = roster().some(function (x) { return D[x].s && x !== excl && !isOut(x); });
    return c >= 4 && solo;
  }
  function showRide(n) {
    if (!D[n]) return;
    var R = rideQuote(n), left = RIDE_MAX - rideOutToday();
    var h = '<div class="p2-sh-hd"><b>骑 一 道</b><button class="p2-sh-x" data-pclose="1">撤</button></div>'
      + '<div class="p2-sh-bd">'
      + '<div class="p2-notice">' + esc(n) + ' 今夜去外头使活，外头开到 <b>' + num(R) + ' 洋</b>。'
      + '你跟他报多少，差的那点你自己留着——这叫<b>捂杵</b>。</div>';
    if (isOut(n)) {
      h += '<div class="p2-notice">他今夜已经在外头了。</div>';
    } else if (!rideRoom(n) && S.lineup.some(function (sl) { return sl && (sl.a === n || sl.b === n); })) {
      h += '<div class="p2-notice">他今夜在水牌上，走了就少一场——班子里没人顶得上，'
        + '得先去集卡或人市添一个人。</div>'
        + '<button class="p2-buy" id="p2Market" style="width:100%;padding:10px;margin-top:8px">去 人 市 添 一 个</button>';
    } else if (left <= 0) {
      h += '<div class="p2-notice">今夜已经派了 <b>' + RIDE_MAX + '</b> 个出去，再多外头也吃不下。</div>';
    } else {
      h += '<div class="p2-pick">';
      RIDE_TIER.forEach(function (t) {
        var keep = Math.round(R * t.cut / 5) * 5, say = R - keep;
        var p = rideRisk(n, t);
        h += '<div class="p2-pi' + (t.cut === 0 ? ' hot' : '') + '" data-rwho="' + esc(n)
          + '" data-rtier="' + t.k + '">'
          + '<div class="p2-ava">' + esc(t.f) + '</div>'
          + '<div><div class="p2-mn">' + t.n + '</div>'
          + '<div class="p2-msub">跟他报 <b>' + num(say) + '</b> 洋 · 你留 <b>'
          + (keep ? num(keep) : '0') + '</b></div></div>'
          + '<span class="st dim">' + (t.cut === 0 ? '人心 +1' : '听出来 ' + Math.round(p * 100) + '%') + '</span>'
          + '</div>';
      });
      h += '</div>';
      h += '<div class="p2-notice">蔓越旺，越有人给他递话。真被听出来，钱得当场补回去，人心也掉一档。'
        + '他今夜不在园子，戏单上他那场得换人。今夜还能派 <b>' + left + '</b> 个人。</div>';
    }
    sheet(h + '</div>');
  }
  function doRide(n, tk) {
    if (!D[n]) return;
    if (roster().indexOf(n) < 0) { toast('他不在你班子里'); return; }
    if (isOut(n)) { toast('他今夜已经在外头了'); return; }
    if (rideOutToday() >= RIDE_MAX) { toast('今夜已经派了 ' + RIDE_MAX + ' 个，外头也吃不下'); return; }
    var tier = null;
    RIDE_TIER.forEach(function (x) { if (x.k === tk) tier = x; });
    if (!tier) return;

    var R = rideQuote(n);
    var keep = Math.round(R * tier.cut / 5) * 5;
    var say = R - keep;
    /* 他今夜不在园子：占着的那一场先撤下来。撤了排不满就不让派——不能把水牌弄成死局 */
    var vac = -1;
    S.lineup.forEach(function (sl, i) { if (sl && (sl.a === n || sl.b === n)) vac = i; });
    if (vac >= 0 && !rideRoom(n)) {
      toast('他这一走，水牌就排不满了——先添一个人');
      return;
    }
    S.out[n] = dayKey();
    if (vac >= 0) { S.lineup[vac] = null; if (vac === 4) G.bet = null; }

    var p = rideRisk(n, tier);
    var caught = keep > 0 && Math.random() < p;
    var got = caught ? 0 : keep;
    S.cash += got;
    S.total = (S.total || 0) + got;
    S.ride = (S.ride || 0) + 1;
    S.kept = (S.kept || 0) + got;
    if (caught) {
      S.sus[n] = (S.sus[n] || 0) + 1;
      if (S.cast[n]) S.cast[n].ren = clamp(S.cast[n].ren - 1, -2, 2);
    } else if (!tier.cut) {
      if (S.cast[n]) S.cast[n].ren = clamp(S.cast[n].ren + 1, -2, 2);
      S.sign += 3;
    }
    persist(); render(); pushStreet(null);
    showRideOut({ n: n, R: R, say: say, keep: keep, got: got, caught: caught, p: p, vac: vac, cut: tier.cut });
  }
  function showRideOut(x) {
    var h = '<div class="p2-sh-hd"><b>' + (x.caught ? '被 听 出 来 了' : '骑 完 一 道')
      + '</b><button class="p2-sh-x" data-pclose="1">收</button></div>'
      + '<div class="p2-sh-bd">'
      + line('外头给的', num(x.R) + ' 洋')
      + line('你跟他报的', num(x.say) + ' 洋')
      + line('你留下的', x.got ? '+' + num(x.got) + ' 洋' : '0 洋', x.got ? 'good' : 'bad');
    if (x.caught) {
      h += '<div class="p2-ban bad"><b>他回来就问</b>：外头给的是 ' + num(x.R) + ' 洋，你跟他说的只有 '
        + num(x.say) + '。这 <b>' + num(x.keep) + ' 洋</b>当场补给他，人心掉一档。他心里记下了这笔账——'
        + '下回再请他出去，价得往上抬。</div>';
    } else if (x.cut) {
      h += '<div class="p2-ban good">他拿着 ' + num(x.say) + ' 洋走了，没多问。差的 <b>'
        + num(x.keep) + ' 洋</b>进了你的账。</div>';
    } else {
      h += '<div class="p2-ban good">照实给的。他记你这份情——人心 +1，招牌 +3。</div>';
    }
    if (x.vac >= 0) {
      h += '<div class="p2-ban"><b>' + POSNAME[x.vac] + ' 空出来了</b>：他今夜不在园子，开锣前得另找人顶上。</div>';
    }
    h += '<button class="p2-go" data-pclose="1" style="margin-top:12px">收 好</button></div>';
    sheet(h);
  }

  /* ---------- 园子 ---------- */
  function vHouse() {
    var lv = levelOf(S.sign), cur = LEVELS[lv], nxt = LEVELS[lv + 1];
    var h = '';

    h += '<div class="p2-crest">'
      + '<div class="big">' + cur.n + '</div>'
      + '<div class="sm">' + S.seats + ' 个座位 · 满 ' + Math.floor(S.seats * 0.15) + ' 位开锣'
      + ' · 场租 ' + fixedCost() + ' 洋/夜</div>';
    if (nxt) {
      var okSign = S.sign >= nxt.sign, okCash = S.cash >= nxt.plaque;
      var cg = Math.round(crowd().got);
      h += '<div class="nx">挂匾「<b>' + nxt.n + '</b>」：招牌 ' + nxt.sign + '（现在 ' + num(S.sign) + '）'
        + '　+ 匾银 <b>' + num(nxt.plaque) + '</b></div>'
        + '<div class="nx" style="border:0;padding-top:4px;margin-top:0">'
        + '现在约来 <b>' + cg + '</b> 位，手上 <b>' + S.seats + '</b> 座'
        + (cg > S.seats * 1.05 ? '——<b>坐不下了，该扩</b>' : cg < S.seats * 0.8 ? '——<b>还坐不满，别急着扩</b>' : '——刚好')
        + '。挂匾后票价涨 <b>8%</b></div>'
        + '<button class="p2-buy" id="p2Plaque" style="margin-top:9px;width:100%;padding:10px"'
        + (okSign && okCash ? '' : ' disabled') + '>'
        + (!okSign ? '招牌还差 ' + Math.ceil(nxt.sign - S.sign) : !okCash ? '匾银不够' : '挂 匾 · 升 ' + nxt.n)
        + '</button>';
    } else {
      h += '<div class="nx">已是最高字号。这条街上的客，都认你的招牌了。</div>';
    }
    h += '</div>';

    h += '<div class="p2-cap"><h4>园 子 里 的 设 施</h4><span>花钱的地方都在这</span></div>';
    FAC.forEach(function (f) {
      var l = S.up[f.k] || 0, mx = f.cost.length;
      var maxed = l >= mx;
      var price = maxed ? 0 : f.cost[l];
      h += '<div class="p2-up' + (maxed ? ' max' : '') + '">'
        + '<div><h5>' + f.n + '<i>' + f.sub + '</i></h5>'
        + '<div class="p2-lvl">';
      for (var i = 0; i < mx; i++) h += '<i class="' + (i < l ? 'on' : '') + '"></i>';
      h += '</div></div>'
        + (maxed ? '<span class="p2-buy" style="border:0;background:none;color:#6d5f4e">满级</span>'
          : '<button class="p2-buy" data-fac="' + f.k + '"' + (S.cash >= price ? '' : ' disabled') + '>'
          + num(price) + ' 洋</button>')
        + '<p class="tip">' + f.tip + '</p>'
        + '<p class="now">' + f.now(l) + (maxed ? '' : '<span> → ' + f.nxt(l) + '</span>') + '</p>'
        + '</div>';
    });
    h += vStreet();
    return h;
  }

  function footHouse() {
    return '<div class="p2-forecast" style="margin:0"><span>洋 <b>' + num(S.cash) + '</b></span>'
      + '<span>招牌 <b>' + num(S.sign) + '</b> · ' + LEVELS[S.level].n + '</span></div>';
  }

  /* ---------- 账房 ---------- */
  function vBook() {
    var h = '<div class="p2-cap"><h4>这 一 季 的 流 水</h4><span>最近 ' + Math.min(12, S.history.length) + ' 夜</span></div>';
    if (!S.history.length) {
      h += '<div class="p2-notice">还没开过锣。排满五场，回来看这一夜的账。</div>'
        + '<div class="p2-cap" style="margin-top:14px"><h4>一 夜 的 账 怎 么 算</h4><span>开锣时也给你列一遍</span></div>'
        + '<div class="p2-bk">'
        + '<div class="p2-row"><span class="d">毛票房</span><span class="t">座位分池子 / 雅座 / 单间，各卖各价</span></div>'
        + '<div class="p2-row"><span class="d">抽头</span><span class="t">票房里扣掉 5%</span></div>'
        + '<div class="p2-row"><span class="d">工钱</span><span class="t">五场各付一份，人越多越贵</span></div>'
        + '<div class="p2-row"><span class="d">场租</span><span class="t">座越多越贵，开场就欠着</span></div>'
        + '<div class="p2-row"><span class="d">单间开启</span><span class="t">每开一间先垫茶水钱</span></div>'
        + '</div>'
        + '<div class="p2-notice" style="margin-top:10px">押底是另外一本：押中了按赔率另算一笔，押空了这一夜只剩票钱。'
        + '排好五场，在戏单页点「开锣」能先看一眼估算。</div>';
    } else {
      var backs = 0, best = -1e9, worst = 1e9, occSum = 0, n = 0;
      S.history.forEach(function (r) {
        if (r.back) backs++; else { n++; occSum += r.occ; }
        best = Math.max(best, r.net); worst = Math.min(worst, r.net);
      });
      var tot = S.total || 0;
      h += '<div class="p2-bk">';
      S.history.slice(0, 12).forEach(function (r) {
        h += '<div class="p2-row' + (r.back ? ' back' : '') + '">'
          + '<span class="d">第 ' + esc(r.d) + ' 夜</span>'
          + '<span class="t">' + (r.back ? '回场' : r.occ + ' 位 · 攒底 ' + TIERNAME[r.t]) + '</span>'
          + '<span class="v ' + (r.net >= 0 ? 'good' : 'bad') + '">' + sgn(r.net) + '</span></div>';
      });
      h += '</div>';

      h += '<div class="p2-cap" style="margin-top:16px"><h4>总 账</h4><span>全部 ' + S.nights + ' 夜</span></div>';
      h += line('累计净利', sgn(tot) + ' 洋', tot >= 0 ? 'good' : 'bad')
        + line('均夜', (S.nights ? Math.round(tot / S.nights) : 0) + ' 洋')
        + line('押底战绩', S.bets.n
          ? (S.bets.n + ' 押 ' + S.bets.w + ' 中（' + Math.round(S.bets.w / S.bets.n * 100) + '%）· '
            + (S.bets.net >= 0 ? '+' : '−') + num(Math.abs(S.bets.net)) + ' 洋')
          : '还没押过')
        + (S.ride ? line('骑一道', S.ride + ' 道 · 捂着 ' + num(S.kept || 0) + ' 洋') : '')
        + line('场均上座', n ? Math.round(occSum / n) + ' 位' : '—')
        + line('连演', (S.streak || 0) + ' 夜 · 最长 ' + (S.bestStreak || 0)
          + (S.streak ? '（票价 +' + Math.round(STREAK_STEP * Math.min(S.streak, STREAK_MAX) * 100) + '%）' : ''))
        + line('最好一晚', sgn(best) + ' 洋', 'good')
        + line('最惨一晚', sgn(worst) + ' 洋', worst < 0 ? 'bad' : '')
        + line('回场', backs + ' 次' + (backs ? '（白过 ' + backs + ' 夜）' : ''));
    }
    return h;
  }

  function footBook() {
    return '<div class="p2-forecast" style="margin:0"><span>' + LEVELS[S.level].n + ' · 第 ' + S.season + ' 季</span>'
      + '<span>戏台日 ' + S.nights + '</span></div>';
  }

  function line(k, v, cls) {
    return '<div class="p2-line' + (cls ? ' ' + cls : '') + '"><span>' + k + '</span>'
      + '<b class="' + (cls || '') + '">' + v + '</b></div>';
  }

  /* ================= 弹层 ================= */
  function mask() {
    var m = el('p2Mask');
    if (!m) {
      m = document.createElement('div');
      m.id = 'p2Mask'; m.className = 'p2-mask';
      document.body.appendChild(m);
      m.addEventListener('click', function (e) {
        if (e.target === m) {
          if (m.classList.contains('p2-gmask')) {
            m.classList.remove('on'); m.classList.remove('p2-gmask');
            if (S) { S.guide = GUIDE.length; persist(); }
            clearLit();
            return;
          }
          closeSheet();
        }
      });
    }
    return m;
  }
  function sheet(html) {
    var m = mask();
    m.classList.remove('p2-gmask');
    m.innerHTML = '<div class="p2-sheet">' + html + '</div>';
    m.classList.add('on');
  }
  function closeSheet() {
    var m = el('p2Mask');
    var sh = m && m.querySelector('.p2-sheet');
    var after = function () {
      if (m) {
        m.classList.remove('on');
        m.classList.remove('p2-gmask');
        m.classList.remove('mClosing');
      }
      if (sh) sh.classList.remove('mOut');
      /* 收场之后才提打赏：不压着结算页，也不跟引导抢 */
      if (G.milArm) { var k = G.milArm; G.milArm = 0; showMilestone(k); }
    };
    /* 走的时候也得有个交代：先抬起来，再撤 */
    if (m && m.classList.contains('on') && sh && !sh.classList.contains('mOut')) {
      sh.classList.add('mOut');
      m.classList.add('mClosing');
      setTimeout(after, 190);
      return;
    }
    after();
  }

  /* ---------- 破万：累计净利每过一万，提一次 ---------- */
  function showMilestone(m) {
    S.rwSeen = m; persist();
    sheet('<div class="p2-sh-hd"><b>破 万 了</b><button class="p2-sh-x" data-pclose="1">关</button></div>'
      + '<div class="p2-sh-bd">'
      + '<div class="p2-mil"><span>累计净利</span><b>' + num(S.total) + '<i>洋</i></b>'
      + '<em>第 ' + m + ' 个一万</em></div>'
      + '<p class="p2-mil-t">制作不易。<b>之前的抽卡与谱系图，还需另购服务器与域名。</b></p>'
      + '<p class="p2-mil-t">没钱的捧个人场，有钱的捧个钱场，辛苦辛苦辛苦。</p>'
      + '<button class="p2-go" id="p2MILPay" style="margin-top:10px">去 打 赏</button>'
      + '<button class="p2-buy" data-pclose="1" style="width:100%;padding:10px;margin-top:8px">知 道 了</button>'
      + '<div class="p2-mil-n">不打赏也能玩全部内容 · 不收费、不换卡、不换概率</div>'
      + '</div>');
  }

  /* ---------- 选人 ---------- */
  function openPick(i) {
    G.slot = i; G.first = null; SX.pick = '';
    paintPick();
  }
  function paintPick() {
    var i = G.slot;
    var sheetHd = '<div class="p2-sh-hd"><b>' + (i === 0 ? '开场 · 只能一个人' : POSNAME[i] + ' · 挑一对')
      + '</b><button class="p2-sh-x" data-pclose="1">撤</button></div><div class="p2-sh-bd">';

    var outs = roster().filter(isOut);
    var outTip = outs.length ? '<div class="p2-notice">今夜在外头的：<b>' + outs.map(esc).join(' / ')
      + '</b>——支出去的人上不了台，明晚才回来。</div>' : '';

    var h = sheetHd;
    if (i === 0) {
      h += '<div class="p2-notice">开场是<b>圆粘子</b>——先把人聚住。只有单口、快板、评书这类一个人使得动的活。</div>';
    } else if (!G.first) {
      h += '<div class="p2-notice">先点一个人，再点他<b>搭过的那一半</b>。搭不了的人不在这个列表里——'
        + '你手上没那一半，就搭不成。</div>';
    } else {
      h += '<div class="p2-notice">已选 <b>' + esc(G.first) + '</b>。跟他真搭过、你手上又有的人：</div>';
    }
    h += outTip
      + sBox('p2Q_pick', SX.pick, i === 0 ? '搜人名' : '搜人名 / 他搭过的人')
      + '<div class="p2-pick" id="p2PickList">' + pickListHTML() + '</div>';
    sheet(h + '</div>');
  }

  /* 只在名单这一块重画：搜索框不重建，光标不跳 */
  function pickListHTML() {
    var i = G.slot, used = {}, q = SX.pick, h = '';
    S.lineup.forEach(function (sl, k) {
      if (!sl || k === i) return;
      used[sl.a] = 1; if (sl.b) used[sl.b] = 1;
    });

    if (i === 0) {
      var solos = roster().filter(function (n) {
        return D[n].s && !used[n] && !isOut(n) && hitQ(q, n);
      });
      if (!solos.length) {
        h += '<div class="p2-notice">' + (q ? '没有叫这个的单活。'
          : '班子里的单活都排上了。要么换下来，要么去集卡。') + '</div>';
      }
      solos.forEach(function (n) { h += piRow(n, '单活', '一个人撑一场'); });
      return h;
    }

    if (!G.first) {
      var cands = roster().filter(function (n) {
        if (used[n] || D[n].s || isOut(n)) return false;
        if (!partnersInHand(n, used).length) return false;
        return hitQ(q, n);
      });
      if (!cands.length) {
        h += '<div class="p2-notice">' + (q ? '这个人搭不上，或者不在你班子。'
          : '班子里的对子都排上了。你可以把别的场次换下来，或者去集卡添人。') + '</div>';
      }
      cands.forEach(function (n) {
        var ps = partnersInHand(n, used);
        h += piRow(n, ps.length + ' 条线', '能搭 ' + ps.join(' / '));
      });
      return h;
    }

    var ps2 = partnersInHand(G.first, used).filter(function (n) { return hitQ(q, n); });
    h += '<div class="p2-pi" data-reset="1"><div class="p2-ava">×</div>'
      + '<div><div class="p2-mn">重选</div><div class="p2-msub">换掉刚才那个人</div></div><span></span></div>';
    if (!ps2.length) h += '<div class="p2-notice">没有他搭得上、你又拿得出的人。</div>';
    ps2.forEach(function (n) {
      h += piRow(n, '搭过', '默契 ' + moOf(G.first, n) + ' 起', true);
    });
    return h;
  }

  function paintPickList() {
    var b = el('p2PickList');
    if (b) b.innerHTML = pickListHTML();
  }

  function piRow(n, st, sub, hot) {
    var v = dims(n);
    return '<div class="p2-pi' + (hot ? ' hot' : '') + '" data-name="' + esc(n) + '">'
      + '<div class="p2-ava">' + esc(n.charAt(0)) + '</div>'
      + '<div><div class="p2-mn">' + esc(n) + '</div>'
      + '<div class="p2-msub">' + esc(sub) + '　活 ' + v[0] + ' 底 ' + v[2] + ' 火 ' + v[4]
      + '　人心 ' + RENNAME[renOf(n) + 2] + '</div></div>'
      + '<span class="st' + (st === '搭过' ? '' : ' dim') + '">' + st + '</span></div>';
  }

  function choose(n) {
    var i = G.slot;
    if (i === 0) {
      S.lineup[0] = { a: n, b: null };
      G.bet = null;
      closeSheet(); persist(); render();
      return;
    }
    if (!G.first) { G.first = n; SX.pick = ''; paintPick(); return; }
    var a = G.first, b = n;
    if (!legal(a, b)) { G.first = null; paintPick(); return; }
    var A = dims(a), B = dims(b);
    var dou = A[0] > B[0] ? a : B[0] > A[0] ? b : (A[1] <= B[1] ? a : b);
    S.lineup[i] = { a: a, b: b, dou: dou === a ? 'a' : 'b' };
    G.first = null; G.bet = null;
    closeSheet(); persist(); render();
  }

  /* 按今晚客流给一套配比：高档留够，剩下全给池子 */
  function bestMix() {
    var came = crowd().got;
    var s2 = clamp(Math.round(came * shareOf(2) * 1.15), 0, S.seats);
    var s1 = clamp(Math.round(came * shareOf(1) * 1.15), 0, S.seats - s2);
    var s0 = S.seats - s1 - s2;
    if (s0 < 0) { s1 = Math.max(0, s1 + s0); s0 = 0; }
    S.mix = [s0, s1, s2];
    persist(); paintPre();
  }

  /* ---------- 开场前：座位 + 押底 ---------- */
  function paintPre() {
    if (!S.lineup.every(function (x) { return x; })) return;
    var total = S.mix[0] + S.mix[1] + S.mix[2];
    var pre = seatCalc(crowd().got, S.mix);
    var est = pre.gross * 0.95 - WAGE * 5 - fixedCost() - pre.openCost;

    var h = '<div class="p2-sh-hd"><b>今 夜 开 场 前</b><button class="p2-sh-x" data-pclose="1">撤</button></div>'
      + '<div class="p2-sh-bd">';

    h += '<div class="p2-sec-t"><b>座 位 怎 么 分</b>'
      + '<span><button class="p2-mini" id="p2Best">按客流配</button>'
      + '<i class="' + (total === S.seats ? '' : 'warn') + '">' + total + ' / ' + S.seats
      + (total === S.seats ? '' : '　差 ' + (S.seats - total)) + '</i></span></div>';
    var sn = ['池子', '雅座', '单间'], sp = [15, 25, 40];
    var sd = ['人多、便宜，一晚上大半是这一档', '贵一点，卖不完有三成肯降一档',
      '最贵、最挑。开一间要 ' + openStart() + ' 洋茶水伙计'];
    for (var i = 0; i < 3; i++) {
      h += '<div class="p2-seat"><div><div class="n">' + sn[i] + '<small>' + sp[i] + ' 洋</small></div>'
        + '<div class="d">' + sd[i] + '<span class="est">估卖 ' + Math.round(pre.u[i]) + ' 个</span></div></div>'
        + '<div class="p2-step">'
        + '<button data-seat="' + i + '" data-v="-1"' + (S.mix[i] <= 0 ? ' disabled' : '') + '>−</button>'
        + '<em>' + S.mix[i] + '</em>'
        + '<button data-seat="' + i + '" data-v="1"' + (total >= S.seats ? ' disabled' : '') + '>+</button>'
        + '</div></div>';
    }

    var gate0 = S.seats * 0.15;
    if (total > 0 && pre.occ < gate0) {
      h += '<div class="p2-ban bad"><b>这么分要回场</b>：坐得下 ' + Math.round(pre.occ)
        + ' 位，不满 ' + Math.floor(gate0) + ' 位。'
        + (S.mix[0] < pre.occ ? '池子座位太少，大半客人进不来。'
          : S.mix[2] > S.seats * 0.5 ? '单间留太多，一间就要养一个伙计，还坐不满。'
            : '贵的那两档留多了，卖不完也不降档。')
        + '点「按客流配」试试。</div>';
    }

    h += '<div class="p2-sec-t"><b>押 不 押 底</b><span>不押也能过夜</span></div>';
    var rg = rangeOf();
    var all = betChance();
    var cache = all.filter(function (x) { return x.p >= 0.10 && x.p <= 0.85; });
    if (cache.length > 3) cache = [cache[0], cache[Math.floor(cache.length / 2)], cache[cache.length - 1]];
    if (!cache.length) cache = all.filter(function (x) { return x.p >= 0.03 && x.p <= 0.95; }).slice(-1);
    G.cache = cache;

    if (rg) {
      h += '<div class="p2-range"><span>这台底今晚能到</span>'
        + '<b>' + TIERNAME[rg.tLo] + ' ~ ' + TIERNAME[rg.tHi] + '</b>'
        + '<i>发挥 ' + Math.round(rg.lo) + '–' + Math.round(rg.hi)
        + (rg.pr > 0.5 ? '　倒二盖底 −' + rg.pr.toFixed(0) : '') + '</i></div>';
    }

    if (!cache.length) {
      h += '<div class="p2-notice">这个攒底够不着开盘线，今晚没得押。换一对火高的来压。</div>';
    } else {
      h += '<div class="p2-bet">';
      /* 金额先定，押注按钮直接写"这注中了能拿多少"，别让人心算赔率 */
      var amtBase = (G.bet && G.bet.amount) || 100;
      cache.forEach(function (x) {
        var odds = (1 - 0.07) / x.p, on = G.bet && G.bet.line === x.line;
        h += '<div class="p2-brow' + (on ? ' on' : '') + '">'
          + '<span class="l">押到「' + TIERNAME[x.line] + '」以上</span>'
          + '<span class="p">' + Math.round(x.p * 100) + '%<i>· 赔 ' + odds.toFixed(1) + '</i></span>'
          + '<button data-line="' + x.line + '" class="' + (on ? 'on' : '') + '">中 +'
          + num(Math.round(amtBase * (odds - 1))) + '</button></div>';
      });
      var amt = amtBase;
      h += '<div class="p2-amt">';
      [100, 500, 2000].forEach(function (a) {
        h += '<button data-amt="' + a + '" class="' + (amt === a ? 'on' : '') + '"'
          + (S.cash < a ? ' disabled' : '') + '>' + a + '</button>';
      });
      h += '</div>';
      if (G.bet) {
        var c2 = cache.filter(function (x) { return x.line === G.bet.line; })[0];
        var odds2 = c2 ? (1 - 0.07) / c2.p : 2;
        var win = Math.round(G.bet.amount * (odds2 - 1));
        h += '<div class="p2-tip">押 <b>' + G.bet.amount + '</b> 洋押「' + TIERNAME[G.bet.line] + '」以上：'
          + '<b class="good">中了 +' + num(win) + '</b>（连本带回 ' + num(G.bet.amount + win) + '），'
          + '空了 −' + num(G.bet.amount) + '。押中攒底两位人心 +1，押空 −1。</div>';
      } else {
        h += '<div class="p2-tip">赔率按他今晚的真实状态算：五维、默契、人心、疲劳、倒二盖底都在里头，抽水 7%。'
          + '左边那个百分比就是真实命中率，不掺水。</div>';
      }
      h += '</div>';
    }

    h += '<div class="p2-sec-t"><b>今 夜 大 概</b><span>不押底的账</span></div>'
      + line('来的观众', Math.round(pre.occ) + ' 位（满 ' + Math.floor(S.seats * 0.15) + ' 位开锣）')
      + line('毛票房', '+' + num(pre.gross))
      + line('开销（开启 + 工钱 + 场租）', '−' + num(pre.openCost + WAGE * 5 + fixedCost()))
      + '<div class="p2-line big"><span>预估净利</span><b class="' + (est >= 0 ? 'good' : 'bad') + '">'
      + sgn(est) + ' 洋</b></div>'
      + '<button class="p2-go" id="p2Roll" style="margin-top:14px"' + (total === S.seats ? '' : ' disabled')
      + '>' + (total === S.seats ? '开 锣' : '座位还差 ' + (S.seats - total) + ' 个') + '</button>';

    sheet(h + '</div>');
  }

  /* ---------- 开演 ---------- */
  function play() {
    if (G.busy) return;
    if (!S.lineup.every(function (x) { return x; })) return;
    if (S.mix[0] + S.mix[1] + S.mix[2] !== S.seats) return;
    G.busy = true;
    var r = runNight();
    /* 必须把 runNight 算出来的押注结果（含胜负）传下去。
       v18 之前传的是 G.bet（只有 line/amount，没有 win），
       于是不管押中押空，结算一律显示"押空"——押中了也以为没中。 */
    var bet = r.bet || G.bet;
    G.bet = null;
    applyResult(r);
    persist();
    render();
    showResult(r, bet);
    G.busy = false;
  }

  function showResult(r, bet) {
    var h = '<div class="p2-sh-hd"><b>' + (r.back ? '回 场' : '掰 把') + '</b>'
      + '<button class="p2-sh-x" data-pclose="1">收</button></div><div class="p2-sh-bd">';

    if (r.back) {
      var lost = Math.max(4, (S.sign + Math.max(4, S.sign * 0.08)) * 0.08);
      h += '<div class="p2-ban bad"><b>回场</b>：只来了 ' + Math.round(r.occ) + ' 位，不够 '
        + Math.floor(r.gate) + ' 位，今晚不开门。票钱全退，演员结半价车钱，戏台日照样过一夜。</div>'
        + line('来的观众', Math.round(r.occ) + ' 位（满 ' + Math.floor(r.gate) + ' 位开锣）')
        + line('票房', '全退，分文不收')
        + line('演员车钱（半价）', '−' + num(r.wage))
        + line('场租水电（减半）', '−' + num(r.fixed))
        + line('今晚净利', sgn(r.net) + ' 洋', r.net >= 0 ? 'good' : 'bad')
        + line('招牌', '−' + Math.round(lost) + '　上台的人心 −1')
        + '<button class="p2-go" data-pclose="1" style="margin-top:14px">进入第 ' + S.day + ' 夜</button>';
      sheet(h + '</div>');
      return;
    }

    /* 押底结果放最上面：一进结算先看见中没中，不用翻到账目那头 */
    if (bet) {
      var got = TIERNAME[r.acts[4].t];
      h += '<div class="p2-verdict ' + (bet.win ? 'win' : 'lose') + '">'
        + '<span>' + (bet.win ? '押 中' : '押 空') + '</span>'
        + '<b>' + (bet.win ? '+' + num(bet.delta) : '−' + num(bet.amount)) + '<i>洋</i></b>'
        + '<em>' + (bet.win
          ? '押「' + TIERNAME[bet.line] + '」以上，攒底给了「' + got + '」'
          : '押「' + TIERNAME[bet.line] + '」以上，只到「' + got + '」')
        + '　·　攒底两位人心 ' + (bet.win ? '+1' : '−1') + '</em>'
        + '</div>';
      try { if (navigator.vibrate) navigator.vibrate(bet.win ? [0, 50, 70, 50] : 35); } catch (e) {}
    }

    h += '<div class="p2-flip">';
    for (var i = 0; i < 5; i++) {
      var t = r.acts[i].t;
      h += '<div class="p2-frow' + (i === 4 && bet && bet.win ? ' hit' : '') + '" style="animation-delay:' + (i * 90) + 'ms">'
        + '<span class="pos">' + POSNAME[i] + '</span>'
        + '<div><div class="tn t' + t + '">' + TIERNAME[t] + '</div>'
        + '<div class="bar"><i style="width:' + ((t + 1) / 8 * 100) + '%"></i></div></div>'
        + '<span class="co">×' + COEF[t].toFixed(2) + '</span></div>';
    }
    h += '</div>';

    /* 下台的人得说两句：最响的那个和最砸的那个，各自开口 */
    var talkers = {};
    if (window.TALK && r.acts && r.acts.length === 5) {
      var bw = 0, ww = 0, a1;
      for (a1 = 1; a1 < 5; a1++) {
        if (r.acts[a1].t > r.acts[bw].t) bw = a1;
        if (r.acts[a1].t < r.acts[ww].t) ww = a1;
      }
      var whoOf = function (i) {
        var sl = S.lineup[i];
        if (!sl) return '';
        if (!sl.b) return sl.a;
        return sl.dou === 'b' ? sl.b : sl.a;
      };
      var say = [], na = whoOf(bw);
      if (na) say.push({ n: na, s: r.acts[bw].t >= 4 ? 'nightGood' : 'nightMid' });
      var nb = whoOf(ww);
      if (nb && nb !== na) say.push({ n: nb, s: r.acts[ww].t <= 2 ? 'nightBad' : 'nightMid' });
      say.forEach(function (x) { talkers[x.n] = 1; });
      if (say.length) {
        h += '<div class="p2-tkq">';
        say.forEach(function (x) {
          h += '<div><b>' + esc(x.n) + '</b><span>'
            + esc(window.TALK.line(x.n, x.s, ctxOf()).text) + '</span></div>';
        });
        h += '</div>';
      }
    }

    /* 散场以后，后台有人嘀咕：同场这些人，一个说另一个 */
    if (window.TALK && window.TALK.gossip) {
      var ppl = [];
      S.lineup.forEach(function (sl) { if (sl) { ppl.push(sl.a); if (sl.b) ppl.push(sl.b); } });
      ppl = ppl.filter(function (x, i) { return x && ppl.indexOf(x) === i; });
      /* 台词区已经开过口的人，闲话里换别人说，别一个人占两处 */
      var quiet = ppl.filter(function (x) { return !talkers[x]; });
      if (quiet.length >= 2) ppl = quiet;
      if (ppl.length >= 2) {
        var ga = ppl[(Math.random() * ppl.length) | 0], gb = ga;
        for (var gi = 0; gi < 6 && gb === ga; gi++) gb = ppl[(Math.random() * ppl.length) | 0];
        var gtx = (gb && gb !== ga) ? window.TALK.gossip(ga, gb, ctxOf(), ppl) : '';
        if (gtx) {
          h += '<div class="p2-gsq"><b>' + esc(ga) + '</b> 散场后说 <b>' + esc(gb)
            + '</b>：' + esc(gtx) + '</div>';
        }
      }
    }

    if (r.pressed > 0) {
      h += '<div class="p2-ban"><b>倒二盖了底</b>：倒二比攒底还火，攒底上台接不住，扣了 '
        + r.pressed.toFixed(1) + ' 点发挥。下次把强的往前挪。</div>';
    }
    if (r.acts[4].t >= 6) {
      h += '<div class="p2-ban good"><b>返场</b>：' + TIERNAME[r.acts[4].t]
        + '，台下不走、鼓掌不歇。票房加一成二，另付 ' + r.encFee + ' 洋返场钱；'
        + '攒底那两位嗓子哑了，明晚这一场发挥少 2 点。</div>';
    }

    /* 老活听腻了：挑最严重那一对说一句，别一次糊一屏 */
    var worst = null;
    for (var q = 1; q < 5; q++) {
      var sq = S.lineup[q];
      if (!sq || !sq.b) continue;
      var fn = freshOf(sq.a, sq.b), fpc = freshPct(sq);
      if (fpc > 0 && (!worst || fpc > worst.p)) worst = { n: sq.a + '·' + sq.b, d: fn, p: fpc };
    }
    if (worst) {
      h += '<div class="p2-ban"><b>老活</b>：' + esc(worst.n) + ' 连着上了 ' + worst.d
        + ' 夜，台下听腻了，发挥已经掉 ' + worst.p + '%。换一对上，或者让他歇一夜——歇一夜回来三夜。</div>';
    }
    if (r.expUp && r.expUp.length) {
      var K5 = ['活', '量', '底', '稳', '火'];
      h += '<div class="p2-ban good"><b>历练</b>：' + r.expUp.map(function (x) {
        return esc(x.n) + ' 补了「' + K5[x.i] + '」+1';
      }).join('、') + '。上过台的人自己会长，攒 4 点补一维。</div>';
    }

    h += line('来的观众', Math.round(r.occ) + ' 位')
      + line('毛票房', '+' + num(r.gross))
      + line('整场', '×' + r.whole.toFixed(2) + (r.encore ? ' ＋返场' : '') + '（基准 1.00）')
      + line('实收', '+' + num(r.real))
      + line('单间开启', '−' + num(r.openCost))
      + (r.encFee ? line('返场钱', '−' + num(r.encFee)) : '')
      + line('演员（五场散活）', '−' + num(r.wage))
      + line('场租水电', '−' + num(r.fixed));
    if (bet) {
      h += '<div class="p2-line betline ' + (bet.win ? 'win' : 'lose') + '">'
        + '<span>押底「' + TIERNAME[bet.line] + '」以上</span>'
        + '<b>' + (bet.win ? '+' + num(bet.delta) : '−' + num(bet.amount)) + '</b></div>';
    }
    h += line('今晚净利', sgn(r.net) + ' 洋', r.net >= 0 ? 'good' : 'bad')

    if (S.streak >= 2) {
      var skPct = Math.round(STREAK_STEP * Math.min(S.streak, STREAK_MAX) * 100);
      h += line('连演', S.streak + ' 夜 · 票价 +' + skPct + '%',
        S.bestStreak === S.streak && S.streak >= 5 ? 'good' : '');
      if ([5, 10, 20, 30].indexOf(S.streak) >= 0) {
        h += '<div class="p2-ban good"><b>连演 ' + S.streak + ' 夜</b>：这条街认你了，'
          + '票价一路顶到 +' + skPct + '%。断一晚就从头来。</div>';
      }
    }
    h += line('招牌', '+' + r.signGain.toFixed(1) + '　共 ' + num(S.sign) + '（' + LEVELS[levelOf(S.sign)].n + '）');

    var nxt = LEVELS[levelOf(S.sign) + 1];
    if (S.broke) {
      h += '<div class="p2-ban bad"><b>关张</b>：洋欠到 ' + num(S.cash)
        + '，园子撑不住了。收藏和杵一分不动，园子从摆地重来。</div>'
        + '<button class="p2-go" id="p2Broke" style="margin-top:14px">从 头 再 来</button>';
      sheet(h + '</div>');
      return;
    }
    if (nxt && S.sign >= nxt.sign && S.cash >= nxt.plaque) {
      h += '<div class="p2-ban"><b>够得着「' + nxt.n + '」了</b>：招牌到了，匾银也够了。去园子页挂匾。</div>';
    }
    if (S.day === 1) {
      h += '<div class="p2-ban"><b>封箱</b>：第 ' + (S.season - 1) + ' 季走完了。开箱重起一季，账照算。</div>';
    }

    h += '<button class="p2-go" data-pclose="1" style="margin-top:14px">进入第 ' + S.day + ' 夜</button>';
    sheet(h + '</div>');
  }

  /* ---------- 后台闲话 ---------- */
  /* 一个人说另一个人。关系、语气、佐证都从现成池子里取，不另编。 */
  function relName(a, b) {
    if (!window.TALK || !window.TALK.rel) return '';
    var r = window.TALK.rel(a, b);
    /* 标签说的是被说的那个人：senior 是"我比他早"，他就是后辈 */
    return r === 'same' ? '同门' : r === 'mate' ? '搭档'
      : r === 'senior' ? '后辈' : r === 'junior' ? '前辈' : '';
  }
  function gossipOne(g, i) {
    var txt = window.TALK ? window.TALK.gossip(g.a, g.b, ctxOf(), roster()) : '';
    var rn = relName(g.a, g.b);
    return '<div class="p2-gs" data-gs="' + i + '">'
      + '<div class="p2-gs-h"><b>' + esc(g.a) + '</b><span>说</span><b>' + esc(g.b) + '</b>'
      + (rn ? '<i>' + rn + '</i>' : '') + '</div>'
      + '<div class="p2-gs-t">' + esc(txt) + '</div></div>';
  }
  function gossipHTML() {
    return (G.gs || []).map(gossipOne).join('');
  }
  function rollGossip() {
    var list = roster(), out = [], used = {}, ca = {}, cb = {};
    if (list.length < 2) { G.gs = []; return; }
    for (var i = 0; i < 140 && out.length < 8; i++) {
      var a = list[(Math.random() * list.length) | 0];
      var b = list[(Math.random() * list.length) | 0];
      if (a === b) continue;
      if ((ca[a] || 0) >= 2 || (cb[b] || 0) >= 2) continue;
      var k = a + '>' + b;
      if (used[k]) continue;
      used[k] = 1;
      ca[a] = (ca[a] || 0) + 1;
      cb[b] = (cb[b] || 0) + 1;
      out.push({ a: a, b: b });
    }
    G.gs = out;
  }
  function showGossip() {
    rollGossip();
    if (!G.gs.length) {
      sheet('<div class="p2-sh-hd"><b>后 台</b><button class="p2-sh-x" data-pclose="1">撤</button></div>'
        + '<div class="p2-sh-bd"><div class="p2-notice">班子里得有两个人，才有闲话可听。</div></div>');
      return;
    }
    sheet('<div class="p2-sh-hd"><b>后 台</b><button class="p2-sh-x" data-pclose="1">撤</button></div>'
      + '<div class="p2-sh-bd">'
      + '<div class="p2-notice">散场之后，后台这些话最真。<b>点一条，换个人说给你听</b>。</div>'
      + '<div id="p2GsList">' + gossipHTML() + '</div>'
      + '<button class="p2-buy" id="p2Gagain" style="width:100%;padding:10px;margin-top:12px">换 一 批</button>'
      + '</div>');
  }
  function swapGossip(i) {
    var g = (G.gs || [])[i];
    if (!g) return;
    var list = roster().filter(function (n) { return n !== g.a; });
    if (!list.length) return;
    var b = list[(Math.random() * list.length) | 0];
    if (b === g.b && list.length > 1) {
      b = list[(Math.random() * list.length) | 0];
      if (b === g.b) b = list[0] === g.b ? list[1] : list[0];
    }
    g.b = b;
    var bx = el('p2GsList');
    var node = bx && bx.querySelector('[data-gs="' + i + '"]');
    if (node) node.outerHTML = gossipOne(g, i);
    else if (bx) bx.innerHTML = gossipHTML();
  }

  /* ---------- 说话 ---------- */
  /* 他一开口说什么，看的是他现在处在什么境地，不看你想听什么 */
  function sceneOf(n) {
    if (S.broke) return 'broked';
    if (isOut(n)) return 'out';
    if ((S.sus && S.sus[n]) > 0) return 'sus';
    if (S.bought && S.bought[n] && S.day <= 2 && !(S.exp && S.exp[n])) return 'bought';
    var sl = null;
    for (var i = 0; i < 5; i++) {
      var x = S.lineup[i];
      if (x && (x.a === n || x.b === n)) sl = x;
    }
    if (sl) return (sl.b && freshOf(sl.a, sl.b) >= 12) ? 'tired' : 'onbill';
    if (!D[n].p.length) return D[n].s ? 'solo' : 'nopair';
    if (S.cash < fixedCost()) return 'poor';
    if (S.sign >= 3000) return 'rich';
    if (S.day === 1) return 'season';
    if (potRoom(n) >= 0 && (S.exp[n] || 0) >= expNeed(n) - 1) return 'trained';
    if (potRoom(n) >= 0 && !(S.exp[n] || 0)) return 'ripe';
    return 'idle';
  }

  /* 他嘴里说的数，得是园子当下的数 */
  function ctxOf() {
    var h = S.history[0] || {};
    return {
      cash: num(S.cash), sign: num(S.sign), day: S.day, season: S.season,
      streak: S.streak || 0, seat: S.seats,
      occ: h.occ ? Math.round(h.occ) : 0,
      lv: LEVELS[levelOf(S.sign)].n
    };
  }

  function talkBox(n) {
    if (!window.TALK) return '';
    var r = window.TALK.line(n, sceneOf(n), ctxOf());
    var c = window.TALK.count(n);
    return '<div class="p2-tk">'
      + '<div class="p2-tkh"><b>他 说</b><span id="p2TkN">已听 ' + c.of + ' 句</span></div>'
      + '<div class="p2-tkb" id="p2TkB">' + esc(r.text)
      + (r.rare ? '<i class="p2-tkr">妙</i>' : '') + '</div>'
      + '<div class="p2-tka">'
      + '<button class="main" data-talk="more" data-tk="' + esc(n) + '">再 说 一 句</button>'
      + '<button data-talk="praise" data-tk="' + esc(n) + '">捧 他</button>'
      + '<button data-talk="tease" data-tk="' + esc(n) + '">损 他</button>'
      + '<button data-talk="ask" data-tk="' + esc(n) + '">问 正 事</button>'
      + '</div></div>';
  }

  /* ---------- 练功：一张券一排人，省得在班子里翻名字 ---------- */
  function showTrain() {
    var h = '<div class="p2-sh-hd"><b>练 功</b><button class="p2-sh-x" data-pclose="1">撤</button></div>'
      + '<div class="p2-sh-bd">'
      + '<div class="p2-sqh" id="p2TrainQ">今夜还剩 <b>' + (S.quota || 0) + '</b> 张券</div>'
      + sBox('p2Q_train', SX.train, '搜人名 / 团体')
      + '<div class="p2-notice">一张券补他一维，补的是他<b>最弱</b>那项。'
      + '练得越多下一次越慢；底子薄的能磨成顶班的，磨不到天生那一档。</div>'
      + '<div class="p2-pick" id="p2TrainList">' + trainListHTML() + '</div>'
      + '</div>';
    sheet(h);
  }

  function trainListHTML() {
    var q = SX.train, K = ['活', '量', '底', '稳', '火'];
    var items = roster().filter(function (n) { return hitQ(q, n); }).map(function (n) {
      var v = dims(n), p = potOf(n), room = potRoom(n);
      return { n: n, v: v, p: p, room: room, left: sum(p) - sum(v) };
    });
    items.sort(function (a, b) {
      var ra = a.room >= 0 ? 1 : 0, rb = b.room >= 0 ? 1 : 0;
      if (ra !== rb) return rb - ra;
      if (a.left !== b.left) return b.left - a.left;
      return sum(b.v) - sum(a.v);
    });
    if (!items.length) return '<div class="p2-notice">没找到这个人。</div>';
    var h = '';
    items.forEach(function (it) {
      var n = it.n, ex = (S.exp && S.exp[n]) || 0;
      var can = it.room >= 0 && (S.quota || 0) > 0;
      h += '<div class="p2-pi' + (can ? ' hot' : '') + '">'
        + '<div class="p2-ava">' + esc(n.charAt(0)) + '</div>'
        + '<div><div class="p2-mn">' + esc(n)
        + (D[n].s ? '<span class="tag g">单活</span>' : '') + '</div>'
        + '<div class="p2-msub">' + (it.room < 0
          ? '练到顶了'
          : '还差 <b>' + it.left + '</b> 点 · 历练 ' + ex + '/' + expNeed(n)) + '</div></div>'
        + (it.room < 0
          ? '<span class="st dim">满</span>'
          : '<button class="p2-mini" data-tr="' + esc(n) + '"' + (can ? '' : ' disabled') + '>'
            + '练「' + K[it.room] + '」</button>')
        + '</div>';
    });
    return h;
  }

  function paintTrainList() {
    var b = el('p2TrainList');
    if (b) b.innerHTML = trainListHTML();
    var q = el('p2TrainQ');
    if (q) q.innerHTML = '今夜还剩 <b>' + (S.quota || 0) + '</b> 张券';
  }

  /* ---------- 演员详情 ---------- */
  /* 点开一个人，先听两句后台的：他怎么说人，人怎么说他 */
  function gossipBlock(n) {
    if (!window.TALK || !window.TALK.gossip) return '';
    var list = roster().filter(function (x) { return x !== n; });
    if (!list.length) return '';
    var b = list[(Math.random() * list.length) | 0];
    var a = list[(Math.random() * list.length) | 0];
    for (var i = 0; i < 4 && a === b; i++) a = list[(Math.random() * list.length) | 0];
    var one = window.TALK.gossip(n, b, ctxOf(), roster(), true);
    var two = (a !== b) ? window.TALK.gossip(a, n, ctxOf(), roster(), true) : '';
    if (!one && !two) return '';
    return '<div class="p2-gsm">'
      + (one ? '<div><i>他说 ' + esc(b) + '</i><span>' + esc(one) + '</span></div>' : '')
      + (two ? '<div><i>' + esc(a) + ' 说他</i><span>' + esc(two) + '</span></div>' : '')
      + '</div>';
  }

  function showMan(n) {
    var v = dims(n), tr = S.train[n];
    var K = ['活', '量', '底', '稳', '火'];
    var h = '<div class="p2-sh-hd"><b>' + esc(n) + '</b><button class="p2-sh-x" data-pclose="1">撤</button></div>'
      + '<div class="p2-sh-bd">';
    h += talkBox(n);
    h += gossipBlock(n);
    h += '<div class="p2-notice">' + esc(D[n].g || '') + '</div>';
    var pot = potOf(n);
    for (var i = 0; i < 5; i++) {
      var grow = tr ? (tr[i] || 0) : 0;
      h += '<div class="p2-line"><span>' + K[i] + '</span><b>' + v[i]
        + (v[i] < pot[i] ? '<span class="p2-pot">/' + pot[i] + '</span>' : '')
        + (grow ? '　<span style="color:#8f9e6a">（练 +' + grow + '）</span>' : '') + '</b></div>';
    }
    h += '<div class="p2-sec-t"><b>人 心</b><span>' + RENNAME[renOf(n) + 2] + '</span></div>';

    /* 外活：这一条旧的"人市/撬人"之外的第二条现金流——人是能借出去的 */
    var outc = isOut(n), sus = (S.sus && S.sus[n]) || 0;
    h += '<div class="p2-sec-t"><b>外 活</b><span>'
      + (outc ? '今夜在外头' : '外头开到 ' + num(rideQuote(n)) + ' 洋')
      + (sus ? ' · 他记着一笔' : '') + '</span></div>'
      + '<button class="p2-buy" data-ride="' + esc(n) + '" style="width:100%;padding:10px"'
      + (outc ? ' disabled' : '') + '>'
      + (outc ? '今 夜 已 在 外 头' : '骑 一 道 · 让 他 出 去 使 活') + '</button>';

    var q = S.quota || 0;
    var ex = (S.exp && S.exp[n]) || 0;
    var room = potRoom(n);
    var left = pot.reduce(function (a, b) { return a + b; }, 0) - v.reduce(function (a, b) { return a + b; }, 0);
    h += '<div class="p2-sec-t"><b>练 功</b><span>'
      + (room < 0 ? '已经练到顶' : '历练 ' + ex + '/' + expNeed(n) + (q ? ' · 券 ' + q + ' 张' : ''))
      + '</span></div>'
      + (room < 0
        ? '<div class="p2-notice">他的底子就到这儿了，往上没路了。</div>'
        : '<div class="p2-notice">上台一次记一点历练，攒满 <b>' + expNeed(n)
          + '</b> 点补最弱那一维（练得越多，下一次越慢）。他还差 <b>' + left + '</b> 点到头。</div>')
      + '<button class="p2-buy" data-train="' + esc(n) + '" style="width:100%;padding:10px"'
      + (q > 0 && room >= 0 ? '' : ' disabled') + '>'
      + (room < 0 ? '练 到 顶 了' : q ? '用一张券 · 补「' + K[room] + '」+1' : '今 夜 没 券')
      + '</button>';

    var have = ownedSet();
    h += '<div class="p2-sec-t"><b>搭 过 的 人</b><span>' + (D[n].p.length || 0) + ' 位</span></div>';
    if (!D[n].p.length) {
      h += '<div class="p2-notice">' + (D[n].s ? '他一个人就能使活，能排开场。' : '他手上没有搭过的人，上不了台。') + '</div>';
    } else {
      h += '<div class="p2-pick">';
      D[n].p.forEach(function (p) {
        var ok = !!have[p];
        h += '<div class="p2-pi' + (ok ? ' hot' : '') + '">'
          + '<div class="p2-ava">' + esc(p.charAt(0)) + '</div>'
          + '<div><div class="p2-mn">' + esc(p) + '</div>'
          + '<div class="p2-msub">默契 ' + moOf(n, p) + '</div></div>'
          + '<span class="st' + (ok ? '' : ' dim') + '">' + (ok ? '在手' : '还没集到') + '</span></div>';
      });
      h += '</div>';
    }

    var gk = guildOf(n);
    if (gk) {
      var mates = Object.keys(D).filter(function (x) {
        return x !== n && guildOf(x) === gk && D[n].p.indexOf(x) < 0;
      });
      if (mates.length) {
        var show = mates.slice(0, 24);
        h += '<div class="p2-sec-t"><b>同 门</b><span>' + esc(gk) + ' · ' + mates.length + ' 位</span></div>'
          + '<div class="p2-notice">同门同台，默契 +10。但上台仍要有那一对搭档卡——同门不等于能配。</div>'
          + '<div class="p2-gms">' + show.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('')
          + (mates.length > show.length ? '<i>另 ' + (mates.length - show.length) + ' 位</i>' : '') + '</div>';
      }
    }
    sheet(h + '</div>');
  }

  /* ---------- 挂匾 / 买设施 ---------- */
  function doPlaque() {
    var lv = levelOf(S.sign), nxt = LEVELS[lv + 1];
    if (!nxt) return;
    if (S.sign < nxt.sign || S.cash < nxt.plaque) return;
    if (!window.confirm('挂匾「' + nxt.n + '」：花 ' + num(nxt.plaque) + ' 洋，座位 ' + S.seats
      + ' → ' + nxt.seats + '，开门门槛涨到 ' + Math.floor(nxt.seats * 0.15) + ' 位。')) return;
    S.cash -= nxt.plaque;
    S.level = lv + 1;
    S.seats = nxt.seats;
    S.mix = defaultMix();
    persist(); render();
  }

  function buyFac(k) {
    var f = null;
    FAC.forEach(function (x) { if (x.k === k) f = x; });
    if (!f) return;
    var l = S.up[k] || 0;
    if (l >= f.cost.length) return;
    var p = f.cost[l];
    if (S.cash < p) return;
    S.cash -= p;
    S.up[k] = l + 1;
    persist(); render();
  }

  /* ---------- 玩法 ---------- */
  function showHelp() {
    sheet('<div class="p2-sh-hd"><b>' + esc(S.name) + ' 怎么玩</b><button class="p2-sh-x" data-pclose="1">撤</button></div>'
      + '<div class="p2-sh-bd">'
      + '<div class="p2-ban"><b>你是穴头</b>，管一个园子，园名自己起。全服同字号的园子都在<b>江湖榜</b>上，'
      + '按累计净利排；戏单页最上面那条就是你的名次，点开看前五十。'
      + '真正跟你抢客的是<b>招牌最接近的十来家</b>——榜是全服的，客是分街的。</div>'
      + '<div class="p2-rule"><b>一、班子只认真搭档</b>能上台的一对，必须是真搭过的一对。'
      + '侯宝林配郭启儒、马三立配张庆森 / 王凤山 / 赵佩茹，都行；马三立配侯宝林，不行。'
      + '你手上有他的一半，还得有另一半——集卡直接决定你能开什么场。</div>'
      + '<div class="p2-rule"><b>二、五场怎么排</b>开场·头场·腰·倒二·攒底，权重 0.08 / 0.14 / 0.20 / 0.25 / 0.33。'
      + '攒底一个人占三分之一的权重，他弱整场就弱。开场只能上单口、快板、评书这类一个人的活。</div>'
      + '<div class="p2-rule"><b>三、倒二不能盖底</b>倒二比攒底还火，攒底上台接不住，发挥要挨罚。'
      + '手里两个强对儿，得挪一个到腰去。</div>'
      + '<div class="p2-rule"><b>四、座位是每晚的算术</b>池子 15 洋人多、雅座 25 洋、单间 40 洋。'
      + '三拨客人互不替代，客流变了最优配比就变。单间每开一间要养伙计——茶房升了才敢多留。</div>'
      + '<div class="p2-rule"><b>五、六个人才开门</b>来的观众不满座位的一成半，今晚回场：票全退、'
      + '结半价车钱、戏台日照样过，人心还掉一档。</div>'
      + '<div class="p2-rule"><b>六、押底是赌眼力</b>开演前押攒底到第几档。赔率按他今晚的真实状态算'
      + '（五维、默契、人心、疲劳全算进去），每局抽水 7%；你看到的概率就是真概率。押中人心 +1，押错 −1。</div>'
      + '<div class="p2-rule"><b>七、八档效果</b>泥了 / 闭住了 / 很温馨 / 小呲牙 / 大咔嚓 / 山崩地 / 兜四角 / 挑房盖。'
      + '后两档触发返场：票房加一成二，另付 30 洋返场钱，攒底那两位明晚发挥少 2 点。</div>'
      + '<div class="p2-rule"><b>八、字号与设施</b>招牌攒够了再花匾银挂匾，座位跟着涨，'
      + '40 → 60 → 80 → 120 → 200，票价也涨。门脸拉客流与招牌，茶房压单间成本，'
      + '后台抬整场系数，科班每夜发练功券——练谁你自己挑。</div>'
      + '<div class="p2-rule"><b>九、洋只在这里花</b>洋兑不成杵。洋的三个去向：挂匾、升设施、<b>人市买断</b>。'
      + '人市买来的人进班子、不占收藏，能跟你手上的人搭——只要真搭过。</div>'
      + '<div class="p2-rule"><b>十、骑一道</b>班子页点开一个人，能把他支到外头使活。外头开一个价，'
      + '你跟他说一个价，差的那点你自己留着——这叫捂杵。钱来得比开锣轻，但他今夜不在园子，'
      + '戏单上他那场就得换人；蔓越旺越有人给他递话，被听出来得当场补回去，人心也掉。一日最多派两个。</div>'
      + '<div class="p2-rule"><b>十一、老活会听腻</b>同一对连着上 <b>12 夜</b>，台下就乏了：'
      + '每多一夜发挥掉 3%，最多掉到七成二。换下去歇一夜回来 3 夜，或者换一对新面孔，'
      + '第二天就满血。台上只靠四对最强的人躺不住，得轮着来。</div>'
      + '<div class="p2-rule"><b>十二、生人靠历练</b>上过台的人一夜记一点历练，攒满 <b>6 点</b>补最弱那一维；'
      + '练出来的维越多，下一次越慢（6、8、10、12、14 夜）。'
      + '每个人有自己的天花板——底档往上五格，到不了满值 24。科班的券也一样卡在这个上限。'
      + '底子薄的新人推到台上磨几十夜，能顶班，顶不到天生的头几名。</div>'
      + '<div class="p2-rule"><b>十三、点人就说话</b>班子页点开任何一个人，他都会开口——'
      + '说什么看他当下的处境：今晚上台、闲着、被支到外头、听腻了、刚练过、没搭档、账上紧，各说各的。'
      + '你可以<b>再 说 一 句</b>，也可以捧他、损他、问正事。'
      + '连着捧他会飘，连着损他会恼，他都记着。偶尔他还会讲一整段旧事。</div>'
      + '<div class="p2-rule"><b>十四、找不到人就搜</b>班子页、选人、人市、江湖榜上面都有一格搜索。'
      + '打一个字就能筛：<b>名字 / 团体 / 他搭过的人</b>都认。'
      + '班子页搜索旁边那个<b>「练功」</b>把全班子摆成一排，谁还差几点、券够不够，点一下就练——不用再翻名单找人了。'
      + '人市搜的是<b>整条街</b>，不限于摆出来的那六个。</div>'
      + '<div class="p2-rule"><b>十五、后台听闲话</b>班子页搜索旁边有个<b>「闲 话」</b>：'
      + '散场以后，谁在背后怎么说谁。点一条就换个人说给你听，换一批就全重来。'
      + '说法看两样：<b>两人什么关系</b>（同门、搭档、前辈、后辈、普通同行），'
      + '<b>说话人是什么路子</b>（活好的人挑筋节，话密的人爱絮叨，底厚的人讲规矩，稳的人嫌浮，火旺的人只认掌声）。'
      + '点开一个人也能听到两句：他怎么说别人，别人怎么说他。结算页散场那一条，只取当晚同台的人。</div>'
      + '<div class="p2-rule" style="color:#6f6152">欠到 −2000 洋就关张，园子从摆地重来，收藏和杵一分不动。</div>'
      + '</div>');
  }

  /* ---------- 重开 ---------- */
  /* ---------- 重开 ---------- */
  function reset(silent) {
    if (!silent && !window.confirm('重开一局？园子里的招牌、洋、人心、设施全清，收藏不动。')) return;
    var st = window.__qa.state();
    st.park = newState();
    S = st.park;
    G.bet = null; G.tab = 'bill';
    NEI = { lv: -1, sign: -1, at: 0, n: 0, avg: 0, list: [] };
    BORD = { n: 0, list: [], me: null, at: 0 };
    bust(); persist(); mount(root);
  }

  /* ---------- 引导 ---------- */
  var GUIDE = [
    { t: '先把五场排满', d: '点空的牌位选人。开场只能上一个（单口 / 快板 / 评书），其余四场都得是一对——而且得是真搭过的一对。', sel: '#p2Plates' },
    { t: '攒底最值钱', d: '攒底一个人占三分之一权重，他弱整场就弱；倒二要是比他强，他上台接不住。', sel: '#p2Plates .p2-plate.key' },
    { t: '开锣前分座位', d: '点「开锣」，先分池子 / 雅座 / 单间，想赌再押一把攒底。座位押错真会亏。', sel: '#p2Foot' },
    { t: '攒招牌，挂匾升字号', d: '招牌到了再花匾银挂匾，座位就涨。门脸、茶房、后台、科班都在园子页里。', sel: '#p2Nav' },
    { t: '榜是全服的', d: '戏单页最上面那条是江湖榜，全服同字号按累计净利排。点顶上的园名能改名，名字会挂到榜上。', sel: '#p2Rank' }
  ];
  function clearLit() {
    var all = document.querySelectorAll('.p2-lit');
    for (var k = 0; k < all.length; k++) all[k].classList.remove('p2-lit');
  }
  function showGuide() {
    var i = S.guide || 0, g = GUIDE[i];
    if (!g) return;
    var m = mask();
    m.innerHTML = '<div class="p2-guide">'
      + '<div class="st">' + (i + 1) + ' / ' + GUIDE.length + '</div>'
      + '<b>' + g.t + '</b><p>' + g.d + '</p>'
      + '<button class="p2-go" id="p2Gnext">' + (i === GUIDE.length - 1 ? '开 始' : '下 一 步') + '</button></div>';
    m.classList.add('p2-gmask');
    m.classList.add('on');
    clearLit();
    var n = null;
    try { n = document.querySelector(g.sel); } catch (e) { n = null; }
    if (n) { n.classList.add('p2-lit'); try { n.scrollIntoView({ block: 'center' }); } catch (e) { } }
  }
  function nextGuide() {
    S.guide = (S.guide || 0) + 1;
    persist();
    if (S.guide >= GUIDE.length) {
      var m = el('p2Mask');
      if (m) { m.classList.remove('on'); m.classList.remove('p2-gmask'); }
      clearLit();
      return;
    }
    showGuide();
  }

  /* ---------- 事件（全部委托） ---------- */
  /* 搜索：边打边筛，只重画名单那一段，输入框不重建 */
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || !t.dataset || !t.dataset.sq) return;
    var v = t.value.trim();
    var px = t.parentNode ? t.parentNode.querySelector('.p2-sx') : null;
    if (px) px.classList.toggle('hide', !t.value);
    if (t.id === 'p2Q_troupe') { SX.troupe = v; paintTroupeLists(); }
    else if (t.id === 'p2Q_pick') { SX.pick = v; paintPickList(); }
    else if (t.id === 'p2Q_market') { SX.market = v; paintMarketList(); }
    else if (t.id === 'p2Q_board') { SX.board = v; paintBoardList(); }
    else if (t.id === 'p2Q_train') { SX.train = v; paintTrainList(); }
  });

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (!t.closest('.p2') && !t.closest('.p2-mask')) return;
    if (!S) return;

    if (t.id === 'p2Gnext') { nextGuide(); return; }
    if (t.closest('[data-pclose]')) { closeSheet(); return; }
    if (t.id === 'p2MILPay') {
      closeSheet();
      var P = window.DANG_PAY;
      if (P) P.show(true); else showHelp();
      return;
    }
    var ch = t.closest('[data-gs]');
    if (ch) { swapGossip(+ch.dataset.gs); return; }
    if (t.id === 'p2Gagain') { rollGossip(); return; }
    if (t.id === 'p2Help') { showHelp(); return; }
    if (t.closest('#p2Name')) { showRename(); return; }
    if (t.closest('#p2Rank')) { showBoard(); return; }
    if (t.id === 'p2NameOk') { saveName(); return; }
    if (t.id === 'p2BoardRe') { pullBoard(); showBoard(); return; }
    var nmb = t.closest('[data-nm]');
    if (nmb) { var nin = el('p2NameIn'); if (nin) nin.value = nmb.dataset.nm; return; }
    if (t.id === 'p2Auto') { autoLineup(); return; }
    if (t.id === 'p2Best') { bestMix(); return; }
    var td = t.closest('[data-todo]');
    if (td) {
      var tdo = td.dataset.todo;
      if (tdo === 'lineup') {
        var pl = el('p2Plates');
        if (pl) { try { pl.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { } }
      } else if (tdo === 'house') { G.tab = 'house'; render(); }
      else { paintPre(); }
      return;
    }
    if (t.id === 'p2Play') { paintPre(); return; }    if (t.id === 'p2Roll') { play(); return; }

    /* 点他就是跟他说话：再说一句、捧、损、问，都是他开口 */
    var tk = t.closest('[data-talk]');
    if (tk) {
      var tkn = tk.dataset.tk, tkk = tk.dataset.talk;
      var box = el('p2TkB');
      if (box && window.TALK) {
        var tr2 = tkk === 'more'
          ? window.TALK.line(tkn, sceneOf(tkn), ctxOf())
          : window.TALK.reply(tkn, tkk, ctxOf());
        box.innerHTML = esc(tr2.text) + (tr2.rare ? '<i class="p2-tkr">妙</i>' : '');
        box.classList.remove('pop');
        void box.offsetWidth;
        box.classList.add('pop');
        var cn = el('p2TkN');
        if (cn) cn.textContent = '已听 ' + window.TALK.count(tkn).of + ' 句';
      }
      return;
    }
    if (t.id === 'p2Plaque') { doPlaque(); return; }
    if (t.id === 'p2Market') { showMarket(); return; }
    if (t.id === 'p2Gossip') { showGossip(); return; }
    if (t.id === 'p2Train') { showTrain(); return; }

    /* 清空搜索 */
    var scl = t.closest('[data-sclear]');
    if (scl) {
      var sid = scl.dataset.sclear, sin = el(sid);
      if (sin) sin.value = '';
      if (sid === 'p2Q_troupe') { SX.troupe = ''; paintTroupeLists(); }
      else if (sid === 'p2Q_pick') { SX.pick = ''; paintPickList(); }
      else if (sid === 'p2Q_market') { SX.market = ''; paintMarketList(); }
      else if (sid === 'p2Q_board') { SX.board = ''; paintBoardList(); }
      else if (sid === 'p2Q_train') { SX.train = ''; paintTrainList(); }
      var sb = scl.classList;
      if (sb && sb.contains('p2-sx')) sb.add('hide');
      return;
    }

    /* 练功面板里的一键练 */
    var trb = t.closest('[data-tr]');
    if (trb) {
      if (trb.disabled) return;
      var trn = trb.dataset.tr;
      if (trainOne(trn)) { toast(trn + ' 补一维'); paintTrainList(); render(); }
      else toast('券不够，或者他练到顶了');
      return;
    }
    if (t.id === 'p2Reroll') { rollMarket(true); paintMarketList(); return; }
    if (t.id === 'p2Broke') { reset(true); return; }

    var tr = t.closest('[data-train]');
    if (tr) { if (!tr.disabled) { trainOne(tr.dataset.train); showMan(tr.dataset.train); } return; }
    var hire = t.closest('[data-hire]');
    if (hire) { buyMan(hire.dataset.hire); return; }

    var rt = t.closest('[data-rtier]');
    if (rt) { doRide(rt.dataset.rwho, rt.dataset.rtier); return; }
    var rd = t.closest('[data-ride]');
    if (rd) { if (!rd.disabled) showRide(rd.dataset.ride); return; }

    var nav = t.closest('[data-tab]');
    if (nav && nav.parentNode && nav.parentNode.id === 'p2Nav') {
      G.tab = nav.dataset.tab;
      render();
      return;
    }

    var fac = t.closest('[data-fac]');
    if (fac) { if (!fac.disabled) buyFac(fac.dataset.fac); return; }

    var clr = t.dataset && t.dataset.clear;
    if (clr !== undefined && clr !== null && clr !== '') {
      var ci = +clr;
      S.lineup[ci] = null;
      if (ci === 4) G.bet = null;
      persist(); render(); return;
    }

    var seat = t.closest('[data-seat]');
    if (seat) {
      if (seat.disabled) return;
      var si = +seat.dataset.seat, dv = +seat.dataset.v;
      var total = S.mix[0] + S.mix[1] + S.mix[2];
      if (dv > 0 && total >= S.seats) return;
      if (dv < 0 && S.mix[si] <= 0) return;
      S.mix[si] += dv;
      /* 加座从池子扣、减座回池子 —— 池子是兜底那一档 */
      if (si !== 0) {
        if (dv > 0) S.mix[0] = Math.max(0, S.mix[0] - 1);
        else S.mix[0] += 1;
      }
      persist(); paintPre(); return;
    }

    var chip = t.closest('[data-line]');
    if (chip) {
      if (chip.disabled) return;
      var ln = +chip.dataset.line;
      var amt0 = (G.bet && G.bet.amount) || 100;
      if (S.cash < amt0) amt0 = 100;
      if (G.bet && G.bet.line === ln) G.bet = null;
      else G.bet = { line: ln, amount: amt0 };
      paintPre(); return;
    }
    var am = t.closest('[data-amt]');
    if (am) {
      if (am.disabled) return;
      var av = +am.dataset.amt;
      if (S.cash < av) return;
      if (G.bet) G.bet.amount = av;
      paintPre(); return;
    }

    var pi = t.closest('[data-name]');
    if (pi) {
      if (pi.dataset.reset) { G.first = null; paintPick(); return; }
      choose(pi.dataset.name); return;
    }
    var man = t.closest('[data-man]');
    if (man) { showMan(man.dataset.man); return; }

    var slot = t.closest('[data-slot]');
    if (slot) {
      /* 点场次就是进这一场挑人：原排的还在，选中才覆盖；要清空点右上角 × */
      openPick(+slot.dataset.slot);
      return;
    }
  });

  window.PARK = {
    mount: mount, paint: render, state: function () { return S; },
    runNight: runNight, apply: applyResult, reset: reset,
    auto: autoLineup, pairs: allPairs,
    /* 调试/校验用：赔率口径必须和实演对得上 */
    bet: betChance, range: rangeOf, act: act, TH: TH, TIER: TIERNAME,
    mil: showMilestone,
    ride: doRide, rideQuote: rideQuote, rideRisk: rideRisk,
    holds: function () { return HOLD.list; }
  };
})();
