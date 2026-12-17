/* 园子穴头模拟器 · 园子经营 v36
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
  /* v44 人心：ren -2..2（-2 = 想走）。掉到 -2 还肯上台；连着六夜同一口气（SULK_LIMIT），
     才撂挑子不上台；撂挑子后再连着三夜没收心，人才走（LEAVE_GRACE）。
     这六夜里台上使响、押中、升场、添份子都能拢回来。
     添份子按身价三六个点起（想走那档最贵）；请回来掏两成身价（REHIRE_MUL 0.2）；
     淤了的人永不再用，放到街上别家半价可收。 */
  var GIFT_CUT = 0.03, GIFT_MUL = { '-2': 3, '-1': 1, '0': 1.5, '1': 2 };
  var REHIRE_MUL = 0.2, LETGO_MUL = 0.5;
  /* 赶场：同一夜同一个人的两场，场次挨着（或撞在同一场）就得赌；赌不中就是误场。
     误了场，退票钱园子出，演员倒贴一半——抵不上赔的。 */
  var CHASE_P = 0.5, CHASE_FEE = 1.2, CHASE_BACK = 0.5;
  /* 返场：台下送花篮，一对 100 洋。园子只抽三成台费，七成归演员——
     演员那份不是咱的，不进账，只记个名目。 */
  var BASKET = 100, BASKET_CUT = 0.30;
  /* 倒二压底：比的不是五维相加，是两场真能落下来的发挥。
     倒二得比攒底高出这一成（隐藏的乘法），才算真压住；高出多少，罚多少。 */
  var PRESS_K = 1.10, PRESS_SCALE = 45, PRESS_CAP = 10;
  var BROKE_LINE = -2000;   /* 欠到这个数就关张 */
  var STREET_N = 7;         /* 真人不够时，用几家虚拟同行补位（只影响展示，客流按全服算） */
  var DEF_NAME = '笑林园';   /* 默认园子名，玩家可改 */
  /* 名声：园子在这条街上的口碑，0~100，起手 50。好名声招客、惹人送匾；坏了有人闹事、炸穴 */
  var REP0 = 50, REP_MIN = 0, REP_MAX = 100;
  var NAME_SET = ['笑林园', '拾笑园', '同乐轩', '开怀社', '包袱铺'];
  var NAME_MAX = 10;        /* 最多十个字 */
  /* 虚拟邻居：真人不够时按我的招牌等比补位，保证「多大的棚子吃多大的名声」这条尺度不乱 */
  var DUMMY = [1.15, 0.90, 1.30, 0.75, 1.05, 0.85, 1.20];
  var POS7 = ['东邻', '西邻', '对门', '南头', '北头', '巷口', '街尾'];
  var POT_K = 520;          /* 街市总客源的刻度：招牌到这个数，客流刚好坐满同级座位 */
  var NEI_C = 0.70;         /* 邻居的权重系数（玩家的 lineup 系数在 0.6~1.1 之间浮动） */
  /* v47 打赏提醒分档递远：累计净利 10 万以内每 1 万提一次；过 10 万到 30 万每 5 万一次；过 30 万每 10 万一次。 */
  var RW_T1 = 100000, RW_T2 = 300000;
  /* v47 后台对活（连连看）：班子里的真搭档码一桌；对活、拢心、解腻、清盘满堂对活都落在园子的数值上。 */
  var DUI_MAX = 3, DUI_BONUS = 3, MT_BONUS = 2;
  /* v48 散桌裂穴至多 3 对、闹 3 夜；v49 对活改六关叠牌（盘面/层数/张数在 CC_LEVELS 里） */
  var LIE_N = 3, LIE_MAX = 3, CC_MAX_LV = 6;
  /* 骑一道：把角儿支到外头使活，跟他说一个价，差的那点自己留着（捂杵）。
     一夜最多派两个——外头也吃不下更多，再多就成白刷了 */
  var RIDE_MAX = 2;
  /* 听腻：同一对连演到第 FRESH_WARM 夜还没换，台下就乏了。
     每多一夜发挥掉 FRESH_STEP，最多掉到 FRESH_FLOOR；换下去歇几夜就回来。 */
  var FRESH_WARM = 12, FRESH_STEP = 0.03, FRESH_FLOOR = 0.72, FRESH_REST = 3;
  /* 群口：三个人一台活，火更旺，可台下记的是"这一套"——
     上到第三夜就见乏，掉得也比一对狠。 */
  var FRESH_G_WARM = 3, FRESH_G_STEP = 0.10, FRESH_G_FLOOR = 0.50, FRESH_G_REST = 4;
  /* 越了：前后两场撞上同一路数——垫话、包袱、活的路子，后一场就白使。
     不点名是哪块活：观众只听得出一件事，"这块刚使过"。概率压得很低，撞上了疼。 */
  var YUE_PEN = 7, YUE_P = 0.03;
  var YUE_WHY = ['垫话', '包袱', '活的路数'];
  var G3_WHOLE = 0.92;      /* 一场里两段以上群口，整场也散 */
  /* 地盘：第一块新地一万，往后每块两万；卖回系统只值三成。 */
  var LAND_FIRST = 10000, LAND_NEXT = 20000, LAND_BACK = 0.3;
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

  var G = { tab: 'bill', slot: -1, first: null, bet: null, busy: false, cache: [], milArm: 0, gs: [],
    drag: null, press: null, suppressClick: 0 };
  var DRAG_HOLD = 320, DRAG_SLOP = 8, DRAG_GAP = 6;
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
  var SX = { troupe: '', pick: '', market: '', train: '' };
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
  /* 走了的、淤了的，都算不在班子里了；收藏卡本身还在册上，只是人不在。 */
  function isGone(n) { return !!(S && S.gone && S.gone[n]); }
  function isFired(n) { return !!(S && S.fired && S.fired[n]); }
  /* ---------- v38 限量传奇：马三立·张庆森（p070）全服限量 20 张，抽到整卡才搭得上台 ---------- */
  var LEGEND_ID = 'p070';
  var LEGEND_MUL = 200;     /* v39：身价是常人的两百倍——攒上多年才撬得动 */
  var LEGEND_FLOOR = 600000; /* 保底六十万起，再薄的身价也不止这个数 */
  var LEGEND_BONUS = 20;    /* 台上使出来格外响：发挥直接加一大截 */
  var LEGEND_MAX = 20;
  function legendOwned() {
    var st = window.__qa && window.__qa.state ? window.__qa.state() : null;
    return !!(st && st.fulls && st.fulls[LEGEND_ID]);
  }
  function isLegendPair(a, b) {
    return !!((a === '马三立' && b === '张庆森') || (a === '张庆森' && b === '马三立'));
  }
  function isLegendMan(n) { return n === '马三立' || n === '张庆森'; }
  /* v39：马三立·张庆森得等全服有人抽到整卡（云表 n>0），才刷得到人市里 */
  function legendDrawn() {
    var q = window.__qa;
    if (q && q.legend) {
      var lg = q.legend();
      if (lg && (lg.n || 0) > 0) return true;
    }
    return legendOwned();
  }
  function ownedSet() {
    var out = {}, st = window.__qa && window.__qa.state ? window.__qa.state() : null;
    /* v36：班子只认抽到的卡——演员卡进班子，搭档卡（整卡或合璧）两人都在册。
       开局送的人、人市花洋买断的人，一律不算数。 */
    if (st && window.__qa.byId) {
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
    }
    /* 走了的、淤了的不在册：不再算"手上有人" */
    Object.keys(out).forEach(function (n) { if (isGone(n) || isFired(n)) delete out[n]; });
    return out;
  }

  /* ---------- v37 演员情绪：表情符号 + 行话（生气叫夯了，哭了叫撇苏了） ---------- */
  function MDEF(k) {
    var M = window.PARK_MOOD && window.PARK_MOOD.defs;
    return (M && M[k]) || { name: '平常', sub: '', emo: ['\ud83d\ude42'] };
  }
  function moodOf(n) {
    if (!n) return 'ping';
    if (isGone(n)) return 'zoule';
    if (isFired(n)) return 'meng';
    if (S.emo && S.emo[n] && S.emo[n].k && (S.emo[n].until || 0) >= absDay()
      && MDEF(S.emo[n].k).name !== '平常') return S.emo[n].k;
    if (renOf(n) <= -2) return 'zou';
    if (faOf(n) >= 2) return 'fa';
    if (renOf(n) === -1) return 'bie';
    if (!D[n] || (!(D[n].p || []).length && !D[n].s)) return 'chou';
    if (isOut(n)) return 'le';
    if (renOf(n) >= 2) return 'kuang';
    if (renOf(n) === 1) return 'le';
    if (fameOf(n) >= 4) return 'piao';
    if ((S.cash || 0) < 300) return 'huang';
    if (faOf(n) === 1) return 'fa';
    return 'ping';
  }
  function moodEmoji(n) {
    var e = MDEF(moodOf(n)).emo || ['\ud83d\ude42'];
    var h = 0, str = String(n || '');
    for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 9973;
    return e[h % e.length];
  }
  function moodSay(n) {
    var k = moodOf(n);
    var L = (window.PARK_MOOD && window.PARK_MOOD.lines && window.PARK_MOOD.lines[k]) || [];
    if (!L.length) return '';
    return L[(Math.random() * L.length) | 0];
  }
  /* v42：他心里那个结——想走/憋屈时，气泡第一句说清是为什么（谁使泥了、押空了、回场了……） */
  function moodWhy(n) {
    var k = moodOf(n);
    if (k !== 'zou' && k !== 'bie') return '';
    var w = S.why && S.why[n];
    if (!w || !w.say) return '';
    if (absDay() - (w.d || 0) > 8) return '';
    return w.say;
  }
  /* 人市入手一个人 = 发一张他的演员卡（进图鉴，也进班子） */
  var _cardNameMap = null;
  function actorCardId(n) {
    if (!_cardNameMap) {
      _cardNameMap = {};
      try {
        (CARDS || []).forEach(function (c) {
          if (c.g === 'actor' && c.a && c.a.n) _cardNameMap[c.a.n] = c.i;
        });
      } catch (e) { }
    }
    return _cardNameMap[n] || '';
  }
  function grantActorCard(n) {
    var st = window.__qa && window.__qa.state ? window.__qa.state() : null;
    if (!st) return false;
    var cid = actorCardId(n);
    if (!cid) return false;
    if (!st.fulls) st.fulls = {};
    if (!st.fulls[cid]) st.fulls[cid] = 1;
    /* 顺手把人的档立起来：人心、疲惫、情绪都挂在他名下 */
    if (S && S.cast && !S.cast[n]) S.cast[n] = { ren: 0, fa: 0 };
    return true;
  }

  /* 台上的一对：卡池里真有这对搭档才算 */
  function legal(a, b) {
    if (!a || !b || a === b) return false;
    var A = D[a], B = D[b];
    if (!(A && B && A.p && A.p.indexOf(b) >= 0)) return false;
    /* v38 限量传奇：没抽到「马三立·张庆森」整卡，这二位搭不上台 */
    if (isLegendPair(a, b) && !legendOwned()) return false;
    return true;
  }
  /* 群口能不能排：三个人里至少有一对真搭过；
     三个人都是单活出身（单口 / 快板 / 评书）也凑得成。 */
  function g3ok(a, b, c) {
    if (!a || !b || !c) return false;
    if (a === b || b === c || a === c) return false;
    if (!D[a] || !D[b] || !D[c]) return false;
    if (lieOn(a, b) || lieOn(a, c) || lieOn(b, c)) return false;
    if (legal(a, b) || legal(a, c) || legal(b, c)) return true;
    return !!(D[a].s && D[b].s && D[c].s);
  }
  function partnersInHand(n, pool) {
    var have = ownedSet(), out = [];
    ((D[n] && D[n].p) || []).forEach(function (p) {
      if (!have[p] || !D[p]) return;
      if (pool && pool[p]) return;
      if (isRefuse(p)) return;   /* 已经撂挑子不上台的，不算能搭的人（想走但还肯上台的算） */
      if (lieOn(n, p)) return;   /* v48 闹裂穴的，暂时不能同上台 */
      if (isLegendPair(n, p) && !legendOwned()) return;   /* 限量传奇没整卡搭不上 */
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
      if (isRefuse(list[i])) continue;
      for (var j = i + 1; j < list.length; j++) {
        if (isRefuse(list[j])) continue;
        if (lieOn(list[i], list[j])) continue;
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
  /* 排一套：先挑不冲突的强对，再挑一个单活垫开场。
     排不出来就是排不出来（人是摊不开的），所以开新地之前先用它试一遍。 */
  function planLineup(busy) {
    busy = busy || {};
    var ps = allPairs().map(function (p) {
      return {
        a: p[0], b: p[1],
        sc: pairScore(p[0], p[1]) * freshRank({ a: p[0], b: p[1] })
      };
    }).filter(function (q) {
      return !isOut(q.a) && !isOut(q.b) && !busy[q.a] && !busy[q.b];
    }).sort(function (x, y) { return y.sc - x.sc; });
    var used = {}, pairs = [], i;
    for (i = 0; i < ps.length && pairs.length < 5; i++) {
      var q = ps[i];
      if (used[q.a] || used[q.b]) continue;
      pairs.push(q); used[q.a] = 1; used[q.b] = 1;
    }
    var solos = roster().filter(function (n) {
      return D[n].s && !used[n] && !isOut(n) && !busy[n] && !isRefuse(n);
    });
    solos.sort(function (a, b) {
      var A = dims(a), B = dims(b);
      return (B[3] + B[2] + B[4]) - (A[3] + A[2] + A[4]);
    });
    var full = solos.length ? Math.min(4, pairs.length) + 1 : Math.min(5, pairs.length);
    return { pairs: pairs, solos: solos, used: used, full: full };
  }

  /* 一键排：挑四对最强的，最强的压攒底，次强的倒二，剩下填头场和腰。
     别的院子今晚占着的人不排——一个人一夜只能在一处上台。 */
  function autoLineup() {
    var busy = busyElsewhere();
    var plan = planLineup(busy);
    var chosen = plan.pairs.slice(0, 4);
    var solo = plan.solos[0] || null;
    /* 没有单活：拿第五对垫开场，发挥打九折 */
    var opener = solo ? { a: solo, b: null } : (plan.pairs[4] ? plan.pairs[4] : null);

    /* 取次强当倒二，但要满足倒二不盖攒底：两强之间先排好 */
    if (chosen.length >= 2 && chosen[1].sc > chosen[0].sc) {
      var t = chosen[0]; chosen[0] = chosen[1]; chosen[1] = t;
    }
    var rest = chosen.slice(2), i;
    var arr = [opener, rest[0] || null, rest[1] || null, chosen[1] || null, chosen[0] || null];
    /* 一键排也别自己踩雷：倒二真比攒底响，两场对调（比的是真发挥，不是五维和） */
    if (arr[3] && arr[4] && actMid(arr[4]) > actMid(arr[3]) * PRESS_K) {
      var swp = arr[3]; arr[3] = arr[4]; arr[4] = swp;
    }

    var mk = function (c) {
      if (!c) return null;
      var A = dims(c.a), B = dims(c.b);
      var dou = A[0] > B[0] ? c.a : B[0] > A[0] ? c.b : (A[1] <= B[1] ? c.a : c.b);
      return { a: c.a, b: c.b, dou: dou === c.a ? 'a' : 'b' };
    };
    for (i = 1; i < 5; i++) arr[i] = mk(arr[i]);
    arr[0] = opener ? (opener.b ? mk(opener) : { a: opener.a, b: null }) : null;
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
  /* 一场活的"听腻"键：一对按两个人算，群口按三个人算（另记一套，掉得更快） */
  function freshKeyOf(sl) {
    if (!sl || !sl.a) return '';
    if (sl.c) return 'g:' + [sl.a, sl.b || '', sl.c].sort().join('|');
    if (sl.b) return pairKey(sl.a, sl.b);
    return '';
  }
  function freshOfSl(sl) { return (sl && S.fresh && S.fresh[freshKeyOf(sl)]) || 0; }
  function freshMul(sl) {
    if (!sl || (!sl.b && !sl.c)) return 1;
    var g = !!sl.c;
    var n = freshOfSl(sl);
    var warm = g ? FRESH_G_WARM : FRESH_WARM;
    if (n <= warm) return 1;
    var step = g ? FRESH_G_STEP : FRESH_STEP, fl = g ? FRESH_G_FLOOR : FRESH_FLOOR;
    return Math.max(fl, 1 - step * (n - warm));
  }
  function freshPct(sl) { return Math.round((1 - freshMul(sl)) * 100); }
  /* 排座用的罚分：一旦过了热身夜，直接把这位按到替补后头去——
     不然"帮我排"只会把听腻的一对从倒二挪到腰，还是它在台上。 */
  function freshRank(sl) {
    if (!sl || (!sl.b && !sl.c)) return 1;
    var warm = sl.c ? FRESH_G_WARM : FRESH_WARM;
    return freshOfSl(sl) <= warm ? 1 : 0.55;
  }

  /* ---------- 同台：谁跟谁真在一个台上站过 ----------
     后台闲话的资格就这一条。没同过台的人，开口说人家就是编。 */
  function palKey(a, b) { return a < b ? a + '|' + b : b + '|' + a; }
  function palAdd(a, b) {
    if (!a || !b || a === b || !D[a] || !D[b]) return;
    if (!S.pal) S.pal = {};
    var k = palKey(a, b), o = S.pal[k];
    if (typeof o === 'number') o = S.pal[k] = { c: o, d: 0 };
    if (!o) o = S.pal[k] = { c: 0, d: 0 };
    o.c = (o.c || 0) + 1;
    o.d = dayKey();
    var ks = Object.keys(S.pal);
    if (ks.length > 600) {
      ks.sort(function (x, y) { return (S.pal[x].d || 0) - (S.pal[y].d || 0); });
      for (var i = 0; i < 120 && i < ks.length; i++) delete S.pal[ks[i]];
    }
  }
  /* 跟他同过台的人，熟的多排前面 */
  function palsOf(n) {
    var out = [];
    Object.keys(S.pal || {}).forEach(function (k) {
      var p = k.split('|');
      if (p[0] !== n && p[1] !== n) return;
      var other = p[0] === n ? p[1] : p[0];
      if (!D[other]) return;
      out.push({ n: other, c: (S.pal[k] && S.pal[k].c) || 1 });
    });
    out.sort(function (a, b) { return b.c - a.c; });
    return out.map(function (x) { return x.n; });
  }
  function palsWith(a, b) {
    return !!(S.pal && S.pal[palKey(a, b)]);
  }

  /* ---------- 存档 ---------- */
  function newState() {
    var cast = {};
    return {
      rep: REP0, stickUntil: 0, emo: {}, px: {},
      name: DEF_NAME,
      sign: 0, cash: START_CASH, day: 1, season: 1, nights: 0, total: 0,
      level: 0, seats: LEVELS[0].seats,
      up: { face: 0, tea: 0, back: 0, school: 0 },
      cast: cast, train: {}, mo: {}, bought: {}, fresh: {}, exp: {},
      fame: {}, pal: {}, spots: null, cur: 0,
      bets: { n: 0, w: 0, net: 0 },
      lineup: [null, null, null, null, null],
      mix: [32, 6, 2], quota: 0, guide: 0, broke: 0, market: null,
      streak: 0, bestStreak: 0, poach: 0, news: 0,
      out: {}, sus: {}, ride: 0, kept: 0,
      fired: {}, gone: {}, leave: {}, why: {}, sulk: {}, slotRec: {},
      dui: {}, duiDay: {}, duiWho: {}, mt: 0, lie: {}, ccLv: 1, ccMax: 1, rwSeen: 0, rwV: 2,
      st: {},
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
    if (!S.fired) S.fired = {};
    if (!S.gone) S.gone = {};
    if (!S.leave) S.leave = {};
    if (!S.why || typeof S.why !== 'object') S.why = {};
    if (!S.sulk || typeof S.sulk !== 'object') S.sulk = {};
    if (!S.slotRec || typeof S.slotRec !== 'object') S.slotRec = {};
    /* v47：打赏提醒改分档——S.rwSeen 从「第几个一万」改记洋数，旧档在这里折一次 */
    if (S.rwV !== 2) {
      S.rwSeen = Math.max(0, Math.round(+S.rwSeen || 0)) * 10000;
      S.rwV = 2;
    }
    if (!S.dui || typeof S.dui !== 'object') S.dui = {};
    if (!S.duiDay || typeof S.duiDay !== 'object') S.duiDay = {};
    if (!S.duiWho || typeof S.duiWho !== 'object') S.duiWho = {};
    if (typeof S.mt !== 'number') S.mt = 0;
    if (!S.lie || typeof S.lie !== 'object') S.lie = {};   /* v48 裂穴：对子 key → 散桌那天 */
    /* v49 对活改六关：已开到的关 / 当前关 */
    if (!(S.ccMax >= 1)) S.ccMax = 1;
    if (S.ccMax > CC_MAX_LV) S.ccMax = CC_MAX_LV;
    if (!(S.ccLv >= 1)) S.ccLv = 1;
    if (S.ccLv > S.ccMax) S.ccLv = S.ccMax;
    /* v44 迁移：旧档里 leave 是「刚掉到想走」的记号；新规则只有忍满六夜（sulk）才开始算走人倒计时 */
    Object.keys(S.leave).forEach(function (n) {
      if ((S.sulk[n] || 0) < SULK_LIMIT) delete S.leave[n];
    });
    if (!S.st) S.st = {};
    if (typeof S.ride !== 'number') S.ride = 0;
    if (typeof S.kept !== 'number') S.kept = 0;
    if (typeof S.quota !== 'number') S.quota = 0;
    if (typeof S.total !== 'number') S.total = 0;
    if (typeof S.name !== 'string' || !S.name) S.name = DEF_NAME;
    if (typeof S.rep !== 'number') S.rep = REP0;
    if (typeof S.stickUntil !== 'number') S.stickUntil = 0;
    if (!S.emo || typeof S.emo !== 'object') S.emo = {};
    if (!S.px || typeof S.px !== 'object') S.px = {};
    if (!S.bets || typeof S.bets.n !== 'number') S.bets = { n: 0, w: 0, net: 0 };
    if (!S.history) S.history = [];
    if (!S.up) S.up = { face: 0, tea: 0, back: 0, school: 0 };
    if (typeof S.streak !== 'number') S.streak = 0;
    if (typeof S.bestStreak !== 'number') S.bestStreak = 0;
    if (typeof S.poach !== 'number') S.poach = 0;
    if (typeof S.news !== 'number') S.news = 0;
    if (!S.fame || typeof S.fame !== 'object') S.fame = {};
    if (!S.pal || typeof S.pal !== 'object') S.pal = {};
    if (S.level < 0 || S.level >= LEVELS.length) S.level = 0;
    /* 地盘：S 自己就是"当前这块地"，其余几块躺在 S.spots 里。
       切地的时候两边对调，别处所有算法照旧读 S。 */
    if (!S.spots || !S.spots.length) {
      S.spots = [vSnap()];
      S.spots[0].nm = '总号';
    }
    /* 每块地一个固定编号：地市上认的是这个，不是页上的第几号 */
    if (typeof S.landSeq !== 'number') S.landSeq = 0;
    S.spots.forEach(function (sp) {
      if (!sp.id) { S.landSeq++; sp.id = 'L' + S.landSeq; }
    });
    if (typeof S.cur !== 'number' || !S.spots[S.cur]) S.cur = 0;
    S.seats = LEVELS[S.level].seats;
    if (!S.mix || S.mix.length !== 3) S.mix = defaultMix();
    roster().forEach(function (n) { if (!S.cast[n]) S.cast[n] = { ren: 0, fa: 0 }; });
    return true;
  }
  function defaultMix(seats) {
    var s = seats || S.seats;
    var a = Math.round(s * 0.80), b = Math.round(s * 0.15);
    return [a, b, s - a - b];
  }
  function persist() { if (window.__qa && window.__qa.save) { stash(); window.__qa.save(); } }
  /* 成就用的计数：只记"发生过什么"，不参与算钱。存在 S.st 里，跟着存档走。 */
  function stat(k, n) {
    if (!S.st) S.st = {};
    S.st[k] = (S.st[k] || 0) + (n === undefined ? 1 : n);
  }

  /* ---------- 地盘：一个园子可以开几块地 ---------- */
  var VF = ['level', 'sign', 'seats', 'up', 'lineup', 'mix', 'streak', 'bestStreak', 'fresh'];
  function vSnap() {
    var o = {};
    VF.forEach(function (k) { o[k] = S[k]; });
    return o;
  }
  /* 把当前这块地写回册上；切地、存档、算钱之前都要先落一笔 */
  function stash() {
    if (!S || !S.spots || !S.spots[S.cur]) return;
    var keep = S.spots[S.cur].done || 0;
    var o = vSnap();
    o.nm = S.spots[S.cur].nm;
    o.done = keep;
    o.paid = S.spots[S.cur].paid || 0;
    S.spots[S.cur] = o;
  }
  function useSpot(i) {
    if (!S || !S.spots || i === S.cur || !S.spots[i]) return false;
    stash();
    var sp = S.spots[i];
    VF.forEach(function (k) { if (sp[k] !== undefined) S[k] = sp[k]; });
    S.level = clamp(sp.level | 0, 0, LEVELS.length - 1);
    S.seats = LEVELS[S.level].seats;
    if (!S.up) S.up = { face: 0, tea: 0, back: 0, school: 0 };
    if (!S.mix || S.mix.length !== 3 || S.mix[0] + S.mix[1] + S.mix[2] !== S.seats) S.mix = defaultMix(S.seats);
    if (!S.lineup) S.lineup = [null, null, null, null, null];
    S.cur = i;
    G.bet = null;
    bust();
    persist();
    return true;
  }
  function spotName(i) {
    var sp = S.spots[i];
    return (sp && sp.nm) || ('第 ' + (i + 1) + ' 号');
  }
  function spotDone(i) {
    var sp = S.spots[i];
    return !!(sp && sp.done === dayKey());
  }
  function landPrice() {
    return (S.spots || []).length <= 1 ? LAND_FIRST : LAND_NEXT;
  }
  /* 每块地今晚都要开锣：还有几块没开 */
  function landLeft() {
    var n = 0;
    (S.spots || []).forEach(function (sp, i) { if (!spotDone(i)) n++; });
    return n;
  }
  /* 别的院子今晚占着谁：一个人一夜只能在一处上台 */
  function busyElsewhere(excl) {
    var out = {};
    (S.spots || []).forEach(function (sp, i) {
      if (i === S.cur || i === excl) return;
      (sp.lineup || []).forEach(function (sl) {
        if (!sl) return;
        [sl.a, sl.b, sl.c].forEach(function (n) { if (n) out[n] = 1; });
      });
    });
    return out;
  }
  /* 全服榜上挂的是你最好那块地：分号再多，字号仍看最响的那一块 */
  function topSpot() {
    var best = { sign: -1, level: 0 };
    (S.spots || []).forEach(function (sp) {
      if ((sp.sign || 0) > best.sign) { best = { sign: sp.sign || 0, level: sp.level || 0 }; }
    });
    if ((S.sign || 0) > best.sign) best = { sign: S.sign || 0, level: S.level || 0 };
    return best;
  }

  /* ---------- 买地 / 卖地 ---------- */
  /* 一块新地要养一套班子：四对加一个开场。开场没单活也能上一对（打九折），
     所以门槛按"人多不多"算——每块地至少九个人、四对真搭档。 */
  function landNeed() {
    var n = (S.spots || []).length + 1;
    return { pairs: 4 * n, people: 9 * n };
  }
  function landRoom() {
    var need = landNeed();
    var ps = allPairs().length;
    var ppl = roster().length;
    /* 真排一套看看：排不满五场，就是人手摊不开 */
    var plan = planLineup(busyElsewhere());
    return { ok: plan.full >= 5, ps: ps, ppl: ppl, need: need, full: plan.full };
  }
  function buyLand(go) {
    var price = landPrice();
    if (S.cash < price) { toast('开一块地要 ' + num(price) + ' 洋，账上不够'); return; }
    var room = landRoom();
    if (!room.ok) {
      toast('人手摊不开：这块地只能排出 ' + room.full + ' 场（要五场）。'
        + '现在 ' + room.ps + ' 对、' + room.ppl + ' 人——再去集卡，或者先把别的院子歇一场');
      return;
    }
    if (!go) {
      askYes('开一块新地：' + num(price) + ' 洋。<br><br>'
        + '新地是空场子，摆地 40 座，沾总号两成半的招牌；水牌得自己重排。<br>'
        + '从今天起，每天每块地都要开锣，都开过才翻夜。', '开 地', function () { buyLand(1); });
      return;
    }
    stash();
    S.cash -= price;
    var nm = '第 ' + (S.spots.length + 1) + ' 号';
    S.landSeq++;
    S.spots.push({
      id: 'L' + S.landSeq,
      level: 0, sign: Math.max(80, Math.round(S.sign * 0.25)),
      seats: LEVELS[0].seats,
      up: { face: 0, tea: 0, back: 0, school: 0 },
      lineup: [null, null, null, null, null],
      mix: defaultMix(LEVELS[0].seats),
      streak: 0, bestStreak: 0, fresh: {}, done: 0,
      nm: nm, paid: price
    });
    var k = S.spots.length - 1;
    S.cur = -1;
    useSpot(k);
    autoLineup();
    stat('landBuy');
    toast('「' + nm + '」开张了');
    render();
    pushStreet(null);
  }
  function sellLand(i, go) {
    if (!S.spots || S.spots.length <= 1) { toast('只剩这一块地了，卖了就没地方开锣'); return; }
    stash();
    var sp = S.spots[i];
    var paid = sp.paid || (i === 0 ? 0 : LAND_FIRST);
    var back = Math.max(800, Math.round(paid * LAND_BACK));
    if (!go) {
      askYes('把「' + esc(spotName(i)) + '」卖回给系统：只给 ' + num(back) + ' 洋'
        + (paid ? '（当初 ' + num(paid) + ' 洋买的地）' : '') + '。<br><br>地一脱手就没了，上面的座位、设施、招牌一起没。', '卖 掉', function () { sellLand(i, 1); });
      return;
    }
    S.spots.splice(i, 1);
    S.cash += back;
    var target = S.cur;
    if (target > i) target--;
    if (target >= S.spots.length) target = S.spots.length - 1;
    if (target < 0) target = 0;
    S.cur = -1;
    useSpot(target);
    stat('landSell');
    toast('卖了 ' + num(back) + ' 洋');
    render();
    pushStreet(null);
  }

  /* ---------- 地市：同行之间收地、议价 ----------
     一块地挂出去就等于交出去：本地先从册上撤掉（它不能再开锣），
     服务端存一份场地快照（字号、座位、设施，不带班子）。
     下架或者没人要，快照原样退回来；有人买了，快照进他信箱，他来接。 */
  var LAND = {
    list: [], mine: [], got: [], offers: [], deals: [], box: [],
    at: 0, off: false
  };

  function landSnap(sp) {
    var lv = clamp(sp.level | 0, 0, LEVELS.length - 1);
    return {
      level: lv, sign: Math.max(0, Math.round(sp.sign || 0)), seats: LEVELS[lv].seats,
      up: sp.up || { face: 0, tea: 0, back: 0, school: 0 },
      mix: (sp.mix && sp.mix.length === 3 ? sp.mix : defaultMix(LEVELS[lv].seats)),
      lineup: [null, null, null, null, null],
      nm: sp.nm || '', paid: Math.max(0, Math.round(sp.paid || 0))
    };
  }
  /* 一块地进册：地市买来的、下架拿回来的，都走这一道 */
  function landAdd(sp, title, paid) {
    var lv = clamp((sp && sp.level) | 0, 0, LEVELS.length - 1);
    var seats = LEVELS[lv].seats;
    var mix = (sp && sp.mix && sp.mix.length === 3 && sp.mix[0] + sp.mix[1] + sp.mix[2] === seats)
      ? sp.mix : defaultMix(seats);
    stash();
    S.landSeq = (S.landSeq || 0) + 1;
    S.spots.push({
      id: 'L' + S.landSeq,
      level: lv, sign: Math.max(0, Math.round((sp && sp.sign) || 0)), seats: seats,
      up: (sp && sp.up) || { face: 0, tea: 0, back: 0, school: 0 },
      lineup: [null, null, null, null, null], mix: mix,
      streak: 0, bestStreak: 0, fresh: {}, done: 0,
      nm: title || (sp && sp.nm) || ('第 ' + (S.spots.length + 1) + ' 号'),
      paid: Math.max(0, Math.round(paid || (sp && sp.paid) || 0))
    });
    persist(); render();
    pushStreet(null);
  }
  function pullLand(cb) {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkLandPage) { LAND.off = true; if (cb) cb(); return; }
    C.parkLandPage().then(function (d) {
      if (!d || !d.ok) { LAND.off = true; if (cb) cb(); return; }
      LAND.off = false;
      LAND.list = d.list || []; LAND.mine = d.mine || []; LAND.got = d.got || [];
      LAND.offers = d.offers || []; LAND.deals = d.deals || []; LAND.box = d.box || [];
      LAND.at = Date.now();
      if (root) render();
      landTakeBox();
      if (cb) cb();
    });
  }
  /* 付过钱的地先搁在信箱里，人手摊得开就自动接进来 */
  function landTakeBox(manual) {
    var C = window.DANG_CLOUD, b = (LAND.box || [])[0];
    if (!b || !C || !C.parkLandClaim) return;
    if (!manual && !landRoom().ok) return;
    if (manual && !landRoom().ok) {
      toast('人手不够：这块地接进来也排不满五场，先卖一块或者等人');
      return;
    }
    C.parkLandClaim(b.id).then(function (d) {
      if (!d || !d.ok) { pullLand(); return; }
      LAND.box = (LAND.box || []).filter(function (x) { return x.id !== b.id; });
      stat('landGot');
      landAdd(d.spot, d.title, d.price);
      toast('「' + (d.title || '一块地') + '」到手了，班子自己配');
      /* 信箱里可能不止一块：接完这块接着接下一块 */
      if ((LAND.box || []).length) setTimeout(function () { landTakeBox(manual); }, 60);
    });
  }
  function listLand(i, price, floor) {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkLandPut) { toast('云端没连上，地市开不了'); return; }
    if (!S.spots || S.spots.length <= 1) { toast('只剩这一块地了，挂出去就没地方开锣'); return; }
    stash();
    var sp = S.spots[i];
    if (!sp) return;
    var nm = spotName(i);
    if (!sp.id) { S.landSeq = (S.landSeq || 0) + 1; sp.id = 'L' + S.landSeq; }
    C.parkLandPut(sp.id, nm, price, floor, landSnap(sp)).then(function (d) {
      if (!d || !d.ok) {
        toast(d && d.code === 'full' ? '最多同时挂三块地，先等一块出手' : '没挂上，待会儿再试');
        return;
      }
      stash();
      S.spots.splice(i, 1);
      var t = S.cur;
      if (t > i) t--;
      if (t >= S.spots.length) t = S.spots.length - 1;
      if (t < 0) t = 0;
      S.cur = -1;
      useSpot(t);
      stat('landList');
      toast('「' + nm + '」挂到市上了');
      render();
      pushStreet(null);
      pullLand();
    });
  }
  function unlistLand(key, title) {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkLandPull) { toast('云端没连上，地市开不了'); return; }
    C.parkLandPull(key).then(function (d) {
      if (!d || !d.ok) { toast('这块已经不在市上了'); pullLand(); return; }
      landAdd(d.spot, d.title || title, 0);
      toast('「' + (d.title || title || '一块地') + '」拿回来了');
      pullLand();
    });
  }
  function offerLand(key, price) {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkLandOffer) { toast('云端没连上，地市开不了'); return; }
    C.parkLandOffer(key, price).then(function (d) {
      if (!d || !d.ok) {
        var m = { gone: '这块刚被人收了', own: '这是你自己的地', locked: '已经许给别人了' };
        toast(m[d && d.code] || '价没递上去');
        pullLand(); return;
      }
      toast('出价 ' + num(price) + ' 洋，等他点头');
      pullLand();
    });
  }
  function takeOffer(id) {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkLandTake) return;
    C.parkLandTake(id).then(function (d) {
      if (!d || !d.ok) {
        toast(d && d.code === 'stale' ? '这个价已经处理过了' : '没应成');
        pullLand(); return;
      }
      stat('landDeal');
      toast('应了 ' + (d.nick || '同行') + ' 的 ' + num(d.price) + ' 洋，等他来付');
      pullLand();
    });
  }
  function denyOffer(id) {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkLandDeny) return;
    C.parkLandDeny(id).then(function () { pullLand(); });
  }
  function dropOffer(key) {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkLandDrop) return;
    C.parkLandDrop(key).then(function (d) {
      if (!d || !d.ok) { toast(d && d.code === 'taken' ? '他已经应了价，撤不回来了' : '没撤成'); }
      pullLand();
    });
  }
  function buyLandAt(key) {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkLandBuy) { toast('云端没连上，地市开不了'); return; }
    if (!landRoom().ok) {
      toast('人手摊不开：再多一块地就排不满五场，先去集卡');
      return;
    }
    var row = null;
    (LAND.list || []).concat(LAND.deals || []).forEach(function (x) { if (x.key === key) row = x; });
    var price = row ? row.price : 0;
    if (price && S.cash < price) { toast('洋不够：这块要 ' + num(price) + ' 洋'); return; }
    C.parkLandBuy(key).then(function (d) {
      if (!d || !d.ok) {
        var m = { gone: '这块刚被人收了', own: '这是你自己的地', locked: '已经许给别人了' };
        toast(m[d && d.code] || '没买成');
        pullLand(); return;
      }
      S.cash -= (d.price || price);
      persist();
      toast('收了「' + (d.title || '一块地') + '」，' + num(d.price || price) + ' 洋');
      pullLand();
    });
  }

  function renOf(n) { return (S.cast[n] && S.cast[n].ren) || 0; }
  function faOf(n) { return (S.cast[n] && S.cast[n].fa) || 0; }

  /* ---------- 人心：添份子、想走、撂挑子、走人、请回、淤了 ----------
     人情只有一条线：ren -2..2。掉到 -2 是「想走」——还肯上台，不是马上撂挑子。
     v44：连着六夜都是这口气（SULK_LIMIT），才撂挑子不上台；这六夜里台上使响、
     押中、升场、添份子都能把他往回拉（不再油盐不进）。
     撂挑子之后再连着三夜没收心，才真走（LEAVE_GRACE）；走了请回来掏两成身价。
     淤了是另一条路：踢出园子，永不再用；落到街上别家收他半价。 */
  function sulkOf(n) { return (S && S.sulk && S.sulk[n]) || 0; }
  function isRefuse(n) {
    return !!n && renOf(n) <= -2 && sulkOf(n) >= SULK_LIMIT && !isGone(n) && !isFired(n);
  }
  function addRen(n, d, force, why) {
    if (!n || !d || !S || !S.cast[n]) return;
    var before = S.cast[n].ren;
    /* v42：一次打击最多掉一档；再差的场子也不会让人心一夜跌两级 */
    if (d < 0) d = Math.max(d, -1);
    var after = clamp(before + d, -2, 2);
    S.cast[n].ren = after;
    if (d < 0) {
      /* 记下他寒心的缘由：点表情时气泡第一句就说这个 */
      if (!S.why) S.why = {};
      var oldWhy = S.why[n] && S.why[n].say;
      S.why[n] = { d: absDay(), say: why || oldWhy || '心里不痛快。' };
    } else if (after > before) {
      if (S.why && S.why[n]) delete S.why[n];
    }
    if (after > -2) {
      /* 回心转意了：撂挑子的日子与想走的计数一笔勾销 */
      if (S.leave && S.leave[n]) delete S.leave[n];
      if (S.sulk && S.sulk[n]) delete S.sulk[n];
    } else if (before > -2) {
      stat('leave');
    }
  }
  function slMembers(sl) {
    if (!sl) return [];
    var out = [];
    [sl.a, sl.b, sl.c].forEach(function (n) { if (n) out.push(n); });
    return out;
  }
  /* 这一场排的人，今晚上得了台吗 */
  function slCanPlay(sl) {
    if (!sl || !sl.a) return false;
    var ms = slMembers(sl), have = ownedSet();
    for (var i = 0; i < ms.length; i++) {
      var n = ms[i];
      if (!D[n] || !have[n] || isRefuse(n) || isGone(n) || isFired(n) || isOut(n)) return false;
    }
    /* 人是抽到的还不够：单人场只能是单活出身，一对必须真搭过，群口得有一对真搭过（或三个都能单口） */
    if (sl.c) return !!(sl.b && g3ok(sl.a, sl.b, sl.c));
    if (sl.b) return legal(sl.a, sl.b) && !lieOn(sl.a, sl.b);
    return !!D[sl.a].s;
  }
  /* 把各块水牌上已经上不了台的人撤下来；返回有没有动过 */
  function purgeLineup() {
    if (!S) return false;
    var ch = false;
    var fix = function (lu) {
      if (!lu) return;
      for (var i = 0; i < 5; i++) {
        var sl = lu[i];
        if (sl && sl.a && !slCanPlay(sl)) { lu[i] = null; ch = true; }
      }
    };
    fix(S.lineup);
    (S.spots || []).forEach(function (sp, i) { if (i !== S.cur) fix(sp.lineup); });
    return ch;
  }
  /* 把一个人的场次从各块水牌上撤掉（淤了、走了） */
  function benchActor(n) {
    var ch = false;
    var fix = function (lu) {
      if (!lu) return;
      for (var i = 0; i < 5; i++) {
        var sl = lu[i];
        if (sl && slMembers(sl).indexOf(n) >= 0) { lu[i] = null; ch = true; }
      }
    };
    fix(S.lineup);
    (S.spots || []).forEach(function (sp, i) { if (i !== S.cur) fix(sp.lineup); });
    if (ch && G.bet) G.bet = null;
    return ch;
  }
  function goGone(n) {
    if (!S.gone) S.gone = {};
    S.gone[n] = 1;
    if (S.leave) delete S.leave[n];
    if (S.sulk) delete S.sulk[n];
    if (S.slotRec) delete S.slotRec[n];
    S.market = null;
    bust();
  }
  function absDay() { return ((S.season || 1) - 1) * 30 + (S.day || 1); }
  /* v44：翻夜之后盘两笔账——
     ① 掉到「想走」还肯上台的，连着六夜同一口气（SULK_LIMIT）没收心，才撂挑子不上台；
     ② 撂挑子之后再连着三夜（LEAVE_GRACE）还没回心转意，才收拾东西走人。 */
  var SULK_LIMIT = 6;
  var LEAVE_GRACE = 3;
  function sulkCheck() {
    if (!S.sulk) S.sulk = {};
    var started = [];
    roster().forEach(function (n) {
      if (isGone(n) || isFired(n)) {
        delete S.sulk[n];
        if (S.leave) delete S.leave[n];
        return;
      }
      if (renOf(n) <= -2) {
        S.sulk[n] = (S.sulk[n] || 0) + 1;
        if (S.sulk[n] >= SULK_LIMIT) {
          if (!S.leave) S.leave = {};
          if (!S.leave[n]) { S.leave[n] = absDay() - 1; started.push(n); }
        }
      } else {
        delete S.sulk[n];
        if (S.leave) delete S.leave[n];
      }
    });
    return started;
  }
  function walkCheck(r) {
    var walked = [];
    Object.keys(S.leave || {}).forEach(function (n) {
      if (isGone(n) || isFired(n) || renOf(n) > -2) {
        delete S.leave[n];
        if (S.sulk) delete S.sulk[n];
        return;
      }
      if (S.leave[n] + LEAVE_GRACE < absDay()) {
        goGone(n);
        walked.push(n);
        stat('walk');
      }
    });
    if (walked.length) {
      r.walked = walked;
      purgeLineup();
    }
  }
  function giftCost(n) {
    var r = renOf(n);
    if (r >= 2) r = 1; /* v48：人心满了单为说和裂穴，按添一档人心的价收费 */
    var b = Math.max(30, (priceOf(n) || 0) * GIFT_CUT);
    var mul = GIFT_MUL[String(r)] || 1.7;
    return Math.round(b * mul / 10) * 10;
  }
  function rehireCost(n) { return Math.ceil(priceOf(n) * REHIRE_MUL); }
  function letgoPrice(n) { return Math.max(100, Math.round(priceOf(n) * LETGO_MUL / 10) * 10); }
  /* 名气：电台、电视台、短视频一路捧出去，人才算"角儿"。
     名气进两处：台上更吃得开（发挥），人更贵（身价、撬价）。 */
  var FAME_CAP = 6;
  function fameOf(n) { return (S.fame && S.fame[n]) || 0; }
  function fameMul(n) { return 1 + 0.18 * fameOf(n); }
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
    if (sl.c && D[sl.c]) {
      /* 群口：三个人一台。逗的取最高的活、捧的取最高的量，
         底和火也都往上够一格——三个人压场，本来就跟一对不一样。 */
      var arr = [A, dims(sl.b || sl.a), dims(sl.c)];
      var m0 = 0, m1 = 0, m4 = 0, s2 = 0, s3 = 0;
      arr.forEach(function (v) {
        m0 = Math.max(m0, v[0]); m1 = Math.max(m1, v[1]); m4 = Math.max(m4, v[4]);
        s2 += v[2]; s3 += v[3];
      });
      var gd = Math.min(CAP, Math.round(s2 / 3) + 2), gw = Math.round(s3 / 3);
      var gl = Math.min(CAP, m1 + 2), gb = Math.min(CAP, m4 + 2);
      return { huo: m0, liang: gl, di: gd, wen: gw, bao: gb, sum: m0 + gl + gd + gw + gb, g3: 1 };
    }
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
  var BORD = { n: 0, list: [], me: null, at: 0, land: null };   /* 全服榜：赚洋 + 分店 */
  var HOLD = { list: [], at: 0 };                   /* 全服：谁家记着哪个角儿 */
  var LGO = { list: [], at: 0 };                    /* 全服：别家园子放出来的人（淤了的，便宜） */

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
  /* 别家淤了、放到街上的人：全服一张小表，谁收走谁删行 */
  function pullLetgo(cb) {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkLetgoList) { if (cb) cb(); return; }
    C.parkLetgoList().then(function (d) {
      if (d && d.ok && d.list) {
        LGO.list = d.list; LGO.at = Date.now();
        if (root) render();
      }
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
      sheet('<div class="p2-sh-hd"><b>有 人 撬 你 的 人</b>'
        + '<button class="p2-sh-x" data-pclose="1">收好</button></div>'
        + '<div class="p2-sh-bd"><div class="p2-notice">让台费已经记到你账上</div>'
        + d.list.map(function (x) {
          return '<div class="p2-line"><span>' + esc(x.txt) + '</span><b class="good">+'
            + num(x.amt || 0) + '</b></div>';
        }).join('')
        + (amt ? '<p class="p2-tip">合计 <b>+' + num(amt) + ' 洋</b>，直接进了你的账。</p>' : '')
        + '</div>');
    });
  }
  /* ---------- 街坊互动：捧场 / 砸场子 ----------
     出手的人当场掏钱、自担风险；帖子记在云端（一人一天最多五次，对同一家同一种手段一天一次）。
     对方下次进园子时领回执，才在对方账上结算名声和招牌。 */
  function favorCost(kind, lv) {
    var l = clamp(lv | 0, 0, 4);
    return kind === 'smash' ? 260 + 100 * l : 120 + 40 * l;
  }
  function repTitle(v) {
    v = clamp(v, REP_MIN, REP_MAX);
    return v >= 85 ? '金字招牌' : v >= 70 ? '有口皆碑' : v >= 52 ? '街坊买账'
      : v >= 35 ? '不上不下' : v >= 20 ? '没人待见' : '砸了招牌';
  }
  function favorTarget(uid) {
    var ls = NEI.list || [];
    for (var i = 0; i < ls.length; i++) if (ls[i] && ls[i].uid === uid) return ls[i];
    return null;
  }
  function favorNote(d) {
    if (!d) return '没递进去，回头再试';
    if (d.code === 'off') return '要联网才够得着街坊';
    if (d.code === 'done') return '今天已经对他出过这一手了';
    if (d.code === 'limit') return '今天出手满 5 次了，明天再来';
    if (d.code === 'notarget') return '人家园子关了门，帖子递不进去';
    return '没递进去，回头再试';
  }
  function favorAsk(uid, kind) {
    var tg = favorTarget(uid);
    if (!tg) { toast('这位街坊找不着了，回头再刷一下街'); return; }
    var k = kind === 'smash' ? 'smash' : 'cheer';
    var lv = clamp(tg.lv | 0, 0, 4), cost = favorCost(k, lv);
    var h = '<div class="p2-sh-hd"><b>' + (k === 'smash' ? '去 砸 场 子' : '去 捧 个 场') + '</b>'
      + '<button class="p2-sh-x" data-pclose="1">算了</button></div>'
      + '<div class="p2-sh-bd">'
      + '<div class="p2-notice">「' + esc(tg.nick || '同行') + '」· ' + LEVELS[lv].n
      + ' · 招牌 ' + num(tg.sign || 0) + '</div>';
    if (k === 'cheer') {
      h += '<div class="p2-line"><span>请一班人去叫个好，花 <b>' + num(cost) + ' 洋</b></span>'
        + '<b class="good">名声 +1 · 招牌 +4</b></div>'
        + '<p class="p2-tip">帖子到了对方园子里，对方领回执时：<b>名声 +2、招牌 +12</b>，记你一份人情。'
        + '对同一家园子，一天只能捧一次。</p>';
    } else {
      var fp = Math.round((0.15 + 0.10 * lv) * 100);
      h += '<div class="p2-line"><span>雇几个人去搅他的场子，花 <b>' + num(cost) + ' 洋</b></span>'
        + '<b class="bad">名声 −1</b></div>'
        + '<p class="p2-tip">砸成了，对方领回执时：<b>名声 −3、招牌 −16</b>。'
        + '字号越大门面越硬——这一家失手的机会约 <b>' + fp + '%</b>；失了手钱照花，'
        + '自己还落个<b>名声 −3、招牌 −8</b>。对同一家园子，一天只能砸一次。</p>';
    }
    h += '<button class="p2-go" id="p2FavGo" data-fgo="' + esc(uid) + '" data-fkind="' + k + '"'
      + (S.cash < cost ? ' disabled' : '') + '>'
      + (S.cash < cost ? '洋不够（要 ' + num(cost) + '）' : (k === 'smash' ? '砸 了 · ' : '去 捧 场 · ') + num(cost) + ' 洋')
      + '</button></div>';
    sheet(h);
  }
  function favorAct(uid, kind) {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkFavor) { toast('要联网才够得着街坊'); return; }
    var tg = favorTarget(uid);
    if (!tg) { toast('这位街坊找不着了，回头再刷一下街'); closeSheet(); return; }
    var k = kind === 'smash' ? 'smash' : 'cheer';
    var lv = clamp(tg.lv | 0, 0, 4), cost = favorCost(k, lv);
    if (S.cash < cost) { toast('洋不够，要 ' + num(cost) + ' 洋'); return; }
    if (k === 'smash' && Math.random() < (0.15 + 0.10 * lv)) {
      S.cash -= cost;
      S.rep = clamp(repOf() - 3, REP_MIN, REP_MAX);
      S.sign = Math.max(0, S.sign - 8);
      stat('smashN'); stat('smashFail');
      persist();
      closeSheet();
      render();
      toast('失了手——人家早有防备，钱白花还落个坏名声');
      return;
    }
    C.parkFavor(uid, k).then(function (d) {
      if (!d || !d.ok) { toast(favorNote(d)); return; }
      S.cash -= cost;
      if (k === 'cheer') {
        S.rep = clamp(repOf() + 1, REP_MIN, REP_MAX);
        S.sign += 4;
        stat('cheerN');
      } else {
        S.rep = clamp(repOf() - 1, REP_MIN, REP_MAX);
        stat('smashN'); stat('smashOk');
      }
      persist();
      closeSheet();
      render();
      toast(k === 'smash' ? '帖子递过去了——对方进园子就有得受' : '帖子递过去了——对方进园子就看得见');
    });
  }
  function pullFavor() {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkFavorPull) return;
    C.parkFavorPull().then(function (d) {
      if (!d || !d.ok || !d.list || !d.list.length) return;
      var cheer = 0, smash = 0;
      d.list.forEach(function (x) { if (x && x.kind === 'smash') smash++; else cheer++; });
      var cN = Math.min(cheer, 3), sN = Math.min(smash, 3);
      if (cheer) { S.rep = clamp(repOf() + 2 * cN, REP_MIN, REP_MAX); S.sign += 12 * cN; }
      if (smash) {
        S.rep = clamp(repOf() - 3 * sN, REP_MIN, REP_MAX);
        S.sign = Math.max(0, S.sign - 16 * sN);
      }
      if (cheer) stat('favCheer', cheer);
      if (smash) stat('favSmash', smash);
      persist();
      if (root) render();
      if ((S.guide || 0) < GUIDE.length) {
        toast('园子来客：' + (cheer ? cheer + ' 位捧场 ' : '') + (smash ? smash + ' 位砸场子' : ''));
        return;
      }
      var h = '<div class="p2-sh-hd"><b>' + (smash ? '有人来砸场子' : '街坊来捧场') + '</b>'
        + '<button class="p2-sh-x" data-pclose="1">收好</button></div>'
        + '<div class="p2-sh-bd">'
        + '<div class="p2-notice">'
        + (cheer ? '有 <b>' + cheer + '</b> 位街坊来捧场：名声 +' + (2 * cN) + '、招牌 +' + (12 * cN) + '。' : '')
        + (smash ? '有 <b>' + smash + '</b> 位来砸场子：名声 −' + (3 * sN) + '、招牌 −' + (16 * sN) + '。' : '')
        + '</div>'
        + d.list.map(function (x) {
          var sm = x.kind === 'smash';
          return '<div class="p2-line"><span>' + esc(String(x.nick || '同行'))
            + (sm ? ' 带人来砸场子' : ' 来园子捧了个场') + '</span>'
            + '<b class="' + (sm ? 'bad' : 'good') + '">' + (sm ? '砸' : '捧') + '</b></div>';
        }).join('')
        + '<p class="p2-tip">这份人情（或这笔账）已经落到了名声和招牌上。</p></div>';
      sheet(h);
    });
  }
  function streetBlock() {
    var list = (NEI.list || []).filter(function (n) {
      return n && n.uid && n.uid !== meUid();
    }).slice(0, 6);
    if (!list.length) {
      return '<div class="p2-cap" style="margin-top:16px"><h4>街 坊</h4><span>等真人开张</span></div>'
        + '<div class="p2-notice">这条街上还没别的真人园子，眼下是几位虚拟同行陪你分客。'
        + '等有真人开了张，这儿就能去捧场，也能去砸场子。</div>';
    }
    var h = '<div class="p2-cap" style="margin-top:16px"><h4>街 坊</h4><span>每天最多出手 5 次</span></div>'
      + '<div class="p2-notice">捧场：花小钱结个人情，自己得名，对方也沾光。砸场子：花钱坏对方招牌和名声，'
      + '字号越大越难砸动；失了手钱照花，还败自己的名声。帖子的回执，对方进园子才领得到。</div>';
    list.forEach(function (n) {
      var lv = clamp(n.lv | 0, 0, 4);
      h += '<div class="p2-fav">'
        + '<div class="p2-fav-t"><b>' + esc(n.nick || '无名园子') + '</b>'
        + '<i>' + LEVELS[lv].n + ' · 招牌 ' + num(n.sign || 0)
        + (n.total ? ' · 累赚 ' + num(n.total) : '') + '</i></div>'
        + '<div class="p2-fav-a">'
        + '<button class="cheer" data-cheer="' + esc(n.uid) + '">捧 ' + num(favorCost('cheer', lv)) + '</button>'
        + '<button class="smash" data-smash="' + esc(n.uid) + '">砸 ' + num(favorCost('smash', lv)) + '</button>'
        + '</div></div>';
    });
    return h;
  }
  function showEmo(btn, n) {
    if (!btn || !n) return;
    var old = el('p2Bubble');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var k = moodOf(n), md = MDEF(k), line = moodSay(n), why = moodWhy(n);
    if (!line && !why) return;
    var b = document.createElement('div');
    b.id = 'p2Bubble'; b.className = 'p2-bubble';
    b.innerHTML = '<b>' + esc(n) + '<i>' + esc(md.name) + '</i></b>'
      + (why ? '<p class="p2-why">' + esc(why) + '</p>' : '')
      + (line ? '<p>' + esc(line) + '</p>' : '');
    document.body.appendChild(b);
    var r = btn.getBoundingClientRect(), br = b.getBoundingClientRect();
    var vw = window.innerWidth || 390, vh = window.innerHeight || 800;
    var left = clamp(r.left + r.width / 2 - br.width / 2, 10, Math.max(10, vw - br.width - 10));
    var top = r.top - br.height - 10;
    if (top < 12) { top = Math.min(vh - br.height - 12, r.bottom + 10); b.classList.add('dn'); }
    b.style.left = Math.round(left) + 'px';
    b.style.top = Math.round(Math.max(10, top)) + 'px';
    btn.classList.remove('tap'); void btn.offsetWidth; btn.classList.add('tap');
    if (G.emoT) clearTimeout(G.emoT);
    G.emoT = setTimeout(function () {
      var x = el('p2Bubble');
      if (x && x.parentNode) x.parentNode.removeChild(x);
    }, 4800);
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
    var wMine = (signEff() + 60) * lineupWeighted() * (1 + 0.06 * (S.up.face || 0)) * (1 + (repOf() - REP0) * 0.002);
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

  /* ---------- v47 对活、满堂对活：台上发挥的加成（与人心、默契、名气同走 bonusOf） ---------- */
  function duiLv(a, b) {
    if (!S || !S.dui || !a || !b) return 0;
    var k = pairKey(a, b);
    return k ? (S.dui[k] || 0) : 0;
  }
  function duiOf(sl) {
    if (!sl) return 0;
    var m = slMembers(sl), best = 0;
    for (var i = 0; i < m.length; i++) {
      for (var j = i + 1; j < m.length; j++) {
        if (!legal(m[i], m[j])) continue;
        var k = pairKey(m[i], m[j]);
        if (k && (S.dui[k] || 0) > best) best = S.dui[k] || 0;
      }
    }
    return best;
  }
  function mtOn() { return !!(S && S.mt && S.mt >= absDay()); }

  /* ---------- 单场发挥 ----------
     bonusOf 是唯一口径：赔率（betChance）和实演（act）都从它走。
     v17 之前 betChance 只算默契、act 还算人心和疲劳，两边对不上，
     结果"人心死心塌地时押 4 线"变成稳赚 27% 的套利——这里改死。 */
  function bonusOf(sl) {
    var n1 = sl.a, n2 = sl.b, n3 = sl.c;
    var ms = n3 ? [n1, n2, n3] : (n2 ? [n1, n2] : [n1]);
    var ren = 0, fam = 0;
    ms.forEach(function (n) { ren += renOf(n); fam += fameOf(n); });
    ren /= ms.length; fam /= ms.length;
    var fa = 99;
    ms.forEach(function (n) { fa = Math.min(fa, faOf(n)); });
    /* 群口没有"一对"的默契，按六成算，但三个人各顶一角，本来就不靠默契吃饭 */
    var mo = n3 ? (moOf(n1, n2 || n1) + 58) / 2 : moOf(n1, n2);
    /* v38 限量传奇：马三立·张庆森真搭起来，效果格外响 */
    var lg = (n2 && !n3 && isLegendPair(n1, n2) && legendOwned()) ? LEGEND_BONUS : 0;
    /* v47 对活（一层 +DUI_BONUS，最多 DUI_MAX 层）与满堂对活（整台 +MT_BONUS） */
    var dq = duiOf(sl) * DUI_BONUS + (mtOn() ? MT_BONUS : 0);
    return ren * 5 + (mo - 50) / 10 - fa + fam * 1.8 + (n3 ? 2 : 0) + lg + dq;
  }
  function tierOf(v) {
    var t = 0;
    for (var k = 0; k < TH.length; k++) if (v >= TH[k]) t = k + 1;
    return t;
  }

  /* 倒二压底：倒二真比攒底还火，攒底上台接不住，发挥要挨这一刀。
     比的是两场"落在中间的那个发挥"的倍数（隐藏的乘法），不是五维相加——
     有人活量高、有人底火高，相加比出来的是谁门类全，不是谁更响。
     倒二得高过攒底 PRESS_K 成才算压住，高得越多罚得越重。
     实演（runNight）和赔率（betChance）必须共用这一处。 */
  function actMid(sl) {
    if (!sl || !D[sl.a]) return 0;
    var d = pairDims(sl), bonus = bonusOf(sl);
    var lo = 6 + d.wen * 2.0 + bonus;
    var hi = Math.max(lo + 10, 20 + d.bao * 3.4 + bonus);
    var mid = (lo + hi) / 2;
    if (!sl.b && !sl.c) mid *= (D[sl.a].s ? 1.02 : 0.90);
    if (sl.c) mid *= 1.05;
    return mid * freshMul(sl);
  }
  function pressOf() {
    if (!S.lineup[3] || !S.lineup[4]) return { pen: 0, ratio: 1, hot: 0 };
    var e2 = actMid(S.lineup[3]), ec = actMid(S.lineup[4]);
    if (!e2 || !ec) return { pen: 0, ratio: 1, hot: 0 };
    var ratio = e2 / ec;
    var hot = ratio / PRESS_K;
    return {
      pen: hot > 1 ? Math.min(PRESS_CAP, (hot - 1) * PRESS_SCALE) : 0,
      ratio: ratio, hot: hot
    };
  }
  function pressedOf() { return pressOf().pen; }

  /* 这个攒底今晚能落到哪个区间（含倒二的那一刀） */
  function rangeOf() {
    var sl = S.lineup[4];
    if (!sl) return null;
    var d = pairDims(sl), bonus = bonusOf(sl);
    var mul = (!sl.b && !sl.c) ? (D[sl.a].s ? 1.02 : 0.90) : 1;
    if (sl.c) mul *= 1.05;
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
    if (!sl.b && !sl.c) v *= (D[sl.a].s ? 1.02 : 0.90);
    if (sl.c) v *= 1.05;
    v *= freshMul(sl);
    return { v: v, t: tierOf(v) };
  }
  /* 越了：一场五段，偶尔（YUE_P）后头某一场跟前头的段子撞了同一路数。
     不落到具体活名上——可能是垫话、可能是包袱、也可能整个类型走重了，
     面板上只说"撞了垫话/包袱/活的路数"，扣的是那一场的发挥。 */
  function rollYue(idx) {
    if (idx <= 0 || Math.random() >= YUE_P) return null;
    return {
      dup: 1 + ((Math.random() * idx) | 0),
      why: YUE_WHY[(Math.random() * YUE_WHY.length) | 0]
    };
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
  /* 返场：攒底到了山崩地以上，台下不走，往台上送花篮。
     一对一百洋，园子抽三成，七成当场分给演员（那份不进咱的账）。
     唱得越响、名气越大，越可能一次上来好几对。 */
  function encoreOf(t) {
    if (t < 5) return null;
    var p = 1;
    if (t >= 6) {
      if (Math.random() < 0.22) p++;
      if (t >= 7 && Math.random() < 0.07) p++;
    }
    var s5 = S.lineup[4], fam = 0, cnt = 0;
    [s5.a, s5.b, s5.c].forEach(function (n) {
      if (!n) return; fam += fameOf(n); cnt++;
    });
    fam = cnt ? fam / cnt : 0;
    /* 名气六级的人压场，多一篮的机会三成上下 */
    if (fam && Math.random() < 0.05 * fam) p++;
    p = Math.min(5, p);
    var total = p * BASKET;
    var mine = Math.round(total * BASKET_CUT);
    return { pairs: p, total: total, mine: mine, theirs: total - mine };
  }

  /* ---------- 赶场 ----------
     开了几块地，同一个人一夜里能两边赶场：前一场演完，赶到别处演后一场。
     场次隔得开就赶得上；两场挨着（或者撞在同一场），就得赌——五成误场。
     误的那一场白使，园子退票赔观众，演员倒贴一半，还是抵不上赔的。 */
  function nightSlots() {
    var out = [], has = false;
    (S.spots || []).forEach(function (sp, si) {
      var lu = si === S.cur ? S.lineup : (sp.lineup || []);
      out.push({ si: si, lu: lu || [] });
      has = true;
    });
    if (!has) out.push({ si: 0, lu: S.lineup || [] });
    return out;
  }
  function chaseScan() {
    var slots = nightSlots(), risk = {}, ok = [];
    for (var i = 0; i < 5; i++) {
      var sl = S.lineup[i]; if (!sl) continue;
      var mem = slMembers(sl), hit = null;
      for (var m = 0; m < mem.length && !hit; m++) {
        var n = mem[m];
        for (var s = 0; s < slots.length && !hit; s++) {
          var lu = slots[s].lu;
          for (var j = 0; j < 5; j++) {
            if (slots[s].si === S.cur && j === i) continue;
            var o = lu[j]; if (!o) continue;
            if (slMembers(o).indexOf(n) < 0) continue;
            var d = Math.abs(j - i);
            if (d <= 1) {
              /* 撞在同一场，或者本场紧挨着上一场（j = i-1）：这一场要赌 */
              if (j < i || d === 0) { hit = { who: n, from: j + 1, si: slots[s].si }; break; }
            } else if (j < i) {
              ok.push({ i: i, who: n, from: j + 1 });
              break;
            }
          }
          if (hit) break;
        }
      }
      if (hit) risk[i] = hit;
    }
    return { risk: risk, ok: ok };
  }
  /* 这一场里有没有人今晚上别处还有一场（水牌上打个「赶场」的记号） */
  function chaseOn(sl, i) {
    if (!sl) return false;
    var slots = nightSlots(), mem = slMembers(sl);
    for (var s = 0; s < slots.length; s++) {
      var lu = slots[s].lu;
      for (var j = 0; j < 5; j++) {
        if (slots[s].si === S.cur && j === i) continue;
        var o = lu[j]; if (!o) continue;
        var om = slMembers(o);
        for (var m = 0; m < mem.length; m++) if (om.indexOf(mem[m]) >= 0) return true;
      }
    }
    return false;
  }
  function tonightCount(n) {
    var c = 0, slots = nightSlots();
    for (var s = 0; s < slots.length; s++) {
      var lu = slots[s].lu;
      for (var j = 0; j < 5; j++) {
        var o = lu[j];
        if (o && slMembers(o).indexOf(n) >= 0) c++;
      }
    }
    return c;
  }

  /* ---------- v36 园子里的插曲（随机事件）+ 名声 ---------- */
  function repOf() { return clamp(typeof S.rep === 'number' ? S.rep : REP0, REP_MIN, REP_MAX); }
  function slTop(sl, k) {
    var m = 0;
    slMembers(sl).forEach(function (n) { if (n && dims(n)[k] > m) m = dims(n)[k]; });
    return m;
  }
  function evAdd(evs, good, n, t) { evs.push({ good: !!good, n: n, t: t }); }
  function stageMembers() {
    var out = [];
    S.lineup.forEach(function (sl) { if (sl) slMembers(sl).forEach(function (n) { if (out.indexOf(n) < 0) out.push(n); }); });
    return out;
  }
  function rollActEvents(acts, bag, evs) {
    var i, b;
    /* 前一场凉了，后一场接不住 */
    for (i = 1; i < 5; i++) {
      if (acts[i].mis || acts[i - 1].mis) continue;
      if (acts[i - 1].t <= 1 && acts[i].t >= 3 && acts[i].t <= 6) {
        b = Math.max(1, acts[i].v - 2);
        acts[i].v = b; acts[i].t = tierOf(b);
        evAdd(evs, false, '场子凉了', POSNAME[i - 1] + '没使响，台下还没缓过来，'
          + POSNAME[i] + '接得吃力，发挥 −2。');
        break;
      }
    }
    /* 报错活 */
    if (Math.random() < 0.015 * Math.max(0.3, 1 - 0.15 * (S.up.face || 0))) {
      var bi = 1 + ((Math.random() * 4) | 0), bv = Math.max(1, acts[bi].v - 2);
      acts[bi].v = bv; acts[bi].t = tierOf(bv);
      evAdd(evs, false, '报错活', '报幕的张冠李戴，把' + POSNAME[bi] + '的活报岔了，台下一愣，发挥 −2。');
    }
    /* 台下有人打喷嚏 / 手机响 / 孩子哭 */
    if (Math.random() < 0.025) {
      var di = 1 + ((Math.random() * 4) | 0);
      if (slTop(S.lineup[di], 3) >= 17) {
        evAdd(evs, true, '稳住阵脚', '台下有人打喷嚏、手机又响，' + POSNAME[di] + '一句现挂圆回来，没掉范儿。');
      } else {
        var dv = Math.max(1, acts[di].v - 1);
        acts[di].v = dv; acts[di].t = tierOf(dv);
        evAdd(evs, false, '台下走神', '台下有人打喷嚏、孩子哭，' + POSNAME[di] + '被带偏了，发挥 −1。');
      }
    }
  }
  /* v38 酥粘：行话本义是粘子要散（观众坐不住、往门口张望）。
     沾上它接下来几夜实收 −8%、招牌只涨九成；撞上「圆粘子」把场子兜住才解得掉。 */
  function isStick() { return !!(S && (S.stickUntil || 0) >= absDay()); }
  function stickLeft() { return Math.max(0, (S.stickUntil || 0) - absDay()); }
  function reqOk(req) {
    if (!req) return true;
    var lv = S.level || 0, rep = repOf(), cash = S.cash || 0, up = S.up || {};
    var stage = stageMembers(), ros = roster();
    var hasPair = false, hasSolo = false;
    S.lineup.forEach(function (sl) {
      if (!sl) return;
      if (sl.c) { } else if (sl.b) hasPair = true; else hasSolo = true;
    });
    var anyFame = false;
    stage.forEach(function (n) { if (fameOf(n) >= 2) anyFame = true; });
    var conds = {
      lv1: lv >= 1, lv2: lv >= 2, lv3: lv >= 3, lv4: lv >= 4,
      repHi: rep >= 70, repLo: rep < 35, repVLo: rep < 20,
      rich: cash >= 3000, poor: cash < 600,
      pair: hasPair, solo: hasSolo, stage: stage.length > 0, ros: ros.length > 0,
      face1: (up.face || 0) >= 1, face2: (up.face || 0) >= 2, tea1: (up.tea || 0) >= 1,
      back1: (up.back || 0) >= 1, school1: (up.school || 0) >= 1,
      noface: !(up.face || 0), noback: !(up.back || 0), notea: !(up.tea || 0), noschool: !(up.school || 0),
      fame: anyFame, land2: (S.spots || []).length >= 2
    };
    var arr = String(req).split(',');
    for (var i = 0; i < arr.length; i++) {
      var c = arr[i].replace(/^\s+|\s+$/g, '');
      if (c && !conds[c]) return false;
    }
    return true;
  }
  function pickStageName() {
    var ms = stageMembers();
    if (ms.length) return ms[(Math.random() * ms.length) | 0];
    var rs = roster();
    return rs.length ? rs[(Math.random() * rs.length) | 0] : '';
  }
  /* 两百多桩插曲：每一桩的概率都极小，一晚最多撞上两桩 */
  function rollRareEvents(acts, pre, bag, evs) {
    var pool = window.PARK_EVENTS || [];
    if (!pool.length) return;
    var got = 0;
    for (var i = 0; i < pool.length && got < 2; i++) {
      var e = pool[i];
      if (!e || !(e.p > 0)) continue;
      if (e.req && !reqOk(e.req)) continue;
      if (Math.random() >= e.p) continue;
      var nm = '', txt = e.d || '';
      if (txt.indexOf('{a}') >= 0 || e.ren || e.emo) nm = pickStageName();
      if (txt.indexOf('{a}') >= 0 && !nm) continue;
      var amt = Math.abs(e.side || e.sign || e.rep || 0);
      txt = txt.replace(/\{a\}/g, nm).replace(/\{amt\}/g, String(amt));
      bag.side += e.side || 0;
      bag.sign += e.sign || 0;
      bag.rep += e.rep || 0;
      if (e.ren && nm) {
        bag.ren[nm] = (bag.ren[nm] || 0) + e.ren;
        if (e.ren < 0) bag.renWhy[nm] = '今儿赶上「' + e.t + '」，心里头堵得慌。';
      }
      if (e.renAll) stageMembers().forEach(function (x) {
        bag.ren[x] = (bag.ren[x] || 0) + e.renAll;
        if (e.renAll < 0) bag.renWhy[x] = '园子今儿赶上「' + e.t + '」，闹得大伙儿都不痛快。';
      });
      if (e.stick) bag.stick = Math.max(bag.stick || 0, e.stick);
      if (e.unstick) bag.unstick = 1;
      if (e.emo && nm) bag.emo[nm] = e.emo;
      evAdd(evs, e.g > 0 ? true : (e.g < 0 ? false : null), e.t, txt);
      got++;
    }
  }
  function rollSideEvents(acts, pre, bag, evs) {
    var i;
    /* 台下一场使泥了：圆回来了 / 观众闹事 */
    var low = -1;
    for (i = 4; i >= 1; i--) { if (acts[i].t <= 1 && !acts[i].mis) { low = i; break; } }
    if (low >= 0 && Math.random() < 0.5) {
      if (slTop(S.lineup[low], 3) >= 17) {
        bag.sign += 10; bag.rep += 1;
        slMembers(S.lineup[low]).forEach(function (n) { bag.ren[n] = (bag.ren[n] || 0) + 1; });
        evAdd(evs, true, '圆回来了', POSNAME[low] + '使泥了，台下有人喊“下去吧”，演员一句现挂把场子兜住，反倒叫了个好。');
      } else {
        var rf = Math.round(pre.gross * WEIGHT[low] * 0.5);
        bag.side -= rf; bag.sign -= 8; bag.rep -= 2;
        slMembers(S.lineup[low]).forEach(function (n) {
          bag.ren[n] = (bag.ren[n] || 0) - 1;
          bag.renWhy[n] = '使泥了，台下喊“下去吧”、还有人闹着退票，我这张脸没地儿搁。';
        });
        evAdd(evs, false, '观众闹事', POSNAME[low] + '使泥了，台下喊“下去吧”，有人闹着要退票，退了 '
          + num(rf) + ' 洋，招牌也折了。');
      }
    }
    /* 其余全是两百多桩小概率插曲 */
    rollRareEvents(acts, pre, bag, evs);
  }


  function runNight() {
    var pre = seatCalc(crowd().got, S.mix);
    var gate = S.seats * 0.15;
    var empty = S.lineup.some(function (x) { return !x; });

    if (pre.occ < gate || empty) {
      return {
        back: true, occ: pre.occ, gate: gate, acts: [], whole: 0, encore: 0,
        gross: 0, real: 0, wage: WAGE * 5 * 0.5, fixed: fixedCost() * 0.5,
        openCost: 0, net: -(WAGE * 5 * 0.5 + fixedCost() * 0.5),
        pressed: 0, bet: null, signGain: 0, occ_u: pre.u,
        events: [], sideAdj: 0, repDelta: 0, evRen: {}, stick: false, stickDays: 0, evEmo: {}, unstick: false
      };
    }

    var acts = [], i, g3 = 0, g3i = [];
    var bag = { side: 0, sign: 0, rep: 0, ren: {}, renWhy: {}, stick: 0, emo: {}, unstick: 0 }, evs = [];
    for (i = 0; i < 5; i++) {
      var r = act(S.lineup[i]);
      /* 开场上一对：圆粘子不如单口，打九折 */
      if (i === 0 && S.lineup[0].b) {
        r.v = Math.max(1, r.v * 0.9);
        r.t = tierOf(r.v);
      }
      var yue = rollYue(i);
      if (yue) {
        r.v = Math.max(1, r.v - YUE_PEN);
        r.t = tierOf(r.v);
      }
      acts.push({ t: r.t, v: r.v, dup: yue ? yue.dup : 0, why: yue ? yue.why : '' });
      if (S.lineup[i].c) { g3++; g3i.push(i); }
    }
    /* 赶场误场：挨着场的赶法，有一半赶不上 */
    var cs = chaseScan(), mis = [], misFee = 0, misBack = 0;
    Object.keys(cs.risk).forEach(function (k) {
      var mi = +k;
      if (Math.random() < CHASE_P) {
        mis.push({ i: mi, who: cs.risk[k].who, from: cs.risk[k].from });
        acts[mi].v = 1; acts[mi].t = 0; acts[mi].mis = 1;
      }
    });
    mis.forEach(function (x) {
      misFee += Math.round(pre.gross * WEIGHT[x.i] * CHASE_FEE);
    });
    if (mis.length) misBack = Math.round(misFee * CHASE_BACK);
    /* 一场里两段以上群口：台下要看的是"对儿"，群口一晚上来两回就散了 */
    if (g3 >= 2) {
      g3i.forEach(function (k) {
        var v3 = Math.max(1, acts[k].v * 0.72);
        acts[k].t = tierOf(v3); acts[k].v = v3; acts[k].gv = 1;
      });
    }
    /* 倒二不能压攒底 */
    var press = pressOf();
    if (press.pen > 0) {
      var v2 = Math.max(1, acts[4].v - press.pen);
      acts[4].t = tierOf(v2); acts[4].v = v2;
    }
    /* 台口上的插曲：报错活、场子凉了、打喷嚏（先动发挥，再算整场） */
    rollActEvents(acts, bag, evs);

    var bot = COEF[acts[4].t];
    var others = (COEF[acts[0].t] + COEF[acts[1].t] + COEF[acts[2].t] + COEF[acts[3].t]) / 4;
    var whole = (bot * 0.6 + others * 0.4) * (1 + 0.04 * (S.up.back || 0));
    if (g3 >= 2) whole *= G3_WHOLE;
    /* 返场花篮：不进票房，是台下另给的；园子只落自己那三成 */
    var enc = encoreOf(acts[4].t);
    var real = pre.gross * whole;
    /* 散场里的插曲：泥了圆场 + 两百多桩小概率奇遇 */
    rollSideEvents(acts, pre, bag, evs);
    /* 酥粘：粘子要散，这一夜实收少落 8%（这一夜圆回粘子就免了这一刀） */
    if (isStick() && !bag.unstick) bag.side -= Math.round(real * 0.08);
    var net = real + (enc ? enc.mine : 0)
      - WAGE * 5 - fixedCost() - pre.openCost - misFee + misBack + bag.side;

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
    if (isStick() && !bag.unstick) signGain *= 0.9;

    return {
      back: false, occ: pre.occ, gate: gate, acts: acts, whole: whole, encore: !!enc, enc: enc,
      gross: pre.gross, real: real, wage: WAGE * 5, fixed: fixedCost(), openCost: pre.openCost,
      net: net + (bet ? bet.delta : 0), pressed: press.pen, press: press, bet: bet, g3: g3,
      signGain: Math.max(0, signGain + bag.sign), occ_u: pre.u,
      mis: mis, misFee: misFee, misBack: misBack, chased: cs.ok,
      chaseN: Object.keys(cs.risk).length + cs.ok.length,
      events: evs, sideAdj: bag.side, repDelta: bag.rep, evRen: bag.ren, evWhy: bag.renWhy || {},
      stick: (isStick() && !bag.unstick), stickDays: bag.stick || 0, evEmo: bag.emo || {},
      unstick: !!bag.unstick
    };
  }

  /* 一晚过后记一笔：成就读的都是这里，不另算一套。 */
  function noteNight(r) {
    if (r.back) { stat('back'); return; }
    stat('win');
    var net = Math.round(r.net || 0);
    if (net > (S.st.best || 0)) S.st.best = net;
    var occ = Math.round(r.occ || 0);
    if (occ > (S.st.occ || 0)) S.st.occ = occ;
    if (S.seats && occ >= S.seats * 0.95) stat('full');
    if (r.enc) {
      stat('enc');
      if (r.enc.pairs > (S.st.encPairs || 0)) S.st.encPairs = r.enc.pairs;
      stat('encMine', r.enc.mine);
    }
    if (r.g3 >= 1) stat('g3n');
    if (r.g3 >= 2) stat('g3x2');
    if (r.press && r.press.pen > 0) stat('press');
    var yue = 0, ts = [], i;
    for (i = 0; i < 5; i++) {
      if (r.acts[i].dup) yue++;
      ts.push(r.acts[i].t);
    }
    if (yue) { stat('yue'); if (net > 0) stat('yueWin'); }
    if (r.mis && r.mis.length) stat('mis', r.mis.length);
    if (r.chaseN) stat('chase', r.chaseN);
    if (r.events && r.events.length) stat('evt', r.events.length);
    if (Math.min.apply(null, ts) >= 6) stat('allTop');
    if (Math.max.apply(null, ts) <= 2) stat('allBad');
    if (S.lineup[0] && S.lineup[0].b) stat('pairOpen'); else stat('soloOpen');
    if (S.cash > (S.st.cashMax || 0)) S.st.cashMax = Math.round(S.cash);
    if (S.cash < 0) stat('inDebt');
    if (S.streak > (S.st.streakMax || 0)) S.st.streakMax = S.streak;
  }

  function stageWhy(x) {
    if (!x) return '心里不痛快。';
    if (x.t <= 1) return '我那包袱使泥了，' + POSNAME[x.i] + '台下半天没乐——这脸往哪搁？';
    return '活儿温了，' + POSNAME[x.i] + '没使响，白站台上半天，心里堵得慌。';
  }
  function applyResult(r) {
    var wasBroke = !!S.broke;
    S.cash += r.net;
    var onStage = {};
    S.lineup.forEach(function (sl) { if (sl) { onStage[sl.a] = 1; if (sl.b) onStage[sl.b] = 1; if (sl.c) onStage[sl.c] = 1; } });

    if (r.back) {
      S.sign = Math.max(0, S.sign - Math.max(4, S.sign * 0.08));
      S.rep = clamp(repOf() - 1, REP_MIN, REP_MAX);
      Object.keys(onStage).forEach(function (n) { addRen(n, -1, 0, '一夜没开锣，白熬一宿，谁心里能痛快？'); });
    } else {
      S.sign = Math.max(0, S.sign + r.signGain);
      S.rep = clamp(repOf() + (r.repDelta || 0), REP_MIN, REP_MAX);
      if (r.evRen) Object.keys(r.evRen).forEach(function (n) { addRen(n, r.evRen[n], 0, r.evWhy && r.evWhy[n]); });
      if (r.evEmo) Object.keys(r.evEmo).forEach(function (n) {
        if (!S.cast[n]) S.cast[n] = { ren: 0, fa: 0 };
        S.emo[n] = { k: r.evEmo[n], until: absDay() + 2 };
      });
      if (r.unstick) S.stickUntil = 0;
      else if (r.stickDays) S.stickUntil = Math.max(S.stickUntil || 0, absDay() + r.stickDays);
      /* v42：人心按各自那一场算——谁那场使泥谁掉心，谁那场使响了谁长心，不再拿攒底一场连坐全台。
         梯度：泥了/闭住了/很温馨 −1，小呲牙 0，大咔嚓/山崩地 +1，兜四角/挑房盖 +2；
         一个人一夜上几场取平均（单次最多掉一档，addRen 里又兜了一道）。 */
      /* v44：在各自那一场的基础上，再算一笔「调场次」的人心账——
         跟昨儿比：往后挪（开场→腰、腰→攒底……）是升场，心里痛快 +1；
         往前挪（攒底→倒二、头场→开场……）是降场，心里憋屈 −1。
         一夜总变化仍然封顶 −1..+2。 */
      var stageRen = {}, curSlot = {};
      for (var si = 0; si < 5; si++) {
        var sli = S.lineup[si], tai = r.acts[si] ? r.acts[si].t : 3;
        if (!sli) continue;
        var di = tai <= 2 ? -1 : tai === 3 ? 0 : tai <= 5 ? 1 : 2;
        slMembers(sli).forEach(function (n) {
          if (!stageRen[n]) stageRen[n] = [];
          stageRen[n].push({ d: di, t: tai, i: si });
          curSlot[n] = si;
        });
      }
      if (r.acts[4].t >= 6) {
        var s5 = S.lineup[4];
        [s5.a, s5.b].forEach(function (n) {
          if (!n) return;
          if (!stageRen[n]) stageRen[n] = [];
          stageRen[n].push({ d: 1, t: r.acts[4].t, i: 4, bonus: 1 });
        });
      }
      if (!S.slotRec || typeof S.slotRec !== 'object') S.slotRec = {};
      var today = absDay();
      var arrLog = [];
      Object.keys(stageRen).forEach(function (n) {
        var arr = stageRen[n], sum = 0, worst = null;
        arr.forEach(function (x) { sum += x.d; if (x.d < 0 && (!worst || x.d < worst.d || (x.d === worst.d && x.t < worst.t))) worst = x; });
        var dv2 = clamp(Math.round(sum / arr.length), -1, 2);
        var ad = 0, prevI = -1, rec = S.slotRec[n];
        if (rec && rec.d === today - 1 && curSlot[n] !== undefined) {
          prevI = rec.i;
          if (curSlot[n] > rec.i) ad = 1;
          else if (curSlot[n] < rec.i) ad = -1;
        }
        var tot = clamp(dv2 + ad, -1, 2);
        if (ad) arrLog.push({ n: n, from: prevI, to: curSlot[n], d: ad, net: tot });
        if (tot !== 0) {
          var why = '';
          if (tot < 0) {
            var downWhy = ad < 0
              ? ('昨儿还在' + POSNAME[prevI] + '，今儿把我挪到' + POSNAME[curSlot[n]] + '——这不是寒碜人吗？') : '';
            var stWhy = dv2 < 0 ? stageWhy(worst) : '';
            why = (stWhy && downWhy) ? (stWhy + '　再说，' + downWhy) : (downWhy || stWhy || '心里不痛快。');
          }
          addRen(n, tot, 0, why);
        }
      });
      Object.keys(curSlot).forEach(function (n) {
        S.slotRec[n] = { d: today, i: curSlot[n] };
      });
      if (arrLog.length) r.arr = arrLog;
      for (var i = 1; i < 5; i++) {
        var sl = S.lineup[i];
        if (!sl || !sl.b || sl.c) continue;
        S.mo[pairKey(sl.a, sl.b)] = Math.min(12, (S.mo[pairKey(sl.a, sl.b)] || 0) + 1);
      }
      /* v47 对活：这一夜在台上使过的对子，刚对好的热乎劲用掉一层（一夜只算一次）；
         满堂对活也只顶这一场开锣 */
      var usedDq = {}, usedDui = [];
      for (var di2 = 0; di2 < 5; di2++) {
        var sd = S.lineup[di2];
        if (!sd) continue;
        var md = slMembers(sd);
        for (var d1 = 0; d1 < md.length; d1++) {
          for (var d2 = d1 + 1; d2 < md.length; d2++) {
            if (!legal(md[d1], md[d2])) continue;
            var dk = pairKey(md[d1], md[d2]);
            if (!dk || usedDq[dk] || !(S.dui && S.dui[dk] > 0)) continue;
            usedDq[dk] = 1;
            usedDui.push({ a: md[d1], b: md[d2], lv: S.dui[dk] });
            if (S.dui[dk] <= 1) delete S.dui[dk]; else S.dui[dk] -= 1;
          }
        }
      }
      if (usedDui.length) r.dui = usedDui;
      if (mtOn()) { r.mt = 1; S.mt = 0; }
      /* 听腻：今晚上过的 +1（群口 +2，掉得更快）；没上的歇几夜回来 */
      var played = {};
      for (var j = 1; j < 5; j++) {
        var sj = S.lineup[j];
        if (!sj) continue;
        var fk = freshKeyOf(sj);
        if (fk) played[fk] = sj.c ? 2 : 1;
      }
      Object.keys(S.fresh || {}).forEach(function (k) {
        if (played[k]) return;
        var back = k.indexOf('g:') === 0 ? FRESH_G_REST : FRESH_REST;
        S.fresh[k] = Math.max(0, (S.fresh[k] || 0) - back);
        if (!S.fresh[k]) delete S.fresh[k];
      });
      Object.keys(played).forEach(function (k) {
        S.fresh[k] = Math.min(60, (S.fresh[k] || 0) + played[k]);
      });
      /* 同台：一台五场下来，这些人就算"一起站过台"了——不在同一段也算，
         一个台上待过一夜，后台就有话说了。闲话只认这条。 */
      var mem = Object.keys(onStage);
      for (var g1 = 0; g1 < mem.length; g1++) {
        for (var m2 = g1 + 1; m2 < mem.length; m2++) palAdd(mem[g1], mem[m2]);
      }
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
      if (sl.c) stageT[sl.c] = Math.max(stageT[sl.c] === undefined ? -1 : stageT[sl.c], tt);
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
    if (!r.back && r.acts[4].t >= 5) {
      var sq = S.lineup[4];
      [sq.a, sq.b, sq.c].forEach(function (n) {
        if (n && S.cast[n]) S.cast[n].fa = 2;
      });
    }

    /* 科班：每夜发练功券，练谁由你点（不再随机撒点）。
       一夜里几块地各演一场，每场各发一份；翻夜清空，不能囤。 */
    var qk = dayKey();
    if (S.qDay !== qk) { S.qDay = qk; S.quota = 0; }
    S.quota = (S.quota || 0) + (S.up.school || 0);

    /* 押的是攒底那一对，红的是他们、丢人的也是他们——不连坐开场说单口的 */
    if (r.bet) {
      var dv = r.bet.win ? 1 : -1;
      var sb = S.lineup[4];
      if (sb) [sb.a, sb.b, sb.c].forEach(function (n) { if (n) addRen(n, dv, 0, dv < 0 ? '押底押空了，您信不过我，我心里能不凉吗？' : ''); });
      if (!S.bets) S.bets = { n: 0, w: 0, net: 0 };
      S.bets.n++;
      if (r.bet.win) S.bets.w++;
      S.bets.net += Math.round(r.bet.delta);
      if (r.bet.win) {
        stat('betStreak');
        if ((S.st.betStreak || 0) > (S.st.betBest || 0)) S.st.betBest = S.st.betStreak;
      } else {
        S.st.betStreak = 0;
      }
    }

    /* 连演：开门就续上，回场就断。票价按它涨，账房记最长那一串 */
    if (r.back) {
      S.streak = 0;
    } else {
      S.streak = (S.streak || 0) + 1;
      S.bestStreak = Math.max(S.bestStreak || 0, S.streak);
    }

    /* v47：累计净利分档提打赏（10 万内每 1 万、10~30 万每 5 万、30 万以上每 10 万；只提没提过的那一档） */
    var t0 = S.total || 0;
    S.total = t0 + Math.round(r.net);
    var rwDueNow = rwDue(S.total);
    if (rwDueNow > (S.rwSeen || 0)) G.milArm = rwDueNow;
    S.history.unshift({
      d: S.day + (S.season > 1 ? '/' + S.season : ''),
      net: Math.round(r.net), occ: Math.round(r.occ), back: !!r.back,
      t: r.back ? -1 : r.acts[4].t, sk: S.streak || 0
    });
    if (S.history.length > 50) S.history.length = 50;

    /* 日子按"地"走：开了几块地，就得几块都开过锣，才翻到下一夜。
       一块地没开，天不黑——这是开分店的代价。 */
    var dk = dayKey();
    S.nights++;
    if (S.spots && S.spots[S.cur]) S.spots[S.cur].done = dk;
    var allDone = !S.spots || S.spots.every(function (sp) { return sp.done === dk; });
    r.closed = allDone;
    if (allDone) {
      S.day++;
      if (S.day > 30) { S.day = 1; S.season++; }
    }
    /* v44：想走的连着六夜没收心才撂挑子不上台；撂挑子后再三夜不收心才走——只在翻夜之后盘 */
    if (allDone) {
      var newOut = sulkCheck();
      walkCheck(r);
      if (newOut.length) { r.refused = newOut; purgeLineup(); }
    }
    bust();
    recordPx();   /* v38 身价折线：每夜给班子在册的人记一格 */
    /* 欠到这个份上，园子就撑不住了：真结束，不是数字游戏 */
    S.broke = S.cash < BROKE_LINE ? 1 : 0;
    if (!wasBroke && S.broke) stat('broke');
    if (wasBroke && !S.broke && S.cash >= 50000) stat('comeback');
    noteNight(r);
    /* 隐藏成就：这一夜刚触发就报，不等到翻成就页 */
    if (window.__achAuto) { try { window.__achAuto(); } catch (e) { } }
    pushStreet(r);
  }

  /* 把门面上的数字送到街上（招牌、字号、座位、最近一夜），换回这条街的邻居 */
  function pushStreet(r) {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkPut) return;
    var s5 = S.lineup[4];
    var who = s5 ? (s5.c ? s5.a + '·' + (s5.b || '') + '·' + s5.c
      : s5.b ? s5.a + '·' + s5.b : s5.a) : '';
    /* 榜上算你最好的那块地：开了分号，字号取最高的那一处 */
    var tp = topSpot();
    C.parkPut({
      name: S.name,
      sign: Math.round(tp.sign), lv: tp.level, seats: LEVELS[tp.level].seats,
      occ: Math.round((r || (S.history && S.history[0]) || {}).occ || 0),
      net: Math.round((r || (S.history && S.history[0]) || {}).net || 0),
      nights: S.nights, total: S.total || 0, pair: who,
      lands: Math.max(1, (S.spots || []).length)
    }).then(function (d) {
      if (d && d.ok && d.list) {
        setStreet(d.list, tp.level, Math.round(tp.sign), d.n, d.avg);
        if (root) { render(); pullBoard(); }
      }
    });
  }
  function pullBoard() {
    var C = window.DANG_CLOUD;
    if (!C || !C.parkBoard2) return;
    C.parkBoard2('money', 50).then(function (d) {
      if (d && d.ok) {
        BORD = {
          n: Math.max(0, +d.n || 0), list: d.list || [], me: d.me || null,
          at: Date.now(), land: BORD.land
        };
        if (d.me && d.me.rank) {
          if (!S.st.moneyRank || d.me.rank < S.st.moneyRank) S.st.moneyRank = d.me.rank;
        }
        if (root) render();
      }
    });
    C.parkBoard2('land', 50).then(function (d) {
      if (d && d.ok) {
        BORD.land = { n: Math.max(0, +d.n || 0), me: d.me || null, at: Date.now() };
        if (d.me && d.me.rank) {
          if (!S.st.landRank || d.me.rank < S.st.landRank) S.st.landRank = d.me.rank;
        }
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
    if (purgeLineup()) { persist(); }
    root = box;
    root.innerHTML = '<div class="p2">'
      + '<div class="p2-hud" id="p2Hud"></div>'
      + '<div class="p2-nav" id="p2Nav">'
      + '<button data-tab="bill">戏 单</button>'
      + '<button data-tab="troupe">班 子</button>'
      + '<button data-tab="house">园 子</button>'
      + '<button data-tab="land">地 市</button>'
      + '<button data-tab="book">账 房</button>'
      + '<button data-tab="dui">对 活</button>'
      + '</div>'
      + '<div class="p2-body" id="p2Body"></div>'
      + '<div class="p2-foot" id="p2Foot"></div>'
      + '</div>';
    render();
    pullStreet();
    pullBoard();
    pullHolds();
    pullNews();
    pullFavor();
    pullLand();
    pullLetgo();
    /* 班子空着（还没抽到卡）时不压引导：等抽到第一张卡、班子有人了再走一遍 */
    if ((S.guide || 0) < GUIDE.length && roster().length) showGuide();
    /* 上次跨了档却没来得及弹（关页 / 换设备），进园子补一次 */
    else {
      var due = rwDue(S.total || 0);
      if (due > (S.rwSeen || 0)) showMilestone(due);
    }
  }

  function render() {
    if (!root || !el('p2Body')) return;
    /* 后台拉榜/拉街回来会重画整页，正在搜索的那一格不能丢焦点 */
    var act = document.activeElement;
    var keep = (act && act.dataset && act.dataset.sq)
      ? { id: act.id, s: act.selectionStart, e: act.selectionEnd } : null;
    /* v37：新入手的人（人市发卡、开包合璧）一进班子就立档——人心、疲惫、情绪都挂在他名下 */
    roster().forEach(function (n) { if (S.cast && !S.cast[n]) S.cast[n] = { ren: 0, fa: 0 }; });
    paintHud();
    /* 换页回到顶上：不带着上一页的滚动位置，一进来先看见这一页的头 */
    if (G.lastTab !== G.tab) {
      G.lastTab = G.tab;
      var bod = el('p2Body');
      if (bod) bod.scrollTop = 0;
    }
    var nav = el('p2Nav').children;
    for (var i = 0; i < nav.length; i++) {
      nav[i].className = nav[i].dataset.tab === G.tab ? 'on' : '';
    }
    if (G.tab === 'bill') { vBill(); }
    else if (G.tab === 'troupe') { el('p2Body').innerHTML = vTroupe(); el('p2Foot').innerHTML = footTroupe(); }
    else if (G.tab === 'house') { el('p2Body').innerHTML = vHouse(); el('p2Foot').innerHTML = footHouse(); }
    else if (G.tab === 'land') { el('p2Body').innerHTML = vLand(); el('p2Foot').innerHTML = footLand(); }
    else if (G.tab === 'dui') { el('p2Body').innerHTML = vDui(); el('p2Foot').innerHTML = footDui(); }
    else { el('p2Body').innerHTML = vBook(); el('p2Foot').innerHTML = footBook(); }
    if (keep) {
      var kk = el(keep.id);
      if (kk) {
        try { kk.focus({ preventScroll: true }); kk.setSelectionRange(keep.s, keep.e); } catch (e2) { }
      }
    }
  }

  function paintHud() {
    var lv = clamp(S.level | 0, 0, LEVELS.length - 1), cur = LEVELS[lv], nxt = LEVELS[lv + 1];
    var pct = nxt ? clamp((S.sign - cur.sign) / (nxt.sign - cur.sign) * 100, 0, 100) : 100;
    el('p2Hud').innerHTML = ''
      + '<div class="p2-title"><b id="p2Name" title="点一下改园名">' + esc(S.name) + '</b>'
      + ((S.spots || []).length > 1
        ? '<i class="p2-lnm">' + esc(spotName(S.cur)) + '</i>' : '')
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
      + (isStick() ? '<i class="p2-sk p2-stick">酥粘 · 粘子要散 · 余 ' + stickLeft() + ' 夜</i>' : '')
      + '</span>'
      + '  <span>' + (nxt ? '到 ' + nxt.sign + ' 可挂匾「' + nxt.n + '」' : '已是最高字号') + '</span></div>'
      + '  <div class="p2-track"><i style="width:' + pct + '%"></i></div>'
      + ((S.spots || []).length > 1 && landLeft() > 0
        ? '<div class="p2-lwait">今天还有 ' + landLeft() + ' 块地没开锣</div>' : '')
      + '</div>';
  }

  /* ---------- 戏单 ---------- */
  /* 一行「现在该干什么」：每次进来先看见它，不用自己找下一步 */
  function nextTip() {
    var empty = 0;
    S.lineup.forEach(function (sl) { if (!sl || !slCanPlay(sl)) empty++; });
    if (empty) {
      if (!roster().length) return { t: '班子还空着——<b>去「卡包」抽卡</b>，或去<b>「人市」</b>入手一张他的演员卡', a: 'lineup' };
      return { t: '还差 <b>' + empty + ' 场</b>没人上，点空牌位选人', a: 'lineup' };
    }
    var lv = clamp(S.level | 0, 0, LEVELS.length - 1), nxt = LEVELS[lv + 1];
    if (nxt && S.sign >= nxt.sign && S.cash >= nxt.plaque)
      return { t: '招牌够了，<b>可以挂匾「' + nxt.n + '」</b>', a: 'house' };
    if (S.cash < fixedCost() * 2)
      return { t: '账上紧了：<b>先开锣挣钱</b>，别急着扩座', a: 'play' };
    /* 听腻是直接扣钱的，排在连演前头说 */
    var tired = null;
    for (var q = 1; q < 5; q++) {
      var sq = S.lineup[q];
      if (!sq || (!sq.b && !sq.c)) continue;
      var pc = freshPct(sq);
      if (pc > 0 && (!tired || pc > tired.p)) tired = { n: whoSl(sq, true), p: pc };
    }
    if (tired) {
      var on = {};
      S.lineup.forEach(function (s2) { if (s2) { on[s2.a] = 1; if (s2.b) on[s2.b] = 1; } });
      var spare = allPairs().some(function (q2) { return !on[q2[0]] && !on[q2[1]]; });
      return {
        t: '<b>' + esc(tired.n) + '</b> 连着上太久，听腻了 −' + tired.p + '%：'
          + (spare ? '换一对，或点「帮我排」' : '班子里没别人顶上，得去卡包或人市再添人'),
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
  /* 几块地就在上头排一行：一号二号点着走，没开锣的那块要红一下 */
  function landBar() {
    if (!S.spots || S.spots.length < 2) return '';
    var h = '<div class="p2-lands">';
    S.spots.forEach(function (sp, i) {
      h += '<button data-land="' + i + '" class="' + (i === S.cur ? 'on' : '') + '">'
        + '<b>' + esc(spotName(i)) + '</b>'
        + '<i class="' + (spotDone(i) ? '' : 'wait') + '">' + (spotDone(i) ? '已开锣' : '未开锣') + '</i>'
        + '</button>';
    });
    h += '<button class="p2-land-add" data-land="add">+ 地</button>';
    return h + '</div>';
  }

  function vBill() {
    var h = landBar() + rankBar() + todoBar()
      + '<div class="p2-cap"><h4>今 夜 水 牌</h4><span>' + S.seats + ' 座 · 满 '
      + Math.floor(S.seats * 0.15) + ' 位开锣</span></div><div class="p2-plates" id="p2Plates">';

    for (var i = 0; i < 5; i++) {
      var sl = S.lineup[i], inner;
      if (!sl) {
        inner = '<span class="p2-empty-t">' + (i === 0 ? '点这里选一个人（单口 / 快板 / 评书）'
          : i === 4 ? '点这里选一对 · 火 12 以上才压得住' : '点这里选一对') + '</span>';
      } else {
        var d = pairDims(sl), who;
        if (sl.c) {
          var dou3 = sl.dou === 'b' ? sl.b : sl.a;
          var rest3 = [sl.a, sl.b, sl.c].filter(function (x) { return x && x !== dou3; });
          who = '<div class="p2-pn">' + esc(dou3) + '<span class="s">逗</span>'
            + '<span class="s">·</span>' + esc(rest3[0]) + '<span class="s">·</span>' + esc(rest3[1])
            + '<span class="s g3">群口</span></div>';
        } else if (!sl.b) {
          who = '<div class="p2-pn">' + esc(sl.a) + '<span class="s solo">单活</span></div>';
        } else {
          var dou = sl.dou === 'b' ? sl.b : sl.a;
          var peng = sl.dou === 'b' ? sl.a : sl.b;
          who = '<div class="p2-pn">' + esc(dou) + '<span class="s">逗</span>'
            + '<span class="s">·</span>' + esc(peng) + '<span class="s">捧</span></div>';
        }
        var sub = (sl.c ? '三个人　'
            : sl.b ? '默契 ' + moOf(sl.a, sl.b)
              + (sameGuild(sl.a, sl.b) ? '<span class="p2-gm">同门</span>' : '') + '　' : '')
          + '底 ' + d.di + '　火 ' + d.bao;
        var dqv = duiOf(sl);
        if (dqv) sub += '　<span class="p2-dui-t">对活 ×' + dqv + '</span>';
        var fp = freshPct(sl);
        if (fp > 0) sub += '　<span class="warn">听腻了 −' + fp + '%</span>';
        if (i === 4 && d.bao < 12) sub += '　<span class="warn">火不够，压不住</span>';
        if (!slCanPlay(sl)) {
          var sad = slMembers(sl).filter(function (n) { return isRefuse(n); });
          sub += '　<span class="warn">' + (sad.length ? '撂挑子，不上台' : '上不了台') + '</span>';
        } else if (chaseOn(sl, i)) {
          sub += '　<span class="warn">赶场</span>';
        }
        inner = who + '<div class="p2-psub">' + sub + '</div>';
      }
      h += '<div class="p2-plate' + (sl ? '' : ' empty') + (i === 4 ? ' key' : '') + '" data-slot="' + i + '">'
        + '<span class="p2-pno">' + (i + 1) + '</span>'
        + '<span class="p2-ppos">' + POSNAME[i] + '<i>·</i>' + POSSUB[i]
        + (sl ? ' <button class="p2-emo sm" data-emo="' + esc(sl.a) + '">' + moodEmoji(sl.a) + '</button>' : '') + '</span>'
        + '<div class="p2-pwho">' + inner + '</div>'
        + (sl ? dvBars(sl) + '<span class="p2-px" data-clear="' + i + '">×</span>'
          + '<span class="p2-pgrip" data-grip="1" aria-label="拖动调换顺序" title="拖动调换顺序">'
          + '<i></i><i></i><i></i><i></i><i></i><i></i></span>' : '')
        + '</div>';
    }
    h += '</div>';

    var refN = roster().filter(function (n) { return isRefuse(n); }).length;
    var sulkN = roster().filter(function (n) { return renOf(n) <= -2 && !isRefuse(n); }).length;
    if (sulkN) {
      h += '<div class="p2-notice">班子里有 <b>' + sulkN + '</b> 个人<b>心里想走</b>，可还肯上台——连着六夜同一口气没收心，才撂挑子不上台。'
        + '点开他<b>添份子</b>、把场次往后挪（升场）、台上使响了，或在「对活」里把这一对连上，都能把人哄回来。</div>';
    }
    if (refN) {
      h += '<div class="p2-notice">班子里有 <b>' + refN + '</b> 个人<b>已经撂挑子不上台</b>了——'
        + '点开他掏钱<b>添份子</b>还能请回来，去「对活」把跟他的那一对连上也能把这口气对开；再连着三夜没收心，人就走了。</div>';
    }
    if (!S.lineup.every(function (x) { return x; })) {
      var np = allPairs().length, ns = roster().filter(function (n) { return D[n].s && !isRefuse(n); }).length;
      if (!roster().length) {
        h += '<div class="p2-notice">班子里还没人——<b>去「卡包」抽卡</b>，或去<b>「人市」入手一张他的演员卡</b>。'
          + '演员卡会自己进班子；凑成对，还得是真搭过的两个人。'
          + '<button class="p2-buy" id="p2Market" style="margin-left:8px">逛 人 市</button></div>';
      } else {
        h += '<div class="p2-notice">班子能排 <b>' + np + '</b> 对 · 单活 <b>' + ns + '</b> 个'
          + (np + ns < 5 ? '——<b>不够排，去卡包或人市再添人</b>' : '')
          + '<button class="p2-buy" id="p2Auto" style="margin-left:8px">帮我排</button></div>';
      }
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
      + '　单间开启 <b>' + openStart() + '</b> 洋/间　名声 <b>' + Math.round(repOf()) + '</b>/100·' + repTitle(repOf())
      + (isStick() ? '　<b>酥粘</b>（粘子要散）余 ' + stickLeft() + ' 夜' : '') + '</div>'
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
    var full = S.lineup.every(function (x) { return x && slCanPlay(x); });
    var line = '';
    if (full) {
      var pre = seatCalc(crowd().got, S.mix);
      var est = pre.gross * 0.95 - WAGE * 5 - fixedCost() - pre.openCost;
      line = '<span>今夜约来 <b>' + Math.round(pre.occ) + '</b> 位</span>'
        + '<span>预估 <b class="' + (est >= 0 ? 'good' : 'bad') + '">' + sgn(est) + ' 洋</b></span>';
    } else {
      var n = S.lineup.filter(function (x) { return !x || !slCanPlay(x); }).length;
      line = '<span>还差 <b>' + n + '</b> 场</span><span>' + LEVELS[S.level].n + ' · ' + S.seats + ' 座</span>';
    }
    return '<div class="p2-forecast">' + line + '</div>'
      + '<button class="p2-go" id="p2Play"' + (full ? '' : ' disabled') + '>'
      + (full ? '开 锣' : '水牌没排满') + '</button>';
  }

  /* ---------- 水牌拖动换序 ---------- */
  /* 把第 from 场的整对/群口挪到 to 位，中间各场顺移；单活只能开场、群口排在二场以后 */
  function moveSlot(from, to) {
    if (!S || from === to) return 'same';
    var arr = S.lineup.slice();
    if (!arr[from]) return 'empty';
    var item = arr.splice(from, 1)[0];
    arr.splice(to, 0, item);
    for (var i = 0; i < 5; i++) {
      var sl = arr[i]; if (!sl) continue;
      if (i === 0 && sl.c) return 'g3';
      if (i > 0 && !sl.b) return 'solo';
    }
    S.lineup = arr;
    G.bet = null;
    persist(); render();
    return 'ok';
  }
  function cancelPress() {
    if (G.press) { clearTimeout(G.press.t); G.press = null; }
  }
  function startDrag(i, e, plate) {
    if (!S || !plate || G.drag) return;
    var box = el('p2Plates');
    if (!box) return;
    var ps = [].slice.call(box.querySelectorAll('.p2-plate'));
    if (ps.length !== 5) return;
    cancelPress();
    var rects = ps.map(function (p) {
      var r = p.getBoundingClientRect();
      return { cy: r.top + r.height / 2, h: r.height };
    });
    G.drag = {
      from: i, t: i, x0: e.clientX, y0: e.clientY, moved: false, id: e.pointerId,
      plate: plate, ps: ps, rects: rects, hD: rects[i].h + DRAG_GAP
    };
    box.classList.add('p2-dragging');
    plate.classList.add('p2-dragging');
    ps.forEach(function (p) { if (p !== plate) p.classList.add('p2-dsh'); });
    try { plate.setPointerCapture(e.pointerId); } catch (er) { }
  }
  function dragMove(e) {
    var d = G.drag; if (!d) return;
    var dy = e.clientY - d.y0;
    if (!d.moved) {
      if (Math.abs(dy) < 4 && Math.abs(e.clientX - d.x0) < 4) return;
      d.moved = true;
    }
    d.plate.style.transform = 'translateY(' + dy + 'px)';
    var cen = d.rects[d.from].cy + dy, t = 0, best = 1e9;
    for (var i = 0; i < 5; i++) {
      var dd = Math.abs(d.rects[i].cy - cen);
      if (dd < best) { best = dd; t = i; }
    }
    if (t === d.t) return;
    d.t = t;
    for (var j = 0; j < 5; j++) {
      if (j === d.from) continue;
      var off = 0;
      if (d.from < d.t && j > d.from && j <= d.t) off = -d.hD;
      else if (d.from > d.t && j >= d.t && j < d.from) off = d.hD;
      d.ps[j].style.transform = off ? 'translateY(' + off + 'px)' : '';
    }
  }
  function endDrag(cancel) {
    var d = G.drag; if (!d) return;
    G.drag = null;
    try { d.plate.releasePointerCapture(d.id); } catch (er) { }
    var box = el('p2Plates');
    if (box) box.classList.remove('p2-dragging');
    d.plate.classList.remove('p2-dragging');
    d.ps.forEach(function (p) {
      p.classList.remove('p2-dsh');
      p.style.transform = '';
    });
    G.suppressClick = Date.now() + 450;
    if (cancel || !d.moved || d.t === d.from) return;
    var res = moveSlot(d.from, d.t);
    if (res === 'solo') toast('单活只能排在开场');
    else if (res === 'g3') toast('群口排在二场以后');
  }

  /* ---------- 班子 ---------- */
  function vTroupe() {
    var list = roster();
    var lackAll = list.filter(function (n) { return !D[n].s && !partnersInHand(n).length; });
    var h = '<div class="p2-cap"><h4>我 的 班 子</h4><span>上过 ' + (S.nights || 0) + ' 夜</span></div>'
      + '<div class="p2-notice">台上的一对，只能是<b>真搭过的一对</b>；谁上得了台，只看<b>你的卡</b>——'
      + '抽到的卡，加上人市入手发的演员卡。'
      + (lackAll.length ? '下面 <b>' + lackAll.length + '</b> 个人缺搭档——去卡包抽他的搭档，或去人市入手他的搭档。' : '') + '</div>';
    var lieNow = activeLiePairs();
    if (lieNow.length) {
      h += '<div class="p2-notice p2-lie-note"><b>闹裂穴的</b>：' + lieNow.map(function (x) {
        return esc(x.a) + '·' + esc(x.b) + '（还 ' + x.left + ' 夜）';
      }).join('、') + '——这 ' + LIE_N + ' 夜不能同上台（已自动避排）；去<b>后台对活清盘一桌</b>全部说和，'
        + '或点开任一方<b>添份子</b>说和；熬过这几夜也自己消气。</div>';
    }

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

    h += '<div class="p2-market-cta">'
      + '<div class="p2-notice" style="margin:0"><b>人市开着，人市也出卡。</b>班子只认卡：抽到的卡，'
      + '加上人市入手时发的演员卡。买断、撬人、请回来、收下别家放出的——'
      + '入手就发一张<b>他的演员卡</b>，进图鉴，也进班子。</div>'
      + '<button class="p2-buy" id="p2Market" style="width:100%;padding:11px;margin-top:8px">逛 人 市 · 入 手 发 卡</button>'
      + '</div>';
    return h;
  }

  /* 名单那几段单独出，搜索时只重画这一段，不动输入框 */
  function troupeLists() {
    var list = roster(), have = ownedSet(), q = SX.troupe;
    var can = [], lack = [], solo = [], quit = [], hit = 0;
    list.forEach(function (n) {
      if (!hitQ(q, n)) return;
      hit++;
      if (isRefuse(n)) { quit.push(n); return; }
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
        var miss = D[n].p.filter(function (p) { return !have[p]; });
        var liedP = D[n].p.filter(function (p) { return have[p] && lieOn(n, p); });
        h += manRow(n, (miss.length ? '缺 ' + miss.join(' / ') : '')
          + (liedP.length ? (miss.length ? ' · ' : '') + '裂穴 ' + liedP.join(' / ') : ''));
      });
      h += '</div>';
    }
    if (quit.length) {
      h += '<div class="p2-cap" style="margin-top:16px"><h4>撂 挑 子 了</h4>'
        + '<span>已经不上台 · 点开添份子请回来，三夜不收心就走</span></div>';
      h += '<div class="p2-roster">';
      quit.forEach(function (n) { h += manRow(n, '点开他：添份子请回来，三夜不收心就走'); });
      h += '</div>';
    }
    /* 走了的、淤了的：人已经不在册上了，单列出来 */
    var goneL = [], firedL = [];
    Object.keys(S.gone || {}).forEach(function (n) {
      if (D[n] && have[n] && !isFired(n) && hitQ(q, n)) goneL.push(n);
    });
    Object.keys(S.fired || {}).forEach(function (n) {
      if (D[n] && have[n] && hitQ(q, n)) firedL.push(n);
    });
    if (goneL.length) {
      h += '<div class="p2-cap" style="margin-top:16px"><h4>走 了 的</h4>'
        + '<span>请回来得掏两成身价</span></div>';
      h += '<div class="p2-roster">';
      goneL.forEach(function (n) { h += manRow(n, '他走了 · 点开请回来'); });
      h += '</div>';
    }
    if (firedL.length) {
      h += '<div class="p2-cap" style="margin-top:16px"><h4>淤 了 的</h4>'
        + '<span>踢出去了，永不再用</span></div>';
      h += '<div class="p2-roster">';
      firedL.forEach(function (n) { h += manRow(n, '已经淤了，不再用了'); });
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
    var fm = fameOf(n);
    if (fm > 0) tags += '<span class="tag g">名气 ' + fm + '</span>';
    if (isOut(n)) tags += '<span class="tag">今夜在外</span>';
    else if ((S.sus && S.sus[n]) > 0) tags += '<span class="tag">记着一笔</span>';
    if (isGone(n)) tags += '<span class="tag">走 了</span>';
    if (isFired(n)) tags += '<span class="tag">淤 了</span>';
    if (!isGone(n) && !isFired(n) && liePartners(n).length) tags += '<span class="tag tag-lie">裂穴中</span>';
    if (renOf(n) <= -2 && !isGone(n) && !isFired(n)) {
      tags += isRefuse(n)
        ? '<span class="tag">撂挑子不上台</span>'
        : '<span class="tag">想走 · 还忍 ' + Math.max(0, SULK_LIMIT - sulkOf(n)) + ' 夜</span>';
    }
    var off = !D[n].s && !partnersInHand(n).length;
    var md0 = MDEF(moodOf(n));
    return '<div class="p2-man' + (off ? ' off' : '') + '" data-man="' + esc(n) + '">'
      + '<div class="p2-ava">' + esc(n.charAt(0)) + '</div>'
      + '<div><div class="p2-mn">' + esc(n) + tags + '</div>'
      + '<div class="p2-msub"><button class="p2-emo" data-emo="' + esc(n) + '" title="点一下听他说句心里话">'
      + moodEmoji(n) + '</button><b class="p2-mood-t">' + md0.name + '</b>　' + esc(sub) + '</div></div>'
      + dvBars({ a: n, b: null })
      + '</div>';
  }

  function footTroupe() {
    var np = allPairs().length, q = S.quota || 0;
    return '<div class="p2-forecast" style="margin:0"><span>班子 <b>' + roster().length + '</b> 人</span>'
      + '<span>凑得出 <b>' + np + '</b> 对真搭档</span>'
      + (q ? '<span>练功券 <b>' + q + '</b></span>' : '') + '</div>';
  }

  /* ---------- 榜：只在「榜单」页看（搭档 / 赚洋 / 分店） ---------- */
  /* 园子里只留一行"你第几"，点一下跳过去 */
  function rankBar() {
    var me = BORD.me, rk = me && me.rank ? me.rank : 0, n = BORD.n || 0;
    var lm = BORD.land && BORD.land.me, lrk = lm && lm.rank ? lm.rank : 0;
    /* 没连上就别占一条：这一条本来就只是「我第几」 */
    if (!n && !rk) return '';
    return '<button class="p2-rank" id="p2Rank">'
      + '<span>江 湖 榜</span>'
      + '<b>' + (rk ? '赚洋 第 ' + rk : '还没上') + (lrk ? ' · 分店 第 ' + lrk : '') + '</b>'
      + '<i>全服 ' + n + ' 家 · 去榜单看</i>'
      + '</button>';
  }
  /* 榜在「榜单」页：园子里只给一条跳过去的路，不再另开一份名单 */
  function goBoard(kind) {
    if (window.__goRank) { window.__goRank(kind || 'money'); return; }
    toast('榜单页没打开，退出去再进一次');
  }

  /* ---------- 改名 ---------- */
  function showRename() {
    var h = '<div class="p2-sh-hd"><b>给 园 子 起 个 名</b><button class="p2-sh-x" data-pclose="1">撤</button></div>'
      + '<div class="p2-sh-bd">'
      + '<div class="p2-notice">这名字挂在榜单上，全服都看得见。最多 ' + NAME_MAX + ' 个字。</div>'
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

  /* 园子页底部：你两本账的名次 + 去榜单的路 */
  function vStreet() {
    var sp = streetPot(), mine = crowd();
    var me = BORD.me, rk = me && me.rank ? me.rank : 0;
    var lm = BORD.land && BORD.land.me, lrk = lm && lm.rank ? lm.rank : 0;

    var h = '<div class="p2-cap" style="margin-top:16px"><h4>江 湖 榜</h4>'
      + '<span>' + (BORD.n ? '全服 ' + BORD.n + ' 家' : '未连上') + '</span></div>';

    if (!BORD.n) {
      h += '<div class="p2-notice">榜要联网才看得到。你今夜这条街约来 <b>' + Math.round(sp.pot)
        + '</b> 位，分到 <b>' + Math.round(mine.got) + '</b> 位。</div>';
      return h + streetBlock();
    }

    /* 榜都搬到「榜单」页了：赚洋、分店、搭档三本账在那一边，这里只报你的名次 */
    h += '<div class="p2-bk" style="margin-top:2px">'
      + '<div class="p2-row"><span class="d">赚 洋</span><span class="v">'
      + (rk ? '第 <b>' + rk + '</b> 名' : '还没上') + '</span></div>'
      + '<div class="p2-row"><span class="d">分 店</span><span class="v">'
      + (lrk ? '第 <b>' + lrk + '</b> 名 · ' + ((lm.lands | 0) || 1) + ' 块地' : '还没上') + '</span></div>'
      + '</div>';
    h += '<button class="p2-rank wide" id="p2Rank2" data-goboard="money"><span>榜 单</span>'
      + '<b>赚 洋 · 分 店 · 搭 档</b><i>点一下看全服</i></button>';
    h += '<div class="p2-notice">今夜这条街约来 <b>' + Math.round(sp.pot) + '</b> 位，你分到 <b>'
      + Math.round(mine.got) + '</b> 位。全服同字号 <b>' + (sp.n || 1) + '</b> 家，'
      + '真正跟你抢客的是招牌最接近的十来家——榜是全服的，客是分街的。</div>';
    return h + streetBlock();
  }

  /* ---------- 人市：花洋买断一个人，进班子但不占收藏 ---------- */
  function priceOf(n) {
    var s = sum((D[n] && D[n].v) || [10, 10, 10, 10, 10]);
    var p = Math.round(Math.pow(s, 1.6) * 3 * fameMul(n) / 100) * 100;
    /* v39 限量传奇：身价是常人的两百倍，六十万保底——想撬走更得掏天价 */
    if (isLegendMan(n)) p = Math.max(LEGEND_FLOOR, Math.round(p * LEGEND_MUL / 1000) * 1000);
    return p;
  }
  /* ---------- v38 身价折线：班子在册的人，近 14 夜每夜记一格（只存数字，省云存档） ---------- */
  var PX_MAX = 14;
  function pxOf(n) {
    var a = (S.px && S.px[n]) || [];
    if (!a.length) {
      if (!D[n]) return [];
      a = [priceOf(n)];
    }
    return a.slice(-PX_MAX);
  }
  function recordPx() {
    if (!S.px || typeof S.px !== 'object') S.px = {};
    var keep = {};
    roster().forEach(function (n) {
      keep[n] = 1;
      var a = (S.px[n] || []).slice(-PX_MAX);
      a.push(priceOf(n));
      if (a.length > PX_MAX) a = a.slice(a.length - PX_MAX);
      S.px[n] = a;
    });
    Object.keys(S.px).forEach(function (k) { if (!keep[k]) delete S.px[k]; });
  }
  function pxChart(n) {
    var a = pxOf(n);
    if (!a.length) return '';
    var cur = priceOf(n);
    var w = 300, h = 64, pad = 7;
    var mn = Math.min.apply(null, a), mx = Math.max.apply(null, a);
    if (mn === mx) { mx = mx * 1.08 + 1; mn = mn * 0.92; }
    var X = function (i) { return a.length > 1 ? pad + i * (w - pad * 2) / (a.length - 1) : w / 2; };
    var Y = function (v) { return h - pad - (v - mn) / (mx - mn) * (h - pad * 2); };
    var pts = a.map(function (v, i) { return X(i).toFixed(1) + ',' + Y(v).toFixed(1); });
    var diff = a.length > 1 ? a[a.length - 1] - a[0] : 0;
    var pct = a.length > 1 && a[0] ? Math.round(diff / a[0] * 100) : 0;
    var up = diff >= 0;
    var line = pts.length > 1 ? '<polyline class="ln" points="' + pts.join(' ') + '"/>' : '';
    var area = pts.length > 1 ? '<polygon class="ar" points="' + pad + ',' + (h - pad) + ' ' + pts.join(' ')
      + ' ' + (w - pad) + ',' + (h - pad) + '"/>' : '';
    return '<div class="p2-pxv ' + (up ? 'up' : 'dn') + '">'
      + '<div class="p2-pxv-t"><b>身 价</b><span>' + num(cur) + ' 洋'
      + (a.length > 1
        ? ' · 近 ' + a.length + ' 夜 <em class="' + (up ? 'up' : 'dn') + '">'
          + (diff >= 0 ? '+' : '−') + Math.abs(pct) + '%</em>'
        : ' · 还没走完一夜')
      + '</span></div>'
      + '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">'
      + '<line class="bs" x1="' + pad + '" y1="' + (h - pad) + '" x2="' + (w - pad) + '" y2="' + (h - pad) + '"/>'
      + area + line
      + '<circle class="dt" cx="' + X(a.length - 1).toFixed(1) + '" cy="' + Y(a[a.length - 1]).toFixed(1) + '" r="3"/>'
      + '</svg></div>';
  }
  function pxSpark(n) {
    var a = (S.px && S.px[n]) || [];
    if (a.length < 2) return '';
    var w = 48, h = 16, pad = 2;
    var mn = Math.min.apply(null, a), mx = Math.max.apply(null, a);
    if (mn === mx) { mx = mn + 1; mn = mn - 1; }
    var pts = a.map(function (v, i) {
      var x = pad + i * (w - pad * 2) / (a.length - 1);
      var y = h - pad - (v - mn) / (mx - mn) * (h - pad * 2);
      return x.toFixed(1) + ',' + y.toFixed(1);
    }).join(' ');
    var up = a[a.length - 1] >= a[0];
    return '<svg class="p2-spark ' + (up ? 'up' : 'dn') + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">'
      + '<polyline points="' + pts + '"/></svg>';
  }
  /* 上节目：电台、电视台、短视频。一级一级捧，捧到第六级就是"角儿"了。
     名气两处见：台上更吃得开，身价更贵——别人要撬，得出更多。 */
  var MEDIA = [
    { k: 'radio', n: '电 台', sub: '深夜档', base: 900 },
    { k: 'video', n: '短 视 频', sub: '剪一段活', base: 600 },
    { k: 'tv', n: '电 视 台', sub: '综艺露脸', base: 3500 }
  ];
  function medCost(base, fm) { return Math.round(base * (1 + fm * 0.8) / 10) * 10; }
  function promote(n, k) {
    var fm = fameOf(n);
    if (fm >= FAME_CAP) { toast('名气到顶了，再捧就虚了'); return; }
    var m = null;
    MEDIA.forEach(function (x) { if (x.k === k) m = x; });
    if (!m) return;
    var c = medCost(m.base, fm);
    if (S.cash < c) { toast('洋不够，先开几夜锣'); return; }
    S.cash -= c;
    if (!S.fame) S.fame = {};
    S.fame[n] = fm + 1;
    stat('med');
    bust(); persist();
    /* 在册的角儿，身价跟着涨：别家要撬，得按新价出 */
    var C = window.DANG_CLOUD, H = holdOf(n);
    if (C && C.parkHire && H && H.uid === meUid()) {
      C.parkHire(n, priceOf(n)).then(function () { pullHolds(); });
    }
    if (G.tab === 'troupe') render();
    showMan(n);
    toast(n + ' 的名气 +1');
  }
  function rollMarket(force) {
    if (!force && S.market && S.market.length === 6) return S.market;
    var have = ownedSet(), ready = [], solo = [], odd = [], out = [], i;
    Object.keys(D).forEach(function (n) {
      if (have[n]) return;
      if (isLegendMan(n) && !legendDrawn()) return;   /* v39：没人抽到整卡，传奇不上人市 */
      if (isGone(n) || isFired(n)) return;   /* 走了的、淤了的单列，不混在普通池里 */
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
      if (isLegendMan(n) && !legendDrawn()) return;   /* v39：没人抽到整卡，传奇搜不到 */
      if (isGone(n) || isFired(n)) return;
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
    if (!legendDrawn()) all = all.filter(function (x) { return !isLegendMan(x); });
    var list = all.slice(0, 40);
    var h = '';
    if (q) {
      h += '<div class="p2-sqh">搜「<b>' + esc(q) + '</b>」：整条街有 <b>' + all.length + '</b> 个'
        + (all.length > list.length ? '，先摆前 ' + list.length + ' 个' : '') + '</div>';
    }
    if (!list.length) {
      h += '<div class="p2-notice">' + (q ? '没这号人——要么已经在班子里，要么他没搭过任何人。'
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
        + '<div><div class="p2-mn">' + esc(n) + holdTag(H, mine)
        + (isLegendMan(n) ? '<span class="p2-lg-tag">传奇 · 限量 20</span>' : '') + pxSpark(n) + '</div>'
        + '<div class="p2-msub">' + (H && !mine ? '撬价 ' : '买断 ')
        + '<b>' + num(cost) + '</b> 洋 · ' + line2 + '</div></div>'
        + (mine ? '<span class="st dim">在 班</span>'
          : H ? '<span class="st poach">撬 ' + num(cost) + '</span>'
            : '<span class="st dim">' + mk + ' ' + mv + '</span>')
        + '</div>';
    });
    h += '</div>';

    /* 走了的人：请回来掏两成身价 */
    if (!q) {
      var gl = Object.keys(S.gone || {}).filter(function (n) { return D[n] && !isFired(n); });
      if (gl.length) {
        h += '<div class="p2-cap" style="margin-top:14px"><h4>走 了 的</h4>'
          + '<span>请回来得掏两成身价</span></div><div class="p2-pick">';
        gl.forEach(function (n) {
          var cost = rehireCost(n);
          h += '<div class="p2-pi' + (S.cash >= cost ? ' hot' : ' poor') + '" data-rehire="' + esc(n) + '">'
            + '<div class="p2-ava">' + esc(n.charAt(0)) + '</div>'
            + '<div><div class="p2-mn">' + esc(n) + '</div>'
            + '<div class="p2-msub">' + moodEmoji(n) + ' 一走了之 · 请回 <b>' + num(cost) + '</b> 洋</div></div>'
            + '<span class="st dim">请 回 来</span></div>';
        });
        h += '</div>';
      }
      /* 别家淤了、放到街上的人：便宜，收下他就进班子（自己淤过的人永不再用，不列） */
      var have2 = ownedSet(), lgo = (LGO.list || []).filter(function (x) {
        return x && D[x.actor] && !have2[x.actor] && !isGone(x.actor) && !isFired(x.actor);
      });
      if (lgo.length) {
        h += '<div class="p2-cap" style="margin-top:14px"><h4>别 家 放 出 的</h4>'
          + '<span>被淤了的，价便宜</span></div><div class="p2-pick">';
        lgo.forEach(function (x) {
          var cost = Math.max(100, +x.price || 0);
          h += '<div class="p2-pi' + (S.cash >= cost ? ' hot' : ' poor') + '" data-letgo="' + esc(x.actor) + '">'
            + '<div class="p2-ava">' + esc(x.actor.charAt(0)) + '</div>'
            + '<div><div class="p2-mn">' + esc(x.actor)
            + '<span class="p2-po">' + esc(String(x.nick || '同行').slice(0, 6)) + ' 放的</span></div>'
            + '<div class="p2-msub">收下 <b>' + num(cost) + '</b> 洋 · 从别家淤出来的</div></div>'
            + '<span class="st poach">收 下</span></div>';
        });
        h += '</div>';
      }
    }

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
      + '<div class="p2-notice"><b>人市也出卡。</b>买断、撬来、请回、收下别家放出的人，'
      + '入手就发一张<b>他的演员卡</b>——进图鉴，也进班子。角儿全服只有一份——被别家记住的，'
      + '只能按 <b>1.5 倍</b>撬，撬价三成记到原主账上。'
      + '<b>行尾写着「撬」的，点开是撬价</b>；没人记着的，点了就是买断。'
      + '走了的人要请回来，得掏<b>两成身价</b>；别家园子淤出来的人，价便宜。'
      + '<b>马三立·张庆森</b>是限量传奇：全服 20 张、身价是常人的<b>两百倍</b>、撬价更贵；'
      + '得等有人抽到整卡之后，这二位才会在人市里露面。</div>'
      + sBox('p2Q_market', SX.market, '搜人名 / 团体 / 搭过的人')
      + '<div id="p2MarketList">' + marketListHTML() + '</div>'
      + '</div>';
    sheet(h);
  }

  function doHire(n, p) {
    S.cash -= p;
    S.bought[n] = 1;
    grantActorCard(n);            /* 人市入手 = 发他的演员卡：进图鉴，也进班子 */
    S.market = null;
    bust(); persist(); render();
    pullHolds(function () { showMarket(); });
    toast('买断了 ' + n + ' · 得他的演员卡');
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
      grantActorCard(n);
      S.market = null;
      S.poach = (S.poach || 0) + 1;
      stat('poach');
      if (fameOf(n) >= 3) stat('poachFame');
      bust(); persist(); render();
      pullHolds();
      sheet('<div class="p2-sh-hd"><b>撬 来 了</b>'
        + '<button class="p2-sh-x" data-pclose="1">收好</button></div>'
        + '<div class="p2-sh-bd">'
        + '<div class="p2-notice">' + esc(n) + ' 现在在你这儿</div>'
        + '<div class="p2-line"><span>发了他一张演员卡</span><b class="good">进图鉴 · 进班子</b></div>'
        + '<div class="p2-line"><span>出手</span><b class="bad">−' + num(cost) + '</b></div>'
        + '<div class="p2-line"><span>原主拿到让台费</span><b>' + num(r.comp || 0) + '</b></div>'
        + '<p class="p2-tip">下次别人想撬他，得先出 <b>' + num(r.price || 0) + ' 洋</b>。</p>'
        + '</div>');
    });
  }

  /* ---------- 添份子 / 淤了 / 请回来 / 收下别家放出的人 ---------- */
  /* 添份子：掏钱把人心抬一档。想走那一步最贵；平时留着是条捷径，哄人的路不止这一条。 */
  function giftMan(n) {
    if (!D[n]) return;
    if (isGone(n)) { toast('他已经走了'); return; }
    if (isFired(n)) { toast('他已经被淤了'); return; }
    var lied = liePartners(n);
    if (renOf(n) >= 2 && !lied.length) { toast('人心到顶了'); return; }
    var cost = giftCost(n);
    if (S.cash < cost) { toast('添份子要 ' + num(cost) + ' 洋，账上不够'); return; }
    S.cash -= cost;
    var up = renOf(n) < 2;
    if (up) addRen(n, 1, 1);
    /* v48：添份子顺带把这人身上的裂穴说和了（人心到顶时也能单为说和掏钱） */
    var healed = healLieWith(n);
    stat('gift');
    bust(); persist(); render();
    showMan(n);
    toast('添了份子 · ' + n + (up ? ' 人心 +1' : '')
      + (healed.length ? '；跟 ' + healed.join('、') + ' 的裂穴说和了' : ''));
  }
  /* 淤了：踢出园子，永不再用；人被放到街上，别家收他便宜些 */
  function fireMan(n, go) {
    if (!D[n]) return;
    if (isFired(n)) { toast('已经淤了'); return; }
    var lp = letgoPrice(n);
    if (!go) {
      askYes('把「' + esc(n) + '」淤了：踢出园子，往后永远不能再选他上台。<br><br>'
        + '淤了的人会被放到街上，别家园子收他大概 ' + num(lp) + ' 洋；可你自己永远不能再选他。', '淤 了', function () { fireMan(n, 1); });
      return;
    }
    if (!S.fired) S.fired = {};
    S.fired[n] = 1;
    if (S.gone) delete S.gone[n];
    if (S.leave) delete S.leave[n];
    if (S.sulk) delete S.sulk[n];
    if (S.slotRec) delete S.slotRec[n];
    S.market = null;
    stat('fire');
    benchActor(n);
    bust(); persist();
    closeSheet();
    render();
    toast(n + ' 淤了');
    var C = window.DANG_CLOUD;
    if (C && C.parkLetgo) {
      C.parkLetgo(n, lp).then(function (d) {
        if (d && d.ok) pullLetgo();
      });
    }
  }
  /* 请回来：走了的人，两成身价；回来时人心「有怨气」 */
  function rehireGone(n, go) {
    if (!D[n] || !isGone(n)) return;
    var cost = rehireCost(n);
    if (S.cash < cost) { toast('请回来要 ' + num(cost) + ' 洋，账上不够'); return; }
    if (!go) {
      askYes('请「' + esc(n) + '」回来：花 ' + num(cost) + ' 洋（两成身价）。<br><br>'
        + '他回来了，人心是「有怨气」——还得慢慢拢。', '请 回 来', function () { rehireGone(n, 1); });
      return;
    }
    S.cash -= cost;
    delete S.gone[n];
    S.bought[n] = 1;
    grantActorCard(n);
    if (!S.cast[n]) S.cast[n] = { ren: 0, fa: 0 };
    S.cast[n].ren = -1;
    if (S.leave) delete S.leave[n];
    if (S.sulk) delete S.sulk[n];
    if (S.why) delete S.why[n];
    S.market = null;
    stat('rehire');
    bust(); persist(); render();
    toast('把 ' + n + ' 请回来了');
    if (el('p2MarketList')) showMarket(); else showMan(n);
  }
  /* 收下别家园子淤出来的人：价便宜，收下就进班子 */
  function takeLetgo(n) {
    var row = null;
    (LGO.list || []).forEach(function (x) { if (x && x.actor === n) row = x; });
    if (!row) { toast('这个人已经被别人收走了'); pullLetgo(); return; }
    if (!D[n]) return;
    if (isFired(n)) { toast('你淤过的人，永远不能再选'); return; }
    var C = window.DANG_CLOUD;
    if (!C || !C.parkLetgoTake) { toast('云端没连上，收不了'); return; }
    var cost = Math.max(100, +row.price || 0);
    if (S.cash < cost) { toast('收下要 ' + num(cost) + ' 洋，账上不够'); return; }
    C.parkLetgoTake(n).then(function (r) {
      if (!r || !r.ok) {
        toast(r && r.code === 'gone' ? '刚被别人收走了' : '没收成');
        pullLetgo();
        return;
      }
      var pay = +r.price || cost;
      S.cash -= pay;
      S.bought[n] = 1;
      grantActorCard(n);
      if (!S.cast[n]) S.cast[n] = { ren: 0, fa: 0 };
      S.market = null;
      bust(); persist(); render();
      toast('收下了 ' + n + ' · ' + num(pay) + ' 洋');
      pullLetgo(function () { if (el('p2MarketList')) showMarket(); });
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
        + '得先去卡包抽一个人，或去人市入手一张演员卡。</div>';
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
    /* 他今夜不在园子：占着的场次先撤下来（赶场可能占着不止一场）。撤了排不满就不让派 */
    var vacs = [];
    S.lineup.forEach(function (sl, i) { if (sl && slMembers(sl).indexOf(n) >= 0) vacs.push(i); });
    if (vacs.length && !rideRoom(n)) {
      toast('他这一走，水牌就排不满了——先添一个人');
      return;
    }
    S.out[n] = dayKey();
    vacs.forEach(function (i) { S.lineup[i] = null; });
    if (vacs.indexOf(4) >= 0) G.bet = null;
    var vac = vacs.length ? vacs[0] : -1;

    var p = rideRisk(n, tier);
    var caught = keep > 0 && Math.random() < p;
    var got = caught ? 0 : keep;
    S.cash += got;
    S.total = (S.total || 0) + got;
    S.ride = (S.ride || 0) + 1;
    S.kept = (S.kept || 0) + got;
    stat('ride');
    if (caught) stat('caught'); else stat('rideClean');
    var renUp = null;
    if (caught) {
      S.sus[n] = (S.sus[n] || 0) + 1;
      addRen(n, -1, 0, '外头给多少您报多少，我拿您当东家，您拿我当外人。');
    } else if (!tier.cut) {
      /* 照实给是拢人心的一条路——v44 起想走的人（-2）也吃这一套 */
      renUp = renOf(n) < 2;
      if (renUp) addRen(n, 1);
      S.sign += 3;
    }
    persist(); render(); pushStreet(null);
    showRideOut({ n: n, R: R, say: say, keep: keep, got: got, caught: caught, p: p, vac: vac, cut: tier.cut, renUp: renUp });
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
      h += x.renUp === false
        ? '<div class="p2-ban">照实给的，招牌 +3。可他心里已经凉了，这点情分留不住人——人心没动。</div>'
        : '<div class="p2-ban good">照实给的。他记你这份情——人心 +1，招牌 +3。</div>';
    }
    if (x.vac >= 0) {
      h += '<div class="p2-ban"><b>' + POSNAME[x.vac] + ' 空出来了</b>：他今夜不在园子，开锣前得另找人顶上。</div>';
    }
    h += '<button class="p2-go" data-pclose="1" style="margin-top:12px">收 好</button></div>';
    sheet(h);
  }

  /* ---------- 园子 ---------- */
  function vHouse() {
    var lv = clamp(S.level | 0, 0, LEVELS.length - 1), cur = LEVELS[lv], nxt = LEVELS[lv + 1];
    var h = '';

    h += '<div class="p2-crest">'
      + '<div class="big">' + cur.n + '</div>'
      + '<div class="sm">' + S.seats + ' 个座位 · 满 ' + Math.floor(S.seats * 0.15) + ' 位开锣'
      + ' · 场租 ' + fixedCost() + ' 洋/夜<br>名声 <b>' + Math.round(repOf()) + '</b> / 100 · ' + repTitle(repOf()) + '</div>';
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

    h += '<div class="p2-cap" style="margin-top:18px"><h4>地 盘</h4><span>'
      + (S.spots || []).length + ' 块地 · 每天每块都要开锣</span></div>';
    h += '<div class="p2-notice">一块地一套班子、一份水牌。开了新地，<b>每天每块地都得开锣</b>，'
      + '都开过才翻夜；一个人一夜只能在一处上台。卖回系统只值三成；'
      + '要卖给同行，去<b>地市</b>挂牌、等还价——地一挂出去就交出去，不能再开锣。</div>';
    (S.spots || []).forEach(function (sp, i) {
      var paid = sp.paid || (i === 0 ? 0 : LAND_FIRST);
      var back = Math.max(800, Math.round(paid * LAND_BACK));
      h += '<div class="p2-lnd' + (i === S.cur ? ' on' : '') + '">'
        + '<div><div class="t">' + esc(spotName(i))
        + (i === S.cur ? '<i>正在这</i>' : '') + '</div>'
        + '<div class="s">' + LEVELS[clamp(sp.level | 0, 0, 4)].n + ' · 招牌 ' + Math.round(sp.sign || 0)
        + ' · ' + LEVELS[clamp(sp.level | 0, 0, 4)].seats + ' 座 · '
        + (sp.done === dayKey() ? '已开锣' : '未开锣') + '</div></div>'
        + '<div class="a">'
        + (i === S.cur ? '' : '<button data-land="' + i + '">切 过 去</button>')
        + ((S.spots.length > 1)
          ? '<button data-llist="' + i + '">挂 牌</button>' : '')
        + ((S.spots.length > 1)
          ? '<button class="sell" data-sell="' + i + '">卖 ' + num(back) + '</button>' : '')
        + '</div></div>';
    });
    var lp = landPrice(), room = landRoom();
    h += '<button class="p2-buy" id="p2Land" style="width:100%;padding:11px;margin-top:8px"'
      + (S.cash >= lp && room.ok ? '' : ' disabled') + '>开 一 块 新 地 · ' + num(lp) + ' 洋</button>'
      + '<p class="p2-tip">新地摆地 40 座，沾总号两成半的招牌。'
      + (room.ok ? '现在 ' + room.ps + ' 对、' + room.ppl + ' 人，够养 ' + ((S.spots || []).length + 1) + ' 块地。'
        : '这块地现在只排得出 ' + room.full + ' 场（要五场）——人不够摊。现在 ' + room.ps
        + ' 对、' + room.ppl + ' 人，先去集卡。')
      + '</p>';

    h += '<div class="p2-cap" style="margin-top:18px"><h4>园 子 里 的 设 施</h4><span>花钱的地方都在这</span></div>';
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

  /* ---------- 地市 ---------- */
  function landRow(x) {
    var sp = x.spot || {};
    var lv = clamp(sp.level | 0, 0, LEVELS.length - 1);
    var up = sp.up || {};
    /* 设施都是 0 的就不提：一行字留给"字号 / 招牌 / 座" */
    var fac = '';
    [['face', '门脸'], ['tea', '茶房'], ['back', '后台'], ['school', '科班']].forEach(function (p) {
      if (up[p[0]]) fac += ' ' + p[1] + up[p[0]];
    });
    return '<div class="p2-lnd">'
      + '<div><div class="t">' + esc(x.title || '一块地')
      + '<i>' + esc(x.nick || '同行') + '</i></div>'
      + '<div class="s">' + LEVELS[lv].n + ' · 招牌 ' + num(sp.sign || 0)
      + ' · ' + LEVELS[lv].seats + ' 座' + (fac ? ' ·' + fac : '')
      + '</div></div>'
      + '<div class="a"><button data-lbuy="' + esc(x.key) + '"'
      + (S.cash >= x.price ? '' : ' disabled') + '>' + num(x.price) + '</button>'
      + '<button class="sell" data-loffer="' + esc(x.key) + '">还 价</button></div>'
      + '</div>';
  }

  function vLand() {
    if (LAND.off) {
      return '<div class="p2-cap"><h4>地 市</h4><span>没开张</span></div>'
        + '<div class="p2-notice">地市要连上云端才开张——现在离线。离线也能卖地，'
        + '卖给系统只值三成。</div>';
    }
    var h = '<div class="p2-cap"><h4>地 市</h4><span>' + (LAND.list || []).length + ' 块在售</span></div>'
      + '<div class="p2-notice">同行之间收地：<b>地带着字号、座位、设施走，班子自己配</b>。'
      + '价能当面议——你出个数，他应了，这块地先给你留着，等你回来付钱。'
      + '一块地挂上去就交出去了，不能再开锣。</div>';

    if ((LAND.box || []).length) {
      h += '<div class="p2-cap"><h4>新 到 手</h4><span>钱已经付过</span></div>';
      LAND.box.forEach(function (b) {
        h += '<div class="p2-lnd on"><div><div class="t">' + esc(b.title)
          + '<i>' + num(b.price) + ' 洋</i></div>'
          + '<div class="s">人手够就自动接进来；不够就先搁着</div></div>'
          + '<div class="a"><button data-lget="' + b.id + '">接 进 来</button></div></div>';
      });
    }
    if ((LAND.deals || []).length) {
      h += '<div class="p2-cap"><h4>应 了 你 的 价</h4><span>付了钱才算成交</span></div>';
      LAND.deals.forEach(function (d) {
        h += '<div class="p2-lnd on"><div><div class="t">' + esc(d.title)
          + '<i>' + esc(d.nick || '同行') + ' 应了</i></div>'
          + '<div class="s">' + num(d.price) + ' 洋 · 别人这会儿买不走</div></div>'
          + '<div class="a"><button data-lbuy="' + esc(d.key) + '"'
          + (S.cash >= d.price ? '' : ' disabled') + '>付 ' + num(d.price) + '</button></div></div>';
      });
    }
    if ((LAND.got || []).length) {
      h += '<div class="p2-cap"><h4>上 门 还 价</h4><span>' + LAND.got.length + ' 个</span></div>';
      LAND.got.forEach(function (o) {
        h += '<div class="p2-lnd"><div><div class="t">' + esc(o.nick || '同行')
          + '<i>' + esc(o.title) + '</i></div>'
          + '<div class="s">出 ' + num(o.price) + ' 洋 · 应了他就来付</div></div>'
          + '<div class="a"><button data-ltake="' + o.id + '">应 这 个 价</button>'
          + '<button class="sell" data-ldeny="' + o.id + '">回 绝</button></div></div>';
      });
    }

    if ((LAND.list || []).length) {
      h += '<div class="p2-cap"><h4>在 售</h4><span>点价钱就买，点还价自己出数</span></div>';
      LAND.list.forEach(function (x) { h += landRow(x); });
    } else {
      h += '<div class="p2-cap"><h4>在 售</h4><span>0 块</span></div>'
        + '<div class="p2-notice">市上这会儿没别家的地。等等看，或者把自己的挂上去。</div>';
    }

    var live = (LAND.offers || []).filter(function (o) { return o.state === 'open'; });
    if (live.length) {
      h += '<div class="p2-cap"><h4>你 出 的 价</h4><span>等人点头</span></div>';
      live.forEach(function (o) {
        h += '<div class="p2-lnd"><div><div class="t">' + esc(o.title)
          + '<i>' + esc(o.nick || '同行') + '</i></div>'
          + '<div class="s">你出 ' + num(o.price) + ' · 他要 ' + num(o.ask) + ' · 等着</div></div>'
          + '<div class="a"><button class="sell" data-ldrop="' + esc(o.key) + '">撤 价</button></div></div>';
      });
    }

    h += '<div class="p2-cap"><h4>我 的 地</h4><span>' + (S.spots || []).length + ' 块</span></div>';
    (S.spots || []).forEach(function (sp, i) {
      var lv = clamp(sp.level | 0, 0, LEVELS.length - 1);
      h += '<div class="p2-lnd' + (i === S.cur ? ' on' : '') + '">'
        + '<div><div class="t">' + esc(spotName(i))
        + (i === S.cur ? '<i>正在这</i>' : '') + '</div>'
        + '<div class="s">' + LEVELS[lv].n + ' · 招牌 ' + Math.round(sp.sign || 0)
        + ' · ' + LEVELS[lv].seats + ' 座</div></div>'
        + '<div class="a">' + (S.spots.length > 1
          ? '<button data-llist="' + i + '">挂 牌</button>' : '')
        + '</div></div>';
    });

    /* 挂出去的已经不在册上了：单开一段，免得人以为地丢了 */
    if ((LAND.mine || []).length) {
      h += '<div class="p2-cap"><h4>挂 出 去 的</h4><span>等你下架或者有人买</span></div>';
      LAND.mine.forEach(function (m) {
        var deal = m.state === 'deal';
        h += '<div class="p2-lnd"><div><div class="t">' + esc(m.title)
          + '<i>' + (deal ? '有人应了 ' + num(m.deal_price) : '在售 ' + num(m.price)) + '</i></div>'
          + '<div class="s">要价 ' + num(m.price) + ' · 底价 ' + num(m.floor)
          + (deal ? ' · 等他来付款' : ' · 还没人买') + '</div></div>'
          + '<div class="a">' + (deal ? ''
            : '<button class="sell" data-lpull="' + esc(m.key) + '">下 架</button>')
          + '</div></div>';
      });
    }
    h += '<p class="p2-tip">挂牌写个要价，还能写个底价（只你自己知道）。'
      + '挂出去的地不用你开锣，也不能再开锣——直到下架或者卖出去。'
      + '卖回系统只给三成，市上能多收几倍。</p>';
    return h;
  }
  function footLand() {
    return '<div class="p2-forecast" style="margin:0"><span>洋 <b>' + num(S.cash) + '</b></span>'
      + '<span>市上 <b>' + (LAND.list || []).length + '</b> 块 · 我挂 <b>'
      + (LAND.mine || []).length + '</b> 块</span></div>';
  }

  function showListLand(i) {
    var sp = S.spots && S.spots[i];
    if (!sp) return;
    var lv = clamp(sp.level | 0, 0, LEVELS.length - 1);
    var def = Math.max(1200, Math.round((sp.paid || LAND_FIRST) * 0.7));
    var low = Math.max(800, Math.round(def * 0.6));
    sheet('<div class="p2-sh-hd"><b>挂 牌</b><button class="p2-sh-x" data-pclose="1">撤</button></div>'
      + '<div class="p2-sh-bd">'
      + '<div class="p2-notice">「' + esc(spotName(i)) + '」' + LEVELS[lv].n + ' · '
      + LEVELS[lv].seats + ' 座。挂上去就交出去，不能再开锣；'
      + '下架或者没人买，地原样退回来。</div>'
      + '<label class="p2-num"><span>要价</span>'
      + '<input id="p2LP" type="number" inputmode="numeric" value="' + def + '"></label>'
      + '<label class="p2-num"><span>底价</span>'
      + '<input id="p2LF" type="number" inputmode="numeric" value="' + low + '"></label>'
      + '<p class="p2-tip">底价只你自己知道：同行还的价低于它，你可以不应。'
      + '卖回系统只值三成，市上能多收几倍。</p>'
      + '<button class="p2-buy" id="p2LGo" style="width:100%;padding:10px">挂 出 去</button>'
      + '</div>', function () {
        var go = el('p2LGo');
        if (!go) return;
        go.onclick = function () {
          var p = Math.round(+el('p2LP').value || 0);
          var f = Math.round(+el('p2LF').value || 0);
          if (p < 100) { toast('要价至少 100 洋'); return; }
          if (f > p) f = p;
          closeSheet();
          listLand(i, p, f);
        };
      });
  }
  function showOffer(key) {
    var x = null;
    (LAND.list || []).forEach(function (r) { if (r.key === key) x = r; });
    if (!x) { toast('这块已经不在了'); pullLand(); return; }
    var def = Math.max(100, Math.round(x.price * 0.8));
    sheet('<div class="p2-sh-hd"><b>还 个 价</b><button class="p2-sh-x" data-pclose="1">撤</button></div>'
      + '<div class="p2-sh-bd">'
      + '<div class="p2-notice">「' + esc(x.title) + '」' + esc(x.nick || '同行')
      + ' 要 ' + num(x.price) + ' 洋。你出个数，他应了这块地就给你留着，'
      + '等你回来付钱；不应也不亏什么。</div>'
      + '<label class="p2-num"><span>你出</span>'
      + '<input id="p2ON" type="number" inputmode="numeric" value="' + def + '"></label>'
      + '<p class="p2-tip">出得离谱他不会理你。他要是点了头，别拖着——'
      + '地一直留着，你的价也不能再改。</p>'
      + '<button class="p2-buy" id="p2OGo" style="width:100%;padding:10px">递 个 价</button>'
      + '</div>', function () {
        var go = el('p2OGo');
        if (!go) return;
        go.onclick = function () {
          var p = Math.round(+el('p2ON').value || 0);
          if (p < 100) { toast('至少出 100 洋'); return; }
          closeSheet();
          offerLand(key, p);
        };
      });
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

  /* ================= v49 后台对活 · 六关「叠垛搭子局」 =================
     v48 的对活是平铺四层、对子挨着放，一看就会；v49 推倒重做成「叠垛」：
       · 一座垛 = 同一格上叠若干层牌，上层压着下层，只有垛顶那张露着脸——扣着的牌不露字，
         拆掉顶上那张，下一张才翻出来，翻开之前不知道底下是谁。
       · 六关「活局」：开场 5×4 三成垛 38 张 → 热场 6×4 五层 48 张 → 压轴 6×5 五层 64 张 →
         满堂 6×5 六层 72 张 → 叠塔 6×5 七层 74 张（高塔少而瘦）→ 绝活 6×5 八层 76 张。清盘一关才开下一关。
       · 每关一套离线算好、逐套验过的垛阵模板池（CC_POOL）：每套 = 若干垛位与垛高 + 一条能把整桌对完的
         几何解法序列。开局随机抽模板、随机四向镜像；再随机抽真搭档对、随机发到解法序列的每个位置上——
         对子不挨着放（隔着半张桌、不同垛顶），每一桌摆法、牌面都不同，但必有一解。
       · 第 3 关起有「错配陷阱」：同一位角儿在台上有两张牌、能跟两位不同的搭档搭；牌对按解法步发，
         搭错人（把搭档链中间那对先拆了两回）会把边上的人晾成单张——剩下牌凑不成对就是「错配走死」，重排也救不了。
       · 整桌清盘才结算奖励（对活 / 拢心 / 解腻 / 满堂对活 / 说和裂穴）；中途收手或走死 = 散桌，
         桌上班子对子随机至多 LIE_MAX 对闹裂穴（LIE_N 夜不能同上台，对活凉一层）。
       · 每关有「点醒」（亮一对能连的）和「重排」（把剩下牌按模板重新码成可解摆法）次数；
         牌面走死先自动洗牌（只换牌面、位置不动，每桌一次）；再走死吃一次重排；重排也救不回来才真正走死散桌。 */
  var CC = null;
  var CC_LEVELS = [
    { n: 1, name: '开场', key: '5x4_1', C: 5, R: 4, tiles: 38, layers: 3, trap: 0, hint: 2, shove: 2,
      note: '三层小垛、二十来座。牌都扣着、只露垛顶一张——先熟悉怎么拆垛、怎么绕路。' },
    { n: 2, name: '热场', key: '6x4_2', C: 6, R: 4, tiles: 48, layers: 5, trap: 0, hint: 2, shove: 2,
      note: '垛子加高到五层、排得更密；露出来的顶牌未必成对，得先拆挡道的垛。' },
    { n: 3, name: '压轴', key: '6x5_3', C: 6, R: 5, tiles: 64, layers: 5, trap: 0.16, hint: 1, shove: 2,
      note: '六列五排码满。有角儿在台上有两张牌、搭过不止一个人——搭错人会把别人晾成单张（错配走死）。' },
    { n: 4, name: '满堂', key: '6x5_4', C: 6, R: 5, tiles: 72, layers: 6, trap: 0.22, hint: 1, shove: 1,
      note: '六层叠满，错配的坑更多；点醒只留一次，重排也只留一次。' },
    { n: 5, name: '叠塔', key: '6x5_5', C: 6, R: 5, tiles: 74, layers: 7, trap: 0.28, hint: 1, shove: 1,
      note: '十几座高塔立着，一塔七八层——拆错一层，下一张露出来的未必是你想要的那位。' },
    { n: 6, name: '绝活', key: '6x5_6', C: 6, R: 5, tiles: 76, layers: 8, trap: 0.35, hint: 0, shove: 1,
      note: '八层绝活，没有点醒；错配一步就可能满盘皆输——能清这桌的是真角儿。' }
  ];
  /* 模板池（离线生成、逐套验过可解；c = 'x,y,h;...' 垛位与垛高；q = 几何解法序列） */
  var CC_POOL = {
    '5x4_1': [
      { c: '2,0,3;3,3,2;1,0,3;3,0,3;3,1,3;2,3,3;2,2,2;0,1,3;0,0,2;0,3,3;4,3,1;4,1,1;0,2,3;1,3,2;2,1,1;4,0,3', q: '32,10;11,27;33,37;30,36;35,28;17,25;22,34;21,15;24,26;6,23;31,12;5,14;1,18;20,9;29,7;4,13;16,8;2,19;0,3' },
      { c: '0,0,2;3,3,2;4,0,3;0,3,2;0,1,2;1,1,3;4,3,3;2,2,2;3,0,3;1,3,3;1,2,2;4,2,3;2,0,3;2,3,3;3,1,2', q: '15,33;18,32;3,21;31,23;6,29;16,14;1,19;0,8;25,36;30,22;35,27;34,26;4,12;24,11;17,10;2,9;20,37;5,28;7,13' },
      { c: '1,0,2;2,2,1;1,3,3;3,0,3;0,0,3;3,2,2;4,2,1;0,2,3;4,3,3;1,2,3;4,1,2;1,1,3;2,3,3;3,1,3;4,0,3', q: '31,32;30,20;19,7;28,18;15,1;0,35;34,37;4,27;33,36;6,14;5,24;16,26;23,25;29,11;17,22;21,9;10,12;2,3;8,13' },
      { c: '4,0,3;2,2,1;4,2,2;0,2,3;3,3,2;2,3,2;3,0,2;0,1,3;1,1,3;4,1,3;2,0,3;3,2,1;3,1,3;1,3,3;4,3,1;0,0,1;0,3,2', q: '15,29;32,35;31,26;10,16;22,23;19,6;30,33;17,37;24,36;0,8;34,28;27,13;25,14;21,7;3,20;4,9;5,12;1,18;2,11' },
      { c: '4,3,2;3,1,3;0,2,3;0,1,3;4,1,3;4,2,2;1,3,1;2,2,1;2,1,1;1,1,3;1,0,1;2,0,3;3,0,3;3,2,2;4,0,2;0,0,3;0,3,2', q: '36,37;17,7;31,8;25,28;6,35;0,19;33,29;22,24;11,16;10,26;27,15;5,14;32,21;2,4;20,13;3,12;30,34;18,23;1,9' },
      { c: '2,1,3;2,0,3;3,1,2;1,1,2;0,1,3;0,2,2;2,2,3;4,3,2;3,2,3;1,3,1;1,0,3;0,0,2;0,3,3;4,1,3;1,2,3', q: '25,35;17,11;2,34;32,26;22,9;7,37;24,12;33,10;36,28;20,27;5,21;30,14;16,6;31,23;1,8;19,13;29,4;15,18;0,3' },
      { c: '4,3,3;3,3,3;2,2,3;4,1,3;0,2,2;0,1,3;4,2,3;0,3,1;1,0,2;1,2,3;1,1,2;2,3,3;2,0,3;4,0,2;3,2,2', q: '24,27;29,35;32,37;33,26;20,12;15,18;0,7;3,22;30,10;16,19;13,28;8,36;31,5;4,14;34,23;21,25;6,9;17,11;1,2' },
    ],
    '6x4_2': [
      { c: '5,1,2;2,2,1;5,3,4;4,3,3;0,0,2;0,2,1;3,3,3;3,2,2;4,0,1;2,0,4;0,3,3;3,1,2;4,1,1;2,1,3;1,0,1;5,2,1;3,0,3;0,1,4;2,3,5;4,2,2', q: '5,14;43,36;44,47;38,39;34,46;23,40;37,27;21,10;45,42;4,29;35,41;31,32;24,17;20,30;26,18;0,16;9,15;2,28;22,8;12,13;1,33;6,11;25,19;3,7' },
      { c: '4,1,2;1,0,3;1,2,5;2,0,1;5,0,1;3,1,3;0,0,2;3,2,2;4,3,1;1,1,2;0,2,3;2,3,4;4,0,3;5,1,5;0,1,1;5,3,3;3,3,1;4,2,1;1,3,3;2,1,2', q: '4,24;8,37;14,42;27,41;17,32;10,16;6,47;36,45;34,40;25,18;20,31;21,23;1,44;46,15;38,39;3,30;26,29;43,12;0,9;28,13;35,5;11,33;22,7;2,19' },
      { c: '3,3,2;4,3,5;5,3,3;0,1,2;5,1,3;5,0,2;2,2,3;4,0,2;1,1,4;1,0,2;3,2,2;2,3,3;0,2,2;0,0,5;2,0,2;0,3,3;3,1,1;4,1,2', q: '36,42;47,16;38,34;25,28;10,45;23,32;5,14;20,24;40,30;7,44;2,37;22,6;46,12;4,27;43,9;18,41;35,33;15,17;19,31;21,29;1,3;39,11;0,26;8,13' },
      { c: '4,0,5;0,2,4;1,1,1;2,1,1;5,0,1;3,0,2;2,0,2;2,3,4;3,1,3;1,0,2;0,3,1;5,2,2;2,2,1;1,3,2;4,1,3;1,2,2;5,1,2;3,3,5;3,2,4;0,1,1', q: '42,26;31,47;28,38;10,27;4,19;35,23;21,11;1,44;46,39;13,16;29,32;41,45;14,30;34,43;36,9;20,2;0,40;37,17;22,24;5,15;3,7;6,12;25,33;8,18' },
      { c: '3,2,3;1,3,2;3,3,2;5,0,2;4,1,1;2,1,1;2,3,1;4,0,5;3,0,2;4,2,1;1,0,3;0,1,5;2,0,4;1,2,5;4,3,5;0,0,3;3,1,1;0,3,2', q: '45,30;20,21;3,6;41,38;35,29;5,40;26,47;44,33;19,2;34,16;46,43;12,42;4,36;1,25;39,37;32,24;11,28;31,10;18,22;7,17;0,15;23,27;8,14;9,13' },
      { c: '3,3,2;3,2,1;2,2,1;2,1,4;2,0,3;4,3,1;0,1,5;5,3,3;2,3,2;0,0,5;1,2,2;1,1,3;5,2,2;0,2,3;4,1,3;1,3,1;1,0,2;5,0,5', q: '5,15;35,25;46,39;1,30;45,23;2,33;10,47;38,29;28,44;22,37;13,40;18,31;43,14;20,7;36,17;0,16;4,8;41,24;26,27;42,12;32,9;19,34;3,21;6,11' },
      { c: '1,2,1;1,1,3;3,3,3;3,0,1;1,0,3;5,1,2;1,3,5;0,0,5;5,2,2;2,2,1;3,1,3;5,3,1;4,2,2;3,2,1;2,0,3;2,3,1;4,3,3;0,1,4;4,0,2;5,0,2', q: '35,45;41,42;46,11;15,31;9,30;43,26;21,8;16,17;0,39;36,33;2,19;47,32;22,23;44,28;12,40;37,13;24,38;25,27;4,5;34,3;20,18;6,10;7,29;1,14' },
    ],
    '6x5_3': [
      { c: '0,1,2;1,4,2;1,3,3;1,0,2;5,2,4;2,3,1;3,1,3;1,2,5;2,4,5;4,2,3;5,1,4;2,2,3;0,2,1;5,3,5;0,3,2;4,3,3;0,4,3;4,0,5;5,0,2;0,0,2;3,3,4', q: '62,37;24,47;61,56;57,18;55,50;46,38;30,19;53,44;10,31;21,11;3,33;0,45;42,14;35,63;22,49;12,58;48,16;1,32;28,51;8,13;40,36;5,17;23,59;41,52;2,25;26,34;6,60;54,39;43,15;4,27;7,29;9,20' },
      { c: '4,0,5;0,2,3;5,2,4;2,3,4;0,1,5;0,4,3;3,0,5;1,3,3;4,3,2;3,4,5;1,1,2;3,1,1;5,1,4;1,2,2;5,0,1;4,2,1;1,4,3;2,4,3;5,4,3;0,3,3;3,2,2', q: '55,14;62,33;44,29;26,8;5,57;15,52;45,13;60,49;53,61;59,51;11,36;39,50;48,38;56,37;21,42;0,34;63,31;10,20;43,58;35,19;25,47;40,18;22,17;46,32;1,54;24,4;41,3;27,16;28,12;23,30;2,9;6,7' },
      { c: '4,1,3;0,0,5;5,1,5;0,4,4;2,4,1;2,2,4;5,4,2;4,0,1;3,3,2;0,1,2;3,2,1;2,0,3;5,2,4;3,0,3;0,3,2;4,2,4;4,3,3;4,4,4;1,0,2;3,4,2;2,1,5;1,3,2', q: '61,62;53,54;55,56;27,38;4,6;43,46;24,50;7,37;2,59;19,40;45,57;44,28;25,26;41,42;23,5;1,10;48,35;47,18;32,21;3,58;31,13;8,29;33,16;9,12;30,49;22,14;51,63;0,11;36,60;34,52;17,39;15,20' },
      { c: '4,1,1;4,0,4;3,0,2;0,1,4;1,0,4;3,4,3;4,3,1;5,3,3;4,2,5;3,1,5;2,1,4;5,2,3;5,4,1;2,0,2;3,2,1;1,4,2;5,0,2;5,1,3;0,3,2;2,2,3;0,2,4;0,0,5', q: '53,63;14,36;43,62;55,26;58,33;54,6;44,57;12,50;42,61;41,37;27,18;15,60;7,34;5,52;23,16;25,46;56,59;4,48;31,51;19,38;40,39;22,11;24,45;49,20;28,47;8,32;0,3;1,21;2,35;13,17;29,30;9,10' },
      { c: '3,4,4;4,1,5;3,0,1;5,2,2;3,1,3;5,1,4;2,3,1;0,1,3;5,3,4;4,4,1;1,3,3;1,1,3;1,4,3;4,0,3;3,3,1;1,2,2;4,2,3;3,2,1;0,4,2;0,3,4;2,2,3;2,0,3;0,2,5', q: '6,36;58,54;59,14;25,9;18,39;45,21;2,63;56,50;28,33;60,53;46,17;43,47;29,49;13,52;62,48;8,37;3,19;44,38;32,61;41,55;27,31;5,20;26,11;23,7;0,34;12,51;15,35;4,30;57,10;42,40;24,22;1,16' },
      { c: '1,1,2;4,1,2;2,1,5;2,2,3;0,3,2;5,0,5;4,4,3;2,0,5;0,1,5;4,0,4;4,2,2;3,3,4;0,4,3;3,2,2;1,4,1;5,3,3;4,3,1;3,0,3;5,1,3;5,2,1;2,4,5', q: '62,14;21,48;60,49;53,55;41,44;42,19;25,61;40,29;0,57;47,63;26,27;33,35;54,12;8,46;4,15;50,58;24,43;6,51;59,38;16,37;34,36;5,20;3,31;52,32;39,11;56,10;13,18;22,23;1,2;28,45;7,30;9,17' },
      { c: '1,2,1;3,3,2;3,1,4;2,0,1;2,4,3;4,3,5;5,4,3;0,2,3;1,3,3;0,4,2;5,0,2;5,3,2;4,2,5;2,3,3;4,0,2;3,4,2;1,0,4;2,1,5;5,1,2;1,1,1;2,2,2;5,2,2;1,4,5', q: '47,35;28,31;60,30;3,14;9,57;7,62;54,51;44,55;43,39;36,63;10,58;25,46;27,37;6,16;61,19;0,24;52,59;48,56;29,18;49,38;17,53;2,41;15,21;32,40;23,42;4,11;1,22;8,33;12,50;45,20;26,34;5,13' },
    ],
    '6x5_4': [
      { c: '1,3,5;2,4,4;4,4,2;5,0,6;0,3,6;1,0,4;5,1,6;4,1,3;3,4,6;3,1,4;2,1,1;1,1,2;3,3,4;0,1,6;0,4,5;1,4,4;5,4,4', q: '67,55;71,59;60,42;47,69;63,28;27,46;48,52;66,32;10,16;19,65;68,38;62,23;61,11;2,51;49,70;37,6;12,56;39,58;24,45;33,22;35,50;17,64;34,5;18,54;36,7;20,53;1,3;43,57;40,29;13,31;21,41;25,15;26,44;9,30;8,14;0,4' },
      { c: '0,2,4;0,4,4;1,4,4;2,2,5;1,3,1;1,0,5;2,0,2;4,1,2;3,0,6;4,2,3;4,4,3;5,2,4;4,3,3;2,4,5;3,2,5;0,1,6;0,0,2;5,0,2;5,3,6', q: '4,24;63,65;46,58;53,25;39,69;21,30;2,64;7,70;51,66;57,59;6,45;62,43;67,71;60,68;54,49;40,29;44,35;52,48;32,33;56,15;37,34;55,47;38,12;41,28;10,14;20,23;1,16;42,61;5,31;19,27;22,9;0,11;13,50;3,17;26,36;8,18' },
      { c: '4,4,6;1,3,3;5,3,4;4,0,3;0,2,6;2,3,3;3,2,4;2,1,3;5,2,6;0,4,5;1,0,6;0,3,4;5,4,3;4,1,4;3,4,3;0,0,5;2,0,4', q: '54,71;39,70;52,37;64,61;22,65;55,67;68,35;5,46;36,56;62,59;18,29;19,40;42,60;25,49;69,23;41,32;24,58;1,48;51,43;20,15;66,12;2,47;45,31;63,8;28,30;34,13;6,14;17,26;7,9;3,53;0,50;11,33;38,57;21,44;4,27;10,16' },
      { c: '4,0,4;2,0,2;5,1,6;1,1,3;4,3,3;1,0,6;3,2,2;4,1,5;2,2,4;5,4,4;3,3,2;1,2,6;3,4,5;2,3,2;4,4,6;1,4,5;2,1,3;5,2,4', q: '38,31;69,13;50,24;36,55;28,70;21,10;64,67;39,56;18,60;54,71;19,63;3,22;4,62;53,43;1,6;68,48;27,44;29,66;0,65;52,57;58,49;40,35;61,9;11,46;23,17;45,34;5,59;42,32;41,14;51,30;25,12;37,47;26,33;7,15;20,16;2,8' },
      { c: '3,4,3;3,0,5;3,2,4;4,2,3;0,2,5;0,3,5;5,4,6;0,4,3;0,0,6;4,0,2;1,1,5;4,3,6;1,4,5;2,0,2;5,3,6;0,1,3;3,1,3', q: '69,71;68,48;41,30;34,64;70,13;59,66;17,60;24,63;49,57;0,54;62,26;55,67;53,43;42,65;50,45;40,9;36,25;19,8;2,7;23,27;61,33;37,10;29,58;47,16;35,52;20,51;38,56;18,21;4,6;3,32;1,46;31,15;39,14;44,12;22,28;5,11' },
      { c: '5,4,6;2,0,6;0,1,5;1,0,3;1,1,3;5,0,3;2,2,5;4,4,3;4,2,6;3,1,3;2,1,3;3,0,4;3,2,6;4,3,4;0,3,3;5,3,3;5,2,6', q: '37,48;67,38;68,69;60,43;63,41;62,56;54,24;61,39;53,45;26,49;20,7;51,3;22,28;9,71;34,36;17,52;0,31;35,14;19,58;18,47;21,30;2,13;1,32;40,64;4,11;5,70;23,15;6,66;55,44;27,59;42,10;65,50;57,33;46,16;25,29;8,12' },
      { c: '1,3,5;1,0,6;3,1,4;0,1,4;5,4,3;3,0,5;1,4,4;3,3,3;3,2,2;2,4,5;5,3,5;0,0,3;0,4,4;1,1,3;2,1,3;4,0,5;4,4,4;4,2,4', q: '46,61;47,49;71,70;29,62;32,50;66,69;30,14;40,58;68,33;54,59;12,48;60,15;44,45;27,28;67,9;56,63;10,11;57,51;42,34;55,16;65,22;37,4;19,43;1,25;7,31;53,39;38,13;36,20;18,21;41,24;6,26;3,8;0,64;23,52;5,35;2,17' },
    ],
    '6x5_5': [
      { c: '3,1,7;5,4,6;2,4,5;2,0,2;5,2,5;5,0,5;4,2,6;5,1,7;0,4,6;2,2,7;2,3,6;3,4,4;4,3,5;4,0,3', q: '17,68;60,40;65,57;3,48;71,63;73,52;35,70;64,22;53,39;55,69;56,45;8,61;54,32;41,51;42,72;66,49;43,27;58,38;46,13;62,26;28,25;33,11;19,50;5,36;29,44;14,15;1,23;67,12;59,37;31,24;30,18;16,4;47,10;2,20;34,9;0,21;6,7' },
      { c: '3,4,6;4,4,5;5,2,7;1,2,7;5,0,5;5,3,7;5,1,7;2,3,7;0,4,4;3,2,4;1,1,4;2,0,6;2,1,5', q: '47,68;72,60;34,50;62,71;21,49;73,61;65,37;52,57;53,51;8,24;40,70;66,11;56,38;58,67;64,44;27,45;14,36;43,23;32,59;55,30;19,25;31,12;42,6;1,29;39,10;17,46;69,16;63,33;26,4;54,20;41,7;18,48;13,3;0,5;28,35;15,22;2,9' },
      { c: '3,4,3;1,0,7;3,0,7;0,2,6;3,3,7;5,1,2;4,3,7;5,2,7;1,4,7;3,1,7;0,3,7;2,1,7', q: '72,73;67,69;65,17;24,70;58,63;57,60;12,5;50,61;55,51;68,64;41,71;45,48;38,54;28,40;47,30;35,37;0,62;59,52;49,42;27,39;15,44;3,19;66,29;31,34;25,7;56,53;13,46;20,32;8,21;1,16;36,4;43,23;26,18;6,33;14,22;10,11;2,9' },
      { c: '2,0,6;0,3,4;5,3,7;1,2,7;0,1,4;1,0,3;5,0,7;1,4,7;2,3,3;0,4,6;5,1,5;0,0,7;0,2,2;4,3,6', q: '70,68;45,71;63,64;61,69;36,60;55,73;32,66;57,51;72,58;46,22;54,34;20,67;18,65;4,49;38,59;44,6;48,24;10,50;39,40;33,26;62,31;42,25;53,11;43,17;30,12;52,56;19,27;37,13;41,8;28,47;16,5;2,35;14,29;0,23;3,21;15,7;1,9' },
      { c: '0,4,7;0,1,5;3,4,7;4,4,5;1,0,7;4,1,5;4,3,7;1,4,6;5,0,4;2,4,7;3,1,7;1,1,7', q: '49,70;67,44;32,71;20,64;63,8;53,56;41,55;59,29;48,62;68,73;36,54;37,42;60,17;5,43;24,72;25,45;30,66;33,65;12,57;0,21;51,46;18,31;6,9;13,39;50,69;38,61;1,26;27,52;19,34;15,58;3,40;22,47;14,28;10,35;2,7;16,23;4,11' },
      { c: '2,4,6;0,4,7;0,1,7;5,1,7;0,3,7;4,2,7;5,0,4;1,1,7;3,0,3;2,0,7;3,4,7;1,4,5', q: '69,42;66,70;67,56;58,62;71,73;72,46;52,35;65,23;68,61;41,11;48,60;51,30;63,55;40,45;29,53;43,32;37,50;25,39;27,20;8,34;59,18;6,22;15,28;17,64;16,54;13,44;1,10;57,3;49,33;47,38;4,21;36,5;24,9;12,31;0,26;14,19;2,7' },
      { c: '1,4,5;3,3,5;2,0,3;4,3,6;5,3,4;4,1,7;0,2,6;4,4,3;1,0,7;0,1,5;2,4,6;5,4,3;0,4,7;2,1,7', q: '45,59;32,71;39,72;63,66;67,68;70,58;48,60;18,36;64,65;30,4;25,73;61,69;53,22;42,62;8,51;16,11;55,50;28,56;46,38;2,40;33,24;14,19;44,10;5,52;31,41;17,49;3,37;54,57;0,27;43,23;35,9;29,26;12,13;47,21;15,34;20,7;1,6' },
    ],
    '6x5_6': [
      { c: '2,3,6;2,4,6;4,1,7;1,0,3;3,0,8;1,1,8;2,0,7;1,3,7;1,4,8;4,4,8;4,3,8', q: '71,74;63,69;55,61;45,67;53,64;56,73;68,51;46,60;36,50;26,59;66,75;40,41;49,70;54,62;44,35;58,39;34,15;4,29;18,52;48,31;72,20;23,38;28,9;24,65;43,13;33,2;22,17;57,30;12,47;1,42;6,7;25,19;14,8;37,32;27,21;11,16;5,10;0,3' },
      { c: '5,2,8;0,4,8;5,0,6;2,3,5;2,4,8;2,0,7;4,3,2;5,4,8;4,0,8;4,4,8;3,2,8', q: '72,75;64,17;70,54;62,73;44,45;69,56;53,34;61,35;52,43;71,47;33,74;24,65;23,6;37,67;63,59;42,12;1,13;32,25;22,50;11,2;0,68;27,60;14,57;3,48;16,38;55,66;40,51;28,41;46,31;5,30;36,58;49,20;18,21;7,39;26,29;9,10;15,19;4,8' },
      { c: '1,2,7;0,4,7;3,2,7;5,2,8;0,2,5;2,1,3;4,1,7;4,3,8;5,1,8;4,0,8;2,3,8', q: '62,72;71,75;63,74;54,69;44,65;34,73;53,60;43,51;33,23;12,70;1,68;47,67;22,59;27,41;64,31;37,50;55,26;45,40;58,61;15,49;11,56;39,20;4,9;46,52;0,66;16,30;36,42;35,19;57,29;25,32;14,21;5,48;8,10;38,18;28,7;24,3;13,17;2,6' },
      { c: '0,3,8;2,3,7;3,4,8;5,2,8;1,0,8;5,1,8;1,2,8;4,1,4;5,0,6;1,1,4;0,0,7', q: '71,73;40,42;64,66;55,74;72,31;63,69;46,65;70,29;18,61;62,52;35,43;7,20;54,60;56,57;24,48;47,9;53,67;45,32;44,58;36,75;25,51;34,41;37,30;33,26;19,21;15,49;68,10;4,59;22,8;13,50;2,39;23,38;27,28;16,17;11,5;12,14;0,3;1,6' },
      { c: '1,2,6;5,2,4;3,1,5;4,4,8;0,1,3;0,3,6;2,4,5;2,0,7;1,0,8;4,0,8;0,0,3;3,3,8;5,4,5', q: '62,59;60,49;53,68;30,54;43,63;40,31;74,75;71,38;44,36;50,72;27,55;39,66;67,45;51,25;33,58;61,18;14,73;41,52;26,20;42,7;1,32;23,12;5,70;19,10;28,6;29,17;16,69;3,4;13,15;64,65;0,57;56,48;46,37;47,24;34,35;2,11;21,22;8,9' },
      { c: '5,2,5;4,3,8;0,0,5;2,0,8;0,2,2;2,2,8;5,0,6;4,1,6;1,4,6;1,3,3;2,3,8;2,4,4;0,4,7', q: '49,73;38,75;72,74;62,70;63,71;51,34;55,22;26,64;47,66;54,65;44,58;68,43;32,36;13,57;31,9;67,48;46,37;69,56;40,25;19,45;61,6;60,33;59,12;20,35;0,28;52,21;41,8;29,17;15,23;7,10;50,2;39,4;16,53;3,42;27,24;14,30;1,18;5,11' },
      { c: '5,0,7;2,3,7;2,2,8;5,2,7;1,1,4;1,4,8;4,0,4;1,2,2;4,3,5;0,0,6;5,1,5;2,4,5;0,4,8', q: '68,57;61,47;35,58;67,48;60,42;65,36;30,44;73,23;50,24;51,75;70,56;46,10;74,20;63,72;34,66;17,55;45,22;39,59;9,11;71,32;64,19;4,33;53,49;6,37;38,54;26,7;27,41;69,25;29,43;62,12;13,31;0,18;52,21;14,8;40,16;28,3;15,5;1,2' },
    ],
  };

  function ccInRoster(n) {
    return !!n && !!D[n] && roster().indexOf(n) >= 0;
  }
  function ccTileCls(n) {
    var len = String(n || '').length;
    return (ccInRoster(n) ? ' own' : ' ext')
      + (len === 3 ? ' n3' : len >= 4 ? ' n4' : '')
      + (ccInRoster(n) && renOf(n) <= -2 ? ' sulk' : '');
  }

  /* 全卡池的搭档图（真搭得上才算；没抽到限量整卡的马三立·张庆森不算） */
  function ccGraph() {
    var adj = {}, names = Object.keys(D);
    names.forEach(function (n) { adj[n] = []; });
    names.forEach(function (n) {
      var ps = (D[n] && D[n].p) || [];
      for (var i = 0; i < ps.length; i++) {
        var p = ps[i];
        if (!D[p] || n >= p) continue;
        if (legal(n, p)) { adj[n].push(p); adj[p].push(n); }
      }
    });
    return adj;
  }
  /* 挑 need 对牌：从全卡池的搭档图里取真搭过的边（班子里的先上）。
     trapFrac > 0 时先拿一部分对子拼成「搭档链」v0-v1-v2(…)：链上相邻两步共用同一位角儿，
     台上就有同一位角儿的两张牌、能搭不同的人——搭错人会把边上的人晾成单张（错配走死）。
     其余对子按普通真搭档边补齐。返回 { pairs, picks }，pairs 长度 = need。 */
  function ccPickPairs(need, trapFrac) {
    need = Math.max(1, need | 0);
    var adj = ccGraph(), pairs = [], used = {}, i, x, y, k, j;
    var own = {};
    roster().forEach(function (n) { own[n] = 1; });
    function shuf(a) {
      for (var m = a.length - 1; m > 0; m--) { var n = (Math.random() * (m + 1)) | 0, t = a[m]; a[m] = a[n]; a[n] = t; }
      return a;
    }
    /* 连通块编号 + 块大小：搭档链只从「至少 4 个角儿」的块里抽，且一块最多抽一条链 */
    var comp = {}, csize = {}, cid = 1, namesAll = Object.keys(adj), m2;
    for (i = 0; i < namesAll.length; i++) {
      var r0 = namesAll[i];
      if (comp[r0] || !adj[r0].length) continue;
      var stk = [r0], cnt = 0;
      comp[r0] = cid;
      while (stk.length) {
        var v = stk.pop(); cnt++;
        for (m2 = 0; m2 < adj[v].length; m2++) {
          var w = adj[v][m2];
          if (!comp[w]) { comp[w] = cid; stk.push(w); }
        }
      }
      csize[cid] = cnt; cid++;
    }
    /* 1) 搭档链（错配陷阱）：链上相邻两步共用同一位角儿 */
    if (trapFrac > 0) {
      var tNeed = Math.max(2, Math.round(need * trapFrac));
      if (tNeed > need - 1) tNeed = need - 1;
      var seeds = [];
      for (i = 0; i < namesAll.length; i++) {
        var sn = namesAll[i];
        if (adj[sn].length >= 1 && csize[comp[sn]] >= 4) seeds.push(sn);
      }
      shuf(seeds);
      seeds.sort(function (a, b) { return (own[b] ? 1 : 0) - (own[a] ? 1 : 0); });
      var compUsed = {};
      for (i = 0; i < seeds.length && pairs.length < tNeed; i++) {
        var seed = seeds[i], c0 = comp[seed];
        if (used[seed] || compUsed[c0]) continue;
        var path = [seed], local = {}, cur = seed;
        local[seed] = 1;
        var wantLen = 4 + ((Math.random() * 3) | 0); /* 4~6 个角儿 → 3~5 对 */
        while (path.length < wantLen) {
          var ns = [];
          for (k = 0; k < adj[cur].length; k++) {
            var q = adj[cur][k];
            if (!local[q] && !used[q] && comp[q] === c0) ns.push(q);
          }
          if (!ns.length) break;
          var nx = ns[(Math.random() * ns.length) | 0];
          path.push(nx); local[nx] = 1; cur = nx;
        }
        if (path.length < 4) continue; /* 至少 3 对（4 个角儿）才有错配的余地 */
        var ch = [];
        for (j = 0; j + 1 < path.length; j++) ch.push({ a: path[j], b: path[j + 1] });
        if (pairs.length + ch.length > need - 1) break; /* 留至少一对普通对子 */
        for (j = 0; j < ch.length; j++) pairs.push(ch[j]);
        for (j = 0; j < path.length; j++) used[path[j]] = 1;
        compUsed[c0] = 1;
      }
    }
    /* 2) 普通真搭档对：挑「跟台上别的角儿都不搭」的一对（诱出图里是独立一条边）——
        台上不会冒出第三种搭法，点错只会提示「没搭过」，不会把人晾死 */
    var usedAll = {}, placed = [];
    for (i = 0; i < namesAll.length; i++) { if (used[namesAll[i]]) { usedAll[namesAll[i]] = 1; placed.push(namesAll[i]); } }
    var edges = [];
    for (i = 0; i < namesAll.length; i++) {
      var en = namesAll[i];
      for (k = 0; k < adj[en].length; k++) { var ep = adj[en][k]; if (en < ep) edges.push([en, ep]); }
    }
    shuf(edges);
    edges.sort(function (a, b) {
      var sa = (own[a[0]] ? 2 : 0) + (own[a[1]] ? 2 : 0) + ((adj[a[0]].length === 1 && adj[a[1]].length === 1) ? 1.5 : 0);
      var sb = (own[b[0]] ? 2 : 0) + (own[b[1]] ? 2 : 0) + ((adj[b[0]].length === 1 && adj[b[1]].length === 1) ? 1.5 : 0);
      return sb - sa;
    });
    for (i = 0; i < edges.length && pairs.length < need; i++) {
      var ea = edges[i][0], eb = edges[i][1];
      if (usedAll[ea] || usedAll[eb]) continue;
      var clash = false;
      for (j = 0; j < placed.length; j++) {
        var w0 = placed[j];
        if (legal(ea, w0) || legal(eb, w0)) { clash = true; break; }
      }
      if (clash) continue;
      usedAll[ea] = usedAll[eb] = 1;
      placed.push(ea, eb);
      pairs.push({ a: ea, b: eb });
    }
    /* 万一题目里独立边不够（不该发生），再把没用上的真搭边直接补进去 */
    if (pairs.length < need) {
      for (i = 0; i < edges.length && pairs.length < need; i++) {
        var fa = edges[i][0], fb = edges[i][1];
        if (usedAll[fa] || usedAll[fb]) continue;
        usedAll[fa] = usedAll[fb] = 1;
        pairs.push({ a: fa, b: fb });
      }
    }
    if (!pairs.length) pairs.push({ a: '侯宝林', b: '郭启儒' });
    var base = pairs.slice();
    while (pairs.length < need) pairs.push(base[pairs.length % base.length]);
    return { pairs: pairs, picks: [] };
  }

  /* 模板解码：c = 'x,y,h;...'（垛位 x,y 与垛高 h）→ 牌按「层号升序、层内按 c 里垛子顺序」编号；
     解法序列 q 的下标就按这个顺序。镜像只换垛位坐标（x→C-1-x / y→R-1-y），牌序不变，序列照样成立。 */
  function ccDecodeTpl(tpl, C, R, flipX, flipY) {
    var list = String(tpl.c || '').split(';'), tw = [], i, l;
    for (i = 0; i < list.length; i++) {
      var p = list[i].split(','), x = +p[0], y = +p[1], h = +p[2] | 0;
      if (!(h > 0) || !(x >= 0 && x < C && y >= 0 && y < R)) continue;
      tw.push({ x: flipX ? C - 1 - x : x, y: flipY ? R - 1 - y : y, h: h });
    }
    var maxH = 0;
    for (i = 0; i < tw.length; i++) if (tw[i].h > maxH) maxH = tw[i].h;
    var tiles = [];
    for (l = 0; l < maxH; l++) {
      for (i = 0; i < tw.length; i++) {
        if (tw[i].h <= l) continue;
        tiles.push({ l: l, ox: tw[i].x * 2, oy: tw[i].y * 2, n: '', gone: false });
      }
    }
    var seq = [];
    String(tpl.q || '').split(';').forEach(function (x) {
      var q = x.split(',');
      if (q.length === 2) seq.push([+q[0], +q[1]]);
    });
    tiles.forEach(function (t, k) { t.i = k; });
    return { tiles: tiles, seq: seq, maxH: maxH };
  }
  /* 模板一共多少张牌（= 各垛高度之和） */
  function ccTplTiles(pl) {
    var n = 0;
    String((pl && pl.c) || '').split(';').forEach(function (sp) { var a = sp.split(','); n += (+a[2] || 0); });
    return n;
  }

  function ccMaxLv() {
    var mx = (S && S.ccMax) | 0;
    if (mx < 1) mx = 1;
    if (mx > CC_LEVELS.length) mx = CC_LEVELS.length;
    return mx;
  }
  function ccCurLv() {
    var n = (S && S.ccLv) | 0;
    if (n < 1) n = 1;
    if (n > CC_LEVELS.length) n = CC_LEVELS.length;
    if (n > ccMaxLv()) n = ccMaxLv();
    return CC_LEVELS[n - 1];
  }

  function ccBuild(lvN) {
    var lv = lvN ? CC_LEVELS[Math.max(1, Math.min(CC_LEVELS.length, lvN | 0)) - 1] : ccCurLv();
    var pool = CC_POOL[lv.key] || [];
    var tpl = pool.length ? pool[(Math.random() * pool.length) | 0] : { c: '', q: '' };
    var dec = ccDecodeTpl(tpl, lv.C, lv.R, Math.random() < 0.5, Math.random() < 0.5);
    var tiles = dec.tiles, seq = dec.seq, i, j;
    var need = (tiles.length / 2) | 0;
    var gp = ccPickPairs(need, +lv.trap || 0);
    var names = gp.pairs.slice(0, need);
    for (i = names.length - 1; i > 0; i--) {
      j = (Math.random() * (i + 1)) | 0;
      var tp = names[i]; names[i] = names[j]; names[j] = tp;
    }
    /* 把搭档对随机发到几何解法序列的每一步上：对子位置随机、不挨着放 */
    for (i = 0; i < need; i++) {
      var pr = names[i], st = seq[i % (seq.length || 1)] || [0, 1];
      var a = tiles[st[0]], b = tiles[st[1]];
      if (!a || !b || a === b) continue;
      if (Math.random() < 0.5) { a.n = pr.a; b.n = pr.b; } else { a.n = pr.b; b.n = pr.a; }
    }
    var tableNames = tiles.map(function (t) { return t.n; });
    return {
      W: lv.C, H: lv.R, LW: lv.C * 2, LH: lv.R * 2,
      lv: lv.n, lvName: lv.name, lvKey: lv.key, layers: lv.layers, trap: +lv.trap || 0,
      pairs: need, need: need, left: tiles.length, tiles: tiles, tilesN: tiles.length,
      tableNames: tableNames, order: names,
      sel: -1, lock: false, phase: 'play', links: 0, day: absDay(),
      say: '', log: [], picks: gp.picks, tries: 0, award: null, lie: [], why: '',
      hint: lv.hint, shove: lv.shove, hintPair: null, unlocked: null, autoShuf: 0, seq: seq
    };
  }
  function ccNew() { CC = ccBuild(); if (root) render(); return CC; }

  /* 换关：只能换已开的；对到一半不让换（免得借换关躲散桌）；刚码好没动过或已结束的可以换 */
  function ccSetLevel(n) {
    n = +n | 0;
    if (n < 1 || n > CC_LEVELS.length) return false;
    if (n > ccMaxLv()) { toast('第 ' + n + ' 关还没开——先把第 ' + ccMaxLv() + ' 关清盘'); return false; }
    if (CC && CC.phase === 'play' && CC.links > 0) { toast('这一桌对到一半了——打完或收手再换关'); return false; }
    S.ccLv = n; if (!(S.ccMax >= n)) S.ccMax = n;
    persist();
    CC = ccBuild(n);
    if (root) render();
    return true;
  }
  /* 下一关（已开的情况下） */
  function ccNext() {
    var cur = CC ? CC.lv : ccCurLv().n;
    var nx = cur + 1;
    if (nx <= ccMaxLv() && nx <= CC_LEVELS.length) {
      S.ccLv = nx; persist();
      CC = ccBuild(nx);
    } else {
      CC = ccBuild();
    }
    if (root) render();
    return CC;
  }

  /* 两张牌有没有叠上（同一层不会；只可能上层压下层） */
  function ccOverlap(a, b) {
    return a.ox <= b.ox + 1 && b.ox <= a.ox + 1 && a.oy <= b.oy + 1 && b.oy <= a.oy + 1;
  }
  /* 这张牌是不是被上层压着（压着就露不出来、点不动） */
  function ccCovered(cc, t) {
    if (!cc || !t || t.gone) return false;
    for (var i = 0; i < cc.tiles.length; i++) {
      var u = cc.tiles[i];
      if (u.gone || u === t || u.l <= t.l) continue;
      if (ccOverlap(t, u)) return true;
    }
    return false;
  }
  function ccFree(cc, t) { return !!t && !t.gone && !ccCovered(cc, t); }
  /* 细格（半格）占用：给路径用 */
  function ccBusy(cc, fx, fy) {
    if (!cc) return true;
    if (fx < -1 || fx > cc.LW || fy < -1 || fy > cc.LH) return true;
    for (var i = 0; i < cc.tiles.length; i++) {
      var u = cc.tiles[i];
      if (u.gone) continue;
      if (fx >= u.ox && fx <= u.ox + 1 && fy >= u.oy && fy <= u.oy + 1) return true;
    }
    return false;
  }

  /* 路径：按半格细算，从 A 的牌格走到 B 的牌格，最多拐两下（外圈留一格可绕）；
     别的牌（不管哪层）都挡路，A、B 自己的牌格放行。返回经过的细格坐标列表，或 null。 */
  function ccFindCells(cc, ta, tb) {
    if (!cc || !ta || !tb || ta === tb || ta.gone || tb.gone) return null;
    var X0 = -1, Y0 = -1, X1 = cc.LW, Y1 = cc.LH;
    var W = X1 - X0 + 1, H = Y1 - Y0 + 1;
    var blk = new Uint8Array(W * H), i, dx, dy;
    for (i = 0; i < cc.tiles.length; i++) {
      var u = cc.tiles[i];
      if (u.gone || u === ta || u === tb) continue;
      for (dx = 0; dx <= 1; dx++) for (dy = 0; dy <= 1; dy++) {
        var ux = u.ox + dx - X0, uy = u.oy + dy - Y0;
        if (ux >= 0 && ux < W && uy >= 0 && uy < H) blk[uy * W + ux] = 1;
      }
    }
    /* B 自己的牌格放行：底下垫着的低层牌不算挡 B 的道 */
    for (dx = 0; dx <= 1; dx++) for (dy = 0; dy <= 1; dy++) {
      var bx0 = tb.ox + dx - X0, by0 = tb.oy + dy - Y0;
      if (bx0 >= 0 && bx0 < W && by0 >= 0 && by0 < H) blk[by0 * W + bx0] = 0;
    }
    var inA = function (x, y) { return (x === ta.ox || x === ta.ox + 1) && (y === ta.oy || y === ta.oy + 1); };
    var DX = [0, 0, -1, 1], DY = [-1, 1, 0, 0];
    var dist = new Int8Array(W * H * 4); for (i = 0; i < dist.length; i++) dist[i] = 9;
    var prev = new Int32Array(W * H * 4);
    var q = [], qh = 0, s;
    var ax, ay, d;
    for (dx = 0; dx <= 1; dx++) for (dy = 0; dy <= 1; dy++) {
      ax = ta.ox + dx; ay = ta.oy + dy;
      for (d = 0; d < 4; d++) {
        var nx = ax + DX[d], ny = ay + DY[d];
        var ix = nx - X0, iy = ny - Y0;
        if (ix < 0 || ix >= W || iy < 0 || iy >= H) continue;
        if (blk[iy * W + ix] || inA(nx, ny)) continue;
        var st = ((iy * W + ix) << 2) | d;
        if (dist[st] > 0) { dist[st] = 0; prev[st] = -1; q.push(st); }
      }
    }
    while (qh < q.length) {
      s = q[qh++];
      var cell = s >> 2, d0 = s & 3;
      var cx = cell % W + X0, cy = ((cell / W) | 0) + Y0;
      var t0 = dist[s];
      for (d = 0; d < 4; d++) {
        var nx2 = cx + DX[d], ny2 = cy + DY[d];
        var ix2 = nx2 - X0, iy2 = ny2 - Y0;
        if (ix2 < 0 || ix2 >= W || iy2 < 0 || iy2 >= H) continue;
        if (blk[iy2 * W + ix2] || inA(nx2, ny2)) continue;
        var nt = t0 + (d === d0 ? 0 : 1);
        if (nt > 2) continue;
        var ns = ((iy2 * W + ix2) << 2) | d;
        if (nt < dist[ns]) {
          dist[ns] = nt; prev[ns] = s;
          if (d === d0) q.splice(qh, 0, ns); else q.push(ns);
        }
      }
    }
    var best = -1, bestT = 9;
    for (dx = 0; dx <= 1; dx++) for (dy = 0; dy <= 1; dy++) {
      var bx = tb.ox + dx - X0, by = tb.oy + dy - Y0;
      if (bx < 0 || bx >= W || by < 0 || by >= H) continue;
      for (d = 0; d < 4; d++) {
        var ss = ((by * W + bx) << 2) | d;
        if (dist[ss] < bestT) { bestT = dist[ss]; best = ss; }
      }
    }
    if (best < 0 || bestT > 2) return null;
    var cells = [];
    s = best;
    while (s >= 0) {
      var c2 = s >> 2, d2 = s & 3;
      var x2 = c2 % W + X0, y2 = ((c2 / W) | 0) + Y0;
      cells.push([x2, y2]);
      var p = prev[s];
      if (p === -1) {
        cells.push([x2 - DX[d2], y2 - DY[d2]]);
        break;
      }
      s = p;
    }
    cells.reverse();
    return cells;
  }
  /* 调试/校验：传两张牌的 id */
  function ccFind(cc, ia, ib) {
    if (!cc) return null;
    return ccFindCells(cc, cc.tiles[+ia], cc.tiles[+ib]);
  }

  function ccMovePick(cc, needLegal) {
    var fr = [], i, j;
    for (i = 0; i < cc.tiles.length; i++) {
      var t = cc.tiles[i];
      if (!t.gone && !ccCovered(cc, t)) fr.push(t);
    }
    for (i = 0; i < fr.length; i++) {
      for (j = i + 1; j < fr.length; j++) {
        if (needLegal && !legal(fr[i].n, fr[j].n)) continue;
        if (ccFindCells(cc, fr[i], fr[j])) return [fr[i], fr[j]];
      }
    }
    return null;
  }
  /* 点醒用：挑一对拆掉以后剩下的名字还凑得成对的（不会把人晾死）；
     实在没有就退回普通可选对 */
  function ccSafePick(cc) {
    var fr = [], i, j, k;
    for (i = 0; i < cc.tiles.length; i++) {
      var t = cc.tiles[i];
      if (!t.gone && !ccCovered(cc, t)) fr.push(t);
    }
    var fallback = null, rest;
    for (i = 0; i < fr.length; i++) {
      for (j = i + 1; j < fr.length; j++) {
        if (!legal(fr[i].n, fr[j].n)) continue;
        if (!ccFindCells(cc, fr[i], fr[j])) continue;
        if (!fallback) fallback = [fr[i], fr[j]];
        rest = [];
        for (k = 0; k < cc.tiles.length; k++) {
          var u = cc.tiles[k];
          if (!u.gone && u !== fr[i] && u !== fr[j]) rest.push(u.n);
        }
        if (!rest.length || ccPairNames(rest)) return [fr[i], fr[j]];
      }
    }
    return fallback;
  }
  function ccAnyMove(cc) { return !!ccMovePick(cc, true); }
  function ccGeomMove(cc) { return !!ccMovePick(cc, false); }

  /* 牌面走死时自动重洗：位置不动，只把名字重新发一遍——
     只要还有两个露出来且连得上的位置，就保证能摆出一对真搭档在那儿。 */
  function ccShuffleNames(cc) {
    if (!cc) return false;
    var live = [], fre = [], i, j;
    for (i = 0; i < cc.tiles.length; i++) if (!cc.tiles[i].gone) live.push(cc.tiles[i]);
    if (live.length < 2) return false;
    for (i = 0; i < live.length; i++) if (!ccCovered(cc, live[i])) fre.push(live[i]);
    var pa = null, pb = null;
    for (i = 0; i < fre.length && !pa; i++) {
      for (j = i + 1; j < fre.length; j++) {
        if (ccFindCells(cc, fre[i], fre[j])) { pa = fre[i]; pb = fre[j]; break; }
      }
    }
    if (!pa) return false;
    var names = [], k;
    for (i = 0; i < live.length; i++) names.push(live[i].n);
    var ia = -1, ib = -1;
    for (i = 0; i < names.length && ia < 0; i++) {
      for (j = i + 1; j < names.length; j++) {
        if (legal(names[i], names[j])) { ia = i; ib = j; break; }
      }
    }
    if (ia < 0) return false;
    var na = names[ia], nb = names[ib], rest = [];
    for (k = 0; k < names.length; k++) if (k !== ia && k !== ib) rest.push(names[k]);
    for (k = rest.length - 1; k > 0; k--) {
      var r = (Math.random() * (k + 1)) | 0, tmp = rest[k]; rest[k] = rest[r]; rest[r] = tmp;
    }
    var others = [];
    for (i = 0; i < live.length; i++) if (live[i] !== pa && live[i] !== pb) others.push(live[i]);
    pa.n = na; pb.n = nb;
    for (i = 0; i < others.length; i++) others[i].n = rest[i];
    cc.sel = -1; cc.hintPair = null;
    return true;
  }
  function ccDealShuffle(cc) { return ccShuffleNames(cc); }

  /* 把一副牌面（多重集）拆回若干对真搭档；给重排用。牌面多重集原本就是若干完整对，必有拆法。 */
  function ccPairNames(names) {
    var cnt = {}, i;
    for (i = 0; i < names.length; i++) cnt[names[i]] = (cnt[names[i]] || 0) + 1;
    var keys = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a] || (a < b ? -1 : 1); });
    var out = [], steps = 0;
    function rec() {
      if (++steps > 60000) return false;
      var n = null;
      for (var k = 0; k < keys.length; k++) if (cnt[keys[k]] > 0) { n = keys[k]; break; }
      if (!n) return true;
      cnt[n]--;
      var ps = (D[n] && D[n].p) || [];
      for (var j = 0; j < ps.length; j++) {
        var p = ps[j];
        if (cnt[p] > 0 && legal(n, p)) {
          cnt[p]--;
          if (rec()) { out.push({ a: n, b: p }); return true; }
          cnt[p]++;
        }
      }
      cnt[n]++;
      return false;
    }
    return rec() ? out : null;
  }

  /* 重排：把剩下的牌按当前关的模板池重新码成一套可解摆法（位置全换、牌面还是那些牌），
     扣一次重排次数。剩下的张数 k 不一定等于模板张数：从模板解法里随机留 k/2 步——
     只删步骤不改顺序，几何解照样成立（删牌只会让路更好走）。 */
  function ccReshuffle(cc, why) {
    if (!cc || cc.phase !== 'play') return false;
    var live = [];
    cc.tiles.forEach(function (t) { if (!t.gone) live.push(t); });
    var k = live.length;
    if (k < 2 || k % 2) return false;
    var pairs = ccPairNames(live.map(function (t) { return t.n; }));
    if (!pairs || pairs.length * 2 !== k) return false;
    var lvDef = CC_LEVELS[Math.max(0, Math.min(CC_LEVELS.length - 1, (cc.lv || 1) - 1))];
    var pool = CC_POOL[lvDef.key] || [];
    var cands = pool.filter(function (pl) { return ccTplTiles(pl) >= k; });
    if (!cands.length) return false;
    var tpl = cands[(Math.random() * cands.length) | 0];
    var dec = ccDecodeTpl(tpl, lvDef.C, lvDef.R, Math.random() < 0.5, Math.random() < 0.5);
    var seq = dec.seq, m = pairs.length, i;
    if (seq.length < m || dec.tiles.length < k) return false;
    var idx = [];
    for (i = 0; i < seq.length; i++) idx.push(i);
    for (i = 0; i < m; i++) {
      var j = i + ((Math.random() * (idx.length - i)) | 0), tp = idx[i]; idx[i] = idx[j]; idx[j] = tp;
    }
    var keep = idx.slice(0, m).sort(function (a, b) { return a - b; });
    var used = {};
    keep.forEach(function (s) { used[seq[s][0]] = 1; used[seq[s][1]] = 1; });
    var map = {}, newTiles = [];
    for (i = 0; i < dec.tiles.length; i++) {
      if (!used[i]) continue;
      map[i] = newTiles.length;
      newTiles.push({ l: dec.tiles[i].l, ox: dec.tiles[i].ox, oy: dec.tiles[i].oy, n: '', i: newTiles.length, gone: false });
    }
    if (newTiles.length !== k) return false;
    for (i = m - 1; i > 0; i--) {
      j = (Math.random() * (i + 1)) | 0; tp = pairs[i]; pairs[i] = pairs[j]; pairs[j] = tp;
    }
    keep.forEach(function (s, t) {
      var q = seq[s], a = newTiles[map[q[0]]], b = newTiles[map[q[1]]], pr = pairs[t];
      if (!a || !b) return;
      if (Math.random() < 0.5) { a.n = pr.a; b.n = pr.b; } else { a.n = pr.b; b.n = pr.a; }
    });
    cc.tiles = newTiles;
    cc.left = newTiles.length;
    cc.sel = -1; cc.lock = false; cc.hintPair = null;
    cc.shove = Math.max(0, (cc.shove || 0) - 1);
    cc.say = (why || '') + '重排一桌：剩下 ' + k + ' 张重新码过（位置全换，牌面还是这些）';
    cc.log.unshift({ t: 'shuffle', x: '重排：剩 ' + k + ' 张重新码过' + (why ? '（' + why + '）' : '') });
    return true;
  }

  /* 剩下的牌面还能不能拆成一对对真搭档（错配走死后就拆不出来了） */
  function ccMatchable(cc) {
    if (!cc) return false;
    var names = [];
    cc.tiles.forEach(function (t) { if (!t.gone) names.push(t.n); });
    return !!ccPairNames(names);
  }
  /* 刚对完一对之后：还有得走就继续；牌面错配配不齐 = 错配走死；牌面走死先自动洗牌（只换牌面，
     每桌一次）；没得换再吃一次重排；重排用完还无解才真正走死散桌 */
  function ccNoMove(cc) {
    if (!cc || cc.phase !== 'play') return 'ok';
    if (ccAnyMove(cc)) return 'ok';
    if (!ccMatchable(cc)) {
      ccLose('错配走死：搭错了人，剩下的 ' + cc.left + ' 张凑不成对了');
      return 'lose';
    }
    if (!cc.autoShuf && ccShuffleNames(cc)) {
      cc.autoShuf = 1;
      cc.log.unshift({ t: 'shuffle', x: '牌面走死，自动洗牌（只换牌面，位置不动）' });
      cc.say += '　牌面走死，自动洗牌';
      return 'shuf';
    }
    if (cc.shove > 0 && ccReshuffle(cc, '走死了，')) {
      cc.say += '　救场重排（还 ' + cc.shove + ' 次）';
      return 'shuf';
    }
    ccLose('牌面走死：露出来的牌没有可连的路了');
    return 'lose';
  }

  /* ---------- 裂穴风险：散桌之后 ----------
     散桌时桌上班子里的对子随机至多 LIE_MAX 对「闹裂穴」：LIE_N 夜内不能同上台，对活凉一层。
     说和的路：清盘一桌（全班子）、给其中一人添份子、或熬过这几夜。 */
  function lieActive(k) {
    var v = S && S.lie && S.lie[k];
    return v != null && (absDay() - v) < LIE_N;
  }
  function lieOn(a, b) {
    if (!a || !b) return false;
    return !!(S && S.lie && S.lie[pairKey(a, b)] != null && lieActive(pairKey(a, b)));
  }
  function lieLeft(a, b) {
    if (!a || !b) return 0;
    var k = pairKey(a, b), v = S && S.lie && S.lie[k];
    if (v == null) return 0;
    var l = LIE_N - (absDay() - v);
    return l > 0 ? l : 0;
  }
  function activeLiePairs() {
    var out = [];
    if (!S || !S.lie) return out;
    Object.keys(S.lie).forEach(function (k) {
      if (!lieActive(k)) return;
      var p = k.split('|');
      if (p.length !== 2) return;
      if (!ccInRoster(p[0]) || !ccInRoster(p[1]) || !legal(p[0], p[1])) return;
      out.push({ a: p[0], b: p[1], k: k, left: lieLeft(p[0], p[1]) });
    });
    out.sort(function (x, y) { return y.left - x.left || (x.a < y.a ? -1 : 1); });
    return out;
  }
  function liePartners(n) {
    if (!n || !D[n]) return [];
    return (D[n].p || []).filter(function (p) { return !!D[p] && lieOn(n, p); });
  }
  function healLieWith(n) {
    if (!n || !S || !S.lie) return [];
    var out = [];
    Object.keys(S.lie).forEach(function (k) {
      var p = k.split('|');
      if (p[0] !== n && p[1] !== n) return;
      if (lieActive(k)) out.push(p[0] === n ? p[1] : p[0]);
      delete S.lie[k];
    });
    return out;
  }

  /* 桌上（这局牌里）的班子真搭档对，去重 */
  function ccRosterPairsOnTable(cc) {
    var out = [], seen = {};
    ((cc && cc.order) || []).forEach(function (p) {
      if (!p || !ccInRoster(p.a) || !ccInRoster(p.b) || !legal(p.a, p.b)) return;
      var k = pairKey(p.a, p.b);
      if (seen[k]) return;
      seen[k] = 1;
      out.push({ a: p.a, b: p.b, k: k });
    });
    return out;
  }

  /* 清盘才结算：一次性把这一桌的奖励发下去（不落洋、不落杵） */
  function ccWinAward(cc) {
    var day = absDay(), tags = [];
    var out = { tags: tags, dui: [], fresh: [], calm: [], healed: [], any: false, mt: 1 };
    if (!S.dui) S.dui = {};
    if (!S.duiDay) S.duiDay = {};
    if (!S.duiWho) S.duiWho = {};
    if (!S.lie) S.lie = {};
    var ps = ccRosterPairsOnTable(cc), i, pairsUp = 0, capped = 0, freshN = 0;
    ps.forEach(function (p) {
      var k = p.k, before = S.dui[k] || 0;
      if (before >= DUI_MAX) { capped++; }
      else if ((S.duiDay[k] || 0) !== day) {
        S.dui[k] = before + 1;
        S.duiDay[k] = day;
        pairsUp++;
        out.dui.push(p.a + '·' + p.b);
      }
      if (S.fresh && (S.fresh[k] || 0) > FRESH_WARM) {
        S.fresh[k] = FRESH_WARM;
        freshN++;
        out.fresh.push(p.a + '·' + p.b);
      }
    });
    var seenP = {};
    (cc.tableNames || (cc.tiles || []).map(function (t) { return t.n; })).forEach(function (n) {
      if (!ccInRoster(n) || seenP[n]) return;
      seenP[n] = 1;
      if (renOf(n) > -1) return;
      if ((S.duiWho[n] || 0) === day) return;
      var before = renOf(n), wasRef = isRefuse(n);
      addRen(n, 1, 0, '');
      S.duiWho[n] = day;
      stat('duiCalm');
      out.calm.push({ n: n, before: before, after: renOf(n), wasRef: wasRef });
    });
    var wasLie = activeLiePairs();
    if (wasLie.length) {
      wasLie.forEach(function (x) { out.healed.push(x.a + '·' + x.b); });
      S.lie = {};
    }
    S.mt = day;
    if (pairsUp) tags.push({ k: 'craft', x: '对活 +1 层：' + pairsUp + ' 对（台上发挥每层 +' + DUI_BONUS + '，最多 ' + DUI_MAX + ' 层）' });
    else if (capped) tags.push({ k: 'craft', x: '桌上的对子对活都已满 ' + DUI_MAX + ' 层' });
    if (freshN) tags.push({ k: 'fresh', x: '解腻：' + freshN + ' 对压回 ' + FRESH_WARM + ' 夜' });
    if (out.calm.length) {
      tags.push({ k: 'calm', x: '拢心：' + out.calm.map(function (c) {
        return c.n + ' ' + RENNAME[c.before + 2] + '→' + RENNAME[c.after + 2];
      }).join('、') });
    }
    if (out.healed.length) tags.push({ k: 'lie', x: '说和裂穴：' + out.healed.join('、') });
    tags.push({ k: 'mt', x: '满堂对活：下一场开锣整台五场发挥 +' + MT_BONUS });
    out.any = !!(pairsUp || freshN || out.calm.length || out.healed.length);
    return out;
  }

  function ccWin() {
    var cc = CC;
    if (!cc || cc.phase !== 'play') return;
    cc.phase = 'win'; cc.left = 0; cc.hintPair = null;
    if (!(S.ccMax >= 1)) S.ccMax = 1;
    var nxt = cc.lv + 1;
    if (nxt <= CC_LEVELS.length && S.ccMax < nxt) { S.ccMax = nxt; cc.unlocked = CC_LEVELS[nxt - 1]; }
    else cc.unlocked = null;
    var aw = ccWinAward(cc);
    cc.award = aw;
    stat('duiClear');
    cc.say = '第 ' + cc.lv + ' 关「' + cc.lvName + '」清盘！整桌 ' + cc.tilesN + ' 张全对完了' + (aw.any ? '——奖励已入账' : '——今夜的份已领过');
    cc.log.unshift({ t: 'clear', x: '清盘！第 ' + cc.lv + ' 关「' + cc.lvName + '」整桌 ' + cc.tilesN + ' 张全对完', aw: aw.tags });
    persist();
  }
  function ccLose(why) {
    var cc = CC;
    if (!cc || cc.phase !== 'play') return;
    cc.phase = 'lose'; cc.why = why || '没收完'; cc.hintPair = null;
    var day = absDay();
    var pool = ccRosterPairsOnTable(cc).filter(function (p) { return !lieActive(p.k); });
    for (var i = pool.length - 1; i > 0; i--) {
      var j = (Math.random() * (i + 1)) | 0, tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    var pick = pool.slice(0, LIE_MAX), rows = [];
    if (!S.lie) S.lie = {};
    pick.forEach(function (p) {
      S.lie[p.k] = day;
      var before = (S.dui && S.dui[p.k]) || 0;
      if (before > 0) S.dui[p.k] = before - 1;
      rows.push({ a: p.a, b: p.b, k: p.k, lost: before > 0 ? 1 : 0 });
    });
    cc.lie = rows;
    var tags = [];
    if (rows.length) {
      tags.push({
        k: 'lie',
        x: '裂穴：' + rows.map(function (r) { return r.a + '·' + r.b; }).join('、')
          + '（' + LIE_N + ' 夜内不能同上台' + (rows.some(function (r) { return r.lost; }) ? '，对活凉一层' : '') + '）'
      });
    } else {
      tags.push({ k: 'lie', x: '桌上没有班子里的对子，没人闹裂穴' });
    }
    cc.say = '第 ' + cc.lv + ' 关散桌了：' + (why || '没收完') + '——' + tags[0].x;
    cc.log.unshift({ t: 'lose', x: '散桌：第 ' + cc.lv + ' 关「' + cc.lvName + '」——' + (why || '没收完'), aw: tags });
    stat('duiFail');
    purgeLineup();
    persist();
  }
  function ccGiveUp() {
    var cc = CC;
    if (!cc || cc.phase !== 'play') return;
    ccLose('收手认栽，没对完');
    if (root) render();
  }

  /* ---------- 点醒 / 重排 ---------- */
  function ccHintClick() {
    var cc = CC;
    if (!cc || cc.phase !== 'play' || cc.lock) return false;
    if (cc.hint <= 0) { toast('这一桌的点醒用完了'); return false; }
    if (!ccAnyMove(cc)) {
      var r = ccNoMove(cc);
      if (r === 'lose') { if (root) render(); return false; }
      if (r === 'shuf' && root) render();
    }
    var mv = ccSafePick(cc);
    if (!mv) { toast('眼下没有能连的真搭档——重排一次试试'); return false; }
    cc.hint = Math.max(0, cc.hint - 1);
    cc.hintPair = [mv[0].i, mv[1].i];
    cc.sel = mv[0].i;
    cc.say = '点醒：' + mv[0].n + ' · ' + mv[1].n + '——就在这儿，路也给你描出来了（还剩 ' + cc.hint + ' 次）';
    if (root) render();
    var cells = ccFindCells(cc, mv[0], mv[1]);
    var pts = cells && ccPathPx(cc, cells, mv[0], mv[1]);
    if (pts) ccShowPath(pts);
    return true;
  }
  function ccShoveClick() {
    var cc = CC;
    if (!cc || cc.phase !== 'play' || cc.lock) return false;
    if (cc.shove <= 0) { toast('这一桌的重排用完了'); return false; }
    var oc = cc.shove;
    if (!ccReshuffle(cc, '主动')) {
      cc.shove = oc;
      toast(ccMatchable(cc) ? '这会儿重排不了' : '牌面错配已经凑不成对了——重排也救不回来');
      return false;
    }
    cc.say = '主动重排：剩下 ' + cc.left + ' 张重新码过（位置全换，还 ' + cc.shove + ' 次）';
    if (root) render();
    return true;
  }

  /* ---------- 路径画在牌桌上 ---------- */
  function ccPathPx(cc, cells, ta, tb) {
    var wrap = el('p2ccWrap'), board = el('p2ccBoard');
    if (!wrap || !board || !cells) return null;
    var wr = wrap.getBoundingClientRect(), br = board.getBoundingClientRect();
    var cw = br.width / cc.LW, ch = br.height / cc.LH;
    var ox = br.left - wr.left, oy = br.top - wr.top;
    var map = function (fx, fy) {
      var x = ox + (fx + 0.5) * cw, y = oy + (fy + 0.5) * ch;
      x = Math.max(ox - 6, Math.min(ox + br.width + 6, x));
      y = Math.max(oy - 6, Math.min(oy + br.height + 6, y));
      return [Math.round(x), Math.round(y)];
    };
    var pts = [[Math.round(ox + (ta.ox + 1) * cw), Math.round(oy + (ta.oy + 1) * ch)]];
    cells.forEach(function (c) {
      var q = map(c[0], c[1]);
      var last = pts[pts.length - 1];
      if (Math.abs(q[0] - last[0]) + Math.abs(q[1] - last[1]) > 0.5) pts.push(q);
    });
    pts.push([Math.round(ox + (tb.ox + 1) * cw), Math.round(oy + (tb.oy + 1) * ch)]);
    return pts;
  }
  function ccShowPath(pts) {
    var wrap = el('p2ccWrap'), svg = el('p2ccPath');
    if (!wrap || !svg || !pts || !pts.length) return;
    svg.setAttribute('viewBox', '0 0 ' + wrap.clientWidth + ' ' + wrap.clientHeight);
    var line = pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' ');
    svg.innerHTML = '<polyline points="' + line + '"></polyline>'
      + '<circle cx="' + pts[0][0] + '" cy="' + pts[0][1] + '" r="4"></circle>'
      + '<circle cx="' + pts[pts.length - 1][0] + '" cy="' + pts[pts.length - 1][1] + '" r="4"></circle>';
    setTimeout(function () { if (svg) svg.innerHTML = ''; }, 900);
  }
  function ccMark(ia, ib) {
    [ia, ib].forEach(function (i) {
      var b = document.querySelector('#p2ccBoard [data-cc="' + i + '"]');
      if (b) b.classList.add('pop');
    });
  }

  function ccTap(v) {
    var cc = CC;
    if (!cc || cc.lock || cc.phase !== 'play') return;
    var i = +v, t = cc.tiles[i];
    if (!t || t.gone || ccCovered(cc, t)) return;
    cc.hintPair = null;
    if (cc.sel === i) { cc.sel = -1; if (root) render(); return; }
    if (cc.sel < 0 || !cc.tiles[cc.sel] || cc.tiles[cc.sel].gone) {
      cc.sel = i;
      var dup = 0, kk;
      for (kk = 0; kk < cc.tiles.length; kk++) { var uu = cc.tiles[kk]; if (!uu.gone && uu.n === t.n) dup++; }
      cc.say = '选中「' + t.n + '」——再点他真搭过的那一位'
        + (dup > 1 ? '（台上还有一张「' + t.n + '」：他搭过不止一位，看准了再搭）' : '');
      if (root) render();
      return;
    }
    ccLink(cc.sel, i);
  }
  function ccLink(ci, cj) {
    var cc = CC;
    if (!cc || cc.lock || cc.phase !== 'play') return false;
    var ta = cc.tiles[+ci], tb = cc.tiles[+cj];
    if (!ta || !tb || ta === tb || ta.gone || tb.gone) return false;
    if (ccCovered(cc, ta) || ccCovered(cc, tb)) return false;
    cc.hintPair = null;
    if (!legal(ta.n, tb.n)) {
      cc.sel = tb.i;
      cc.say = '「' + ta.n + '」跟「' + tb.n + '」没搭过——换一张对';
      if (root) render();
      return false;
    }
    var cells = ccFindCells(cc, ta, tb);
    if (!cells) {
      cc.sel = tb.i;
      cc.say = '路被挡住了：先把挡道的对走（场子外头那一圈也能绕）';
      if (root) render();
      return false;
    }
    var pts = ccPathPx(cc, cells, ta, tb);
    cc.sel = -1; cc.lock = true;
    cc.say = '对上了：' + ta.n + ' · ' + tb.n;
    ccMark(ta.i, tb.i);
    ccShowPath(pts);
    setTimeout(function () {
      if (CC !== cc) return;
      ta.gone = true; tb.gone = true;
      cc.left -= 2; cc.links++;
      stat('dui');
      cc.log.unshift({ t: 'link', x: '对上了：' + ta.n + ' · ' + tb.n });
      cc.say = '对上了：' + ta.n + ' · ' + tb.n + '　剩 ' + cc.left + '/' + cc.tilesN + ' 张';
      if (cc.left <= 0) {
        ccWin();
        cc.lock = false;
        if (root) render();
        return;
      }
      ccNoMove(cc);
      cc.lock = false;
      if (root) render();
    }, 260);
    return true;
  }

  function ccClick(v) {
    if (v === 'new') {
      if (!CC || CC.phase !== 'play') { CC = ccBuild(); if (root) render(); }
      return;
    }
    if (v === 'next') { ccNext(); return; }
    if (v === 'hint') { ccHintClick(); return; }
    if (v === 'shove') { ccShoveClick(); return; }
    if (typeof v === 'string' && v.indexOf('lv:') === 0) { ccSetLevel(+v.slice(3)); return; }
    if (v === 'bill') { G.tab = 'bill'; if (root) render(); return; }
    if (v === 'giveup') {
      if (CC && CC.phase === 'play') {
        askYes('收手认栽？<br><br>这桌还没对完：散桌<b>没有奖励</b>，桌上的班子对子还有<b>裂穴风险</b>——'
          + '至多 ' + LIE_MAX + ' 对闹裂穴，' + LIE_N + ' 夜内不能同上台。', '收 手', function () { ccGiveUp(); });
      }
      return;
    }
    ccTap(v);
  }

  function ccStats() {
    var rs = roster(), act = [], stale = 0, sulk = [], seenStale = {};
    Object.keys(S.dui || {}).forEach(function (k) {
      if (!(S.dui[k] > 0)) return;
      var p = k.split('|');
      if (p.length !== 2 || !ccInRoster(p[0]) || !ccInRoster(p[1]) || !legal(p[0], p[1])) return;
      act.push({ a: p[0], b: p[1], lv: S.dui[k] });
    });
    act.sort(function (x, y) { return y.lv - x.lv || (x.a < y.a ? -1 : 1); });
    rs.forEach(function (n) {
      if (isGone(n) || isFired(n)) return;
      if (renOf(n) <= -2) sulk.push(n);
      var ps = (D[n] && D[n].p) || [];
      for (var i = 0; i < ps.length; i++) {
        var p = ps[i];
        if (p === n || !ccInRoster(p) || !legal(n, p)) continue;
        var k = pairKey(n, p);
        if (seenStale[k]) continue;
        seenStale[k] = 1;
        if (S.fresh && (S.fresh[k] || 0) > FRESH_WARM) stale++;
      }
    });
    return { act: act, stale: stale, sulk: sulk, lie: activeLiePairs() };
  }

  function ccHintText(cc) {
    return '<b>第 ' + cc.lv + ' 关「' + esc(cc.lvName) + '」</b>：' + cc.layers + ' 层叠垛、<b>' + cc.tilesN + ' 张</b>（' + cc.need + ' 对）'
      + '；<b>牌都扣着</b>，只露每垛顶上那一张，拆掉一张才翻出下面一张。点两张露出且<b>真搭过的人</b>，路得空着（最多拐两下、可绕场外）。'
      + (cc.trap > 0 ? '<b>本关有错配陷阱</b>：同一位角儿可能有不止一张牌、搭过不止一个人——搭错人会把别人晾成单张，牌面就凑不成对了。' : '')
      + '<b>整桌对完才结算</b>；中途收手或走死 = 散桌，桌上对子有<b>裂穴风险</b>。';
  }
  function ccLvStrip(cc) {
    var mx = ccMaxLv(), h = '<div class="p2-cc-lvs">';
    CC_LEVELS.forEach(function (L) {
      var locked = L.n > mx, cur = L.n === cc.lv;
      h += '<button type="button" class="p2-cc-lv' + (cur ? ' cur' : '') + (locked ? ' lock' : '') + '"'
        + ' data-cc="lv:' + L.n + '"' + (locked ? ' disabled' : '') + '>'
        + '<b>' + L.n + '</b>' + esc(L.name) + (locked ? '<i>锁</i>' : '') + '</button>';
    });
    return h + '</div>';
  }

  function vDui() {
    if (!S.dui) S.dui = {};
    if (!S.duiDay) S.duiDay = {};
    if (!S.duiWho) S.duiWho = {};
    if (!S.lie) S.lie = {};
    if (!CC) CC = ccBuild();
    var cc = CC, st = ccStats(), i;
    var lv = CC_LEVELS[Math.max(0, Math.min(CC_LEVELS.length - 1, (cc.lv || 1) - 1))] || CC_LEVELS[0];
    var phaseTxt = cc.phase === 'win' ? '已清盘' : cc.phase === 'lose' ? '已散桌' : ('第 ' + S.day + ' 夜');
    var dead = cc.phase !== 'play';
    var h = '<div class="p2-cap"><h4>后 台 对 活</h4><span>第 ' + cc.lv + ' 关「' + esc(cc.lvName) + '」· ' + cc.layers + ' 层 · ' + phaseTxt + ' · 剩 ' + cc.left + '/' + cc.tilesN + ' 张</span></div>'
      + '<div class="p2-notice p2-cc-hint">' + ccHintText(cc) + '</div>'
      + '<div class="p2-cc-stats">'
      + '<span>对活中 <b>' + st.act.length + '</b> 对</span>'
      + '<span>寒心 <b>' + st.sulk.length + '</b> 人</span>'
      + '<span>听腻 <b>' + st.stale + '</b> 对</span>'
      + '<span>裂穴 <b>' + st.lie.length + '</b> 对</span>'
      + '</div>'
      + ccLvStrip(cc)
      + '<div class="p2-cc-lvnote">' + esc(lv.note || '') + '</div>'
      + '<div class="p2-cc-tools">'
      + '<button type="button" data-cc="hint"' + (dead || cc.lock || cc.hint <= 0 ? ' disabled' : '') + '>点醒 <b>' + cc.hint + '</b></button>'
      + '<button type="button" data-cc="shove"' + (dead || cc.lock || cc.shove <= 0 ? ' disabled' : '') + '>重排 <b>' + cc.shove + '</b></button>'
      + '<span>点醒：亮一对能连的；重排：把剩下的位置全重码</span>'
      + '</div>';
    if (!roster().length) {
      h += '<div class="p2-notice">班子还空着：牌桌上眼下只有外请的搭档；抽到卡、班子有人之后，'
        + '自家的对子才会进这桌——清盘才长对活、拢人心。</div>';
    }
    var bw = (100 / cc.W).toFixed(4), bh = (100 / cc.H).toFixed(4);
    h += '<div class="p2-cc-wrap' + (cc.W >= 6 ? ' c6' : '') + '" id="p2ccWrap">'
      + '<div class="p2-cc-board" id="p2ccBoard" style="padding-top:' + (cc.H * 100 / cc.W).toFixed(2) + '%">';
    for (i = 0; i < cc.tiles.length; i++) {
      var t = cc.tiles[i];
      if (t.gone || ccCovered(cc, t)) continue; /* 叠垛：只画每垛露出的顶牌，底下的扣着不画 */
      var stk = 0, k;
      for (k = 0; k < cc.tiles.length; k++) {
        var u = cc.tiles[k];
        if (!u.gone && u.ox === t.ox && u.oy === t.oy) stk++;
      }
      var sel = cc.sel === t.i;
      var hp = !!(cc.hintPair && (cc.hintPair[0] === t.i || cc.hintPair[1] === t.i));
      h += '<button type="button" class="cc-cell l' + t.l + (stk > 1 ? ' st' + Math.min(8, stk) : '') + (sel ? ' sel' : '') + (hp ? ' hint' : '') + '"'
        + ' data-cc="' + t.i + '"'
        + ' aria-label="' + esc(t.n) + (stk > 1 ? '（这垛还有 ' + stk + ' 张）' : '') + '"'
        + ' style="left:' + (t.ox * 100 / cc.LW).toFixed(2) + '%;top:' + (t.oy * 100 / cc.LH).toFixed(2) + '%;'
        + 'width:' + bw + '%;height:' + bh + '%;'
        + 'z-index:' + (10 + t.l * 10 + (sel ? 6 : 0)) + '">'
        + '<span class="cc-tile' + ccTileCls(t.n) + '">' + esc(t.n) + '</span>'
        + (stk > 1 ? '<i class="cc-stk">×' + stk + '</i>' : '')
        + '</button>';
    }
    h += '</div><svg class="p2-cc-path" id="p2ccPath" aria-hidden="true"></svg>';
    var nxt = (cc.lv + 1 <= ccMaxLv() && cc.lv + 1 <= CC_LEVELS.length) ? CC_LEVELS[cc.lv] : null;
    if (cc.phase === 'win') {
      var aw = cc.award || { tags: [], any: false };
      var lines = aw.tags && aw.tags.length ? aw.tags.map(function (z) { return z.x; }) : [];
      if (!aw.any) lines.unshift('今夜的份已经领过——这一桌只算练手（满堂对活照留）');
      if (cc.unlocked) lines.unshift('过关：新开了第 ' + cc.unlocked.n + ' 关「' + cc.unlocked.name + '」');
      else if (nxt) lines.unshift('第 ' + (cc.lv + 1) + ' 关「' + nxt.name + '」已开');
      h += '<div class="p2-cc-done"><b>清 盘 ！</b><span>第 ' + cc.lv + ' 关「' + esc(cc.lvName) + '」· 一桌 ' + cc.tilesN + ' 张全对完 · 奖励结算</span>'
        + '<p>' + lines.map(esc).join('<br>') + '</p>'
        + (nxt ? '<button class="p2-go" data-cc="next" style="height:38px;font-size:13px;letter-spacing:2px">下 一 关 · ' + esc(nxt.name) + '</button>'
          : '<button class="p2-go" data-cc="new" style="height:40px;font-size:13px;letter-spacing:2px">再 码 一 桌</button>')
        + '</div>';
    } else if (cc.phase === 'lose') {
      var lieTxt = cc.lie && cc.lie.length
        ? '裂穴风险：' + cc.lie.map(function (x) { return esc(x.a) + '·' + esc(x.b); }).join('、')
          + '（' + LIE_N + ' 夜内不能同上台' + (cc.lie.some(function (x) { return x.lost; }) ? '，对活凉一层' : '') + '）'
          + '<br>下一桌清盘能把全班子说和；给其中一人添份子也能说和。'
        : '桌上没有班子里的对子，没人闹裂穴。';
      h += '<div class="p2-cc-done lose"><b>散 桌</b><span>第 ' + cc.lv + ' 关「' + esc(cc.lvName) + '」· ' + esc(cc.why || '没收完') + '</span>'
        + '<p>' + lieTxt + '</p>'
        + '<button class="p2-go" data-cc="new" style="height:40px;font-size:13px;letter-spacing:2px">再 码 一 桌</button></div>';
    }
    h += '</div>';
    h += '<div class="p2-cc-bar">' + esc(cc.say || (cc.phase === 'win' ? '这一桌对完了'
      : cc.phase === 'lose' ? '这一桌散了' : '点一张露出来的牌，再点他真搭过的另一半')) + '</div>';
    if (st.lie.length) {
      h += '<div class="p2-notice p2-cc-rift"><b>闹裂穴的</b>：' + st.lie.map(function (x) {
        return esc(x.a) + '·' + esc(x.b) + '（还 ' + x.left + ' 夜）';
      }).join('、') + '——不能同上台。清盘一桌全班子说和，或给任一方添份子说和。</div>';
    }
    if (st.act.length) {
      h += '<div class="p2-cc-sec"><b>对 活 中</b><span>台上发挥加成</span></div><div class="p2-cc-pairs">';
      st.act.slice(0, 12).forEach(function (x) {
        h += '<i>' + esc(x.a) + ' · ' + esc(x.b) + '<b>+' + (x.lv * DUI_BONUS) + '</b><em>×' + x.lv + '</em></i>';
      });
      h += '</div>';
    }
    if (st.sulk.length) {
      h += '<div class="p2-notice" style="margin-top:10px">寒了心的：<b>' + st.sulk.map(esc).join('、')
        + '</b>——清盘一桌就能把人拢回来（每人每夜一次）。</div>';
    }
    if (cc.log.length) {
      h += '<div class="p2-cc-sec"><b>今 夜 对 活 账</b><span>' + cc.log.length + ' 笔</span></div><div class="p2-cc-log">';
      cc.log.slice(0, 12).forEach(function (z) {
        h += '<div class="it ' + (z.t || '') + '"><b>' + esc(z.x) + '</b>'
          + (z.aw && z.aw.length ? z.aw.map(function (w) {
            return '<span class="aw ' + w.k + '">' + esc(w.x) + '</span>';
          }).join('') : '') + '</div>';
      });
      h += '</div>';
    }
    h += '<p class="p2-tip">每关的垛阵从模板池随机抽、随机镜像，再把真搭档对随机发到解法的位置上——'
      + '对子不挨着放，同一关每桌都不一样。牌都扣着，拆掉垛顶才翻出下面那张；'
      + '牌面错配凑不成对就是错配走死（重排也救不回来）；路走死先自动洗牌一次，再吃重排，重排用完仍无路才散桌。</p>';
    return h;
  }
  function footDui() {
    var c = CC || { left: 0, tilesN: 0, phase: 'play', lv: 1 };
    var total = c.tilesN || (c.tiles ? c.tiles.length : 0);
    var ended = c.phase && c.phase !== 'play';
    return '<div class="p2-forecast" style="margin-bottom:7px">'
      + '<span>第 <b>' + (c.lv || 1) + '</b> 关 · 剩 <b>' + c.left + '</b>/' + total + ' 张</span>'
      + '<span>' + (mtOn() ? '<b>满堂对活</b> 生效中' : '满堂对活 <b>未得</b>') + '</span></div>'
      + '<div class="p2-cc-foot">'
      + (ended
        ? '<button class="p2-buy" data-cc="new">再 码 一 桌</button>'
        : '<button class="p2-buy" data-cc="giveup">收 手 认 栽</button>')
      + '<button class="p2-go" data-cc="bill">回 戏 单</button></div>';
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
  function sheet(html, cb) {
    seqStop();
    var m = mask();
    m.classList.remove('p2-gmask');
    m.innerHTML = '<div class="p2-sheet">' + html + '</div>';
    m.classList.add('on');
    if (typeof cb === 'function') requestAnimationFrame(function () { try { cb(); } catch (e) { } });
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
      /* 收场之后：把水牌上已经上不了台的人（铁了心、走了、支出去的）清下来 */
      if (S && purgeLineup()) { persist(); render(); }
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

  /* v43：确认动作不用浏览器原生 confirm——手机 WebView 偶尔只给一个「关闭网页」键、没有取消；
     改成园子自己的弹层：两个键（算了 / 就这么办），点外面或「撤」也能退。 */
  function askYes(msg, okText, fn) {
    sheet('<div class="p2-sh-hd"><b>' + esc(okText || '就 这 么 办').replace(/ /g, ' ') + '</b>'
      + '<button class="p2-sh-x" data-pclose="1">撤</button></div>'
      + '<div class="p2-sh-bd"><div style="font-size:13px;line-height:1.95;color:#4a3b2a;margin:4px 0 14px">' + msg + '</div>'
      + '<div style="display:flex;gap:9px">'
      + '<button class="p2-buy" data-pclose="1" style="flex:1;margin:0;padding:11px 0">算 了</button>'
      + '<button class="p2-go" id="p2AskOk" style="flex:1;margin:0;padding:11px 0">' + esc(okText || '就 这 么 办') + '</button>'
      + '</div></div>');
    var b = el('p2AskOk');
    if (b) b.addEventListener('click', function () {
      closeSheet();
      setTimeout(function () { try { fn(); } catch (e) { } }, 210);
    });
  }

  /* ---------- v47 打赏提醒：累计净利分档递远 ----------
     10 万以内：每 1 万提一次；过 10 万到 30 万：每 5 万提一次；过 30 万：每 10 万提一次。
     rwDue(total) = 到这个数为止最近该提的那一档（记在 S.rwSeen，单位洋）。 */
  function rwDue(total) {
    total = Math.max(0, +total || 0);
    var step = total < RW_T1 ? 10000 : total <= RW_T2 ? 50000 : 100000;
    return Math.floor(total / step) * step;
  }
  function rwStepNext(v) {
    return v < RW_T1 ? 10000 : v < RW_T2 ? 50000 : 100000;
  }
  function rwLabel(v) {
    var w = v / 10000;
    return (Math.round(w) === w ? String(w) : w.toFixed(1)) + ' 万';
  }
  function showMilestone(v) {
    v = Math.max(0, +v || 0);
    if (v <= 0) v = RW_T1 / 10;
    S.rwSeen = Math.max(S.rwSeen || 0, v); persist();
    var em = v < RW_T1
      ? ('第 ' + (v / 10000) + ' 个一万 · 过 10 万后每 5 万提一次')
      : ('过了 ' + rwLabel(v) + ' · 往后每 ' + rwLabel(rwStepNext(v)) + ' 提一次');
    sheet('<div class="p2-sh-hd"><b>' + (v >= RW_T1 ? '再 进 一 档' : '破 万 了') + '</b><button class="p2-sh-x" data-pclose="1">关</button></div>'
      + '<div class="p2-sh-bd">'
      + '<div class="p2-mil"><span>累计净利</span><b>' + num(S.total) + '<i>洋</i></b>'
      + '<em>' + em + '</em></div>'
      + '<p class="p2-mil-t"><b>制作不易，算力成本实在不低。</b><br>每一张卡面、每一次师承考证，都是真金白银一点点烧出来的。</p>'
      + '<p class="p2-mil-t">感谢您的打赏，每一次打赏都为相声谱系图的完善做出了巨大贡献。</p>'
      + '<p class="p2-mil-t">没钱的捧个人场，有钱的捧个钱场，辛苦辛苦辛苦。</p>'
      + '<button class="p2-go" id="p2MILPay" style="margin-top:10px">去 打 赏</button>'
      + '<button class="p2-buy" data-pclose="1" style="width:100%;padding:10px;margin-top:8px">知 道 了</button>'
      + '</div>');
  }

  /* ---------- 选人 ---------- */
  function openPick(i) {
    G.slot = i; G.first = null; SX.pick = '';
    G.pmode = i === 0 ? 'solo' : 'pair'; G.gsel = [];
    paintPick();
  }
  function paintPick() {
    var i = G.slot;
    var soloSlot = (i === 0 && G.pmode !== 'pair');
    var g3 = i > 0 && G.pmode === 'g3';
    var sheetHd = '<div class="p2-sh-hd"><b>' + (i === 0 ? (soloSlot ? '开场 · 一个 人' : '开场 · 上 一 对')
      : g3 ? POSNAME[i] + ' · 群口 三 个 人' : POSNAME[i] + ' · 挑一对')
      + '</b><button class="p2-sh-x" data-pclose="1">撤</button></div><div class="p2-sh-bd">';

    /* 一个人今夜在别处上过台也能再排——赶场。只拦支到外头的、已经撂挑子的 */
    var outs = roster().filter(function (n) { return isOut(n); });
    var quits = roster().filter(function (n) { return isRefuse(n); });
    var outTip = '';
    if (outs.length) {
      outTip += '<div class="p2-notice">今夜支到外头的：<b>' + outs.map(esc).join(' / ')
        + '</b>——他今夜不在园子，这片排不了。</div>';
    }
    if (quits.length) {
      outTip += '<div class="p2-notice">已经撂挑子不上台的：<b>' + quits.map(esc).join(' / ')
        + '</b>——掏钱添份子把人心抬回来，才排得进戏单。</div>';
    }
    var liesNow = activeLiePairs();
    if (liesNow.length) {
      outTip += '<div class="p2-notice">闹裂穴的：<b>' + liesNow.map(function (x) {
        return esc(x.a) + '·' + esc(x.b) + '（还 ' + x.left + ' 夜）';
      }).join('、') + '</b>——暂时不能同上台；去后台对活清盘一桌全班子说和，或点开任一方添份子说和。</div>';
    }

    var h = sheetHd;
    h += '<div class="p2-pm">'
      + (i === 0
        ? '<button data-pmode="solo" class="' + (soloSlot ? 'on' : '') + '">单 口</button>'
        + '<button data-pmode="pair" class="' + (soloSlot ? '' : 'on') + '">一 对</button>'
        : '<button data-pmode="pair" class="' + (g3 ? '' : 'on') + '">一 对</button>'
        + '<button data-pmode="g3" class="' + (g3 ? 'on' : '') + '">群 口 · 三 个 人</button>')
      + '</div>';
    if (i === 0 && soloSlot) {
      h += '<div class="p2-notice">开场是<b>圆粘子</b>——先把人聚住。只有单口、快板、评书这类一个人使得动的活。</div>';
    } else if (i === 0) {
      h += '<div class="p2-notice">开场也能上<b>一对</b>，只是圆粘子不如单口：这一段发挥打九折。'
        + '班子里的单活都派出去了，才用这一手。</div>';
    } else if (g3) {
      h += '<div class="p2-notice">群口<b>三个人一台</b>：一对搭档加一个人，或者三个都能单口的人。'
        + '火比一对旺，可它占三个人、也腻得快——连着上两三夜就不值钱了。</div>';
    } else if (!G.first) {
      h += '<div class="p2-notice">先点一个人，再点他<b>搭过的那一半</b>。搭不了的人不在这个列表里——'
        + '你手上没那一半，就搭不成。</div>';
    } else {
      h += '<div class="p2-notice">已选 <b>' + esc(G.first) + '</b>。跟他真搭过、你手上又有的人：</div>';
    }
    h += outTip
      + sBox('p2Q_pick', SX.pick, soloSlot ? '搜人名' : g3 ? '搜人名 / 团体' : '搜人名 / 他搭过的人')
      + '<div class="p2-pick" id="p2PickList">' + pickListHTML() + '</div>';
    sheet(h + '</div>');
  }

  /* 只在名单这一块重画：搜索框不重建，光标不跳 */
  function pickListHTML() {
    var i = G.slot, q = SX.pick, h = '';
    var ok = function (n) { return !isRefuse(n) && !isOut(n) && hitQ(q, n); };

    if (i === 0 && G.pmode !== 'pair') {
      var solos = roster().filter(function (n) { return D[n].s && ok(n); });
      if (!solos.length) {
        h += '<div class="p2-notice">' + (q ? '没有叫这个的单活。'
          : '班子里没有能上场的单活，去集卡添人。') + '</div>';
      }
      solos.forEach(function (n) { h += piRow(n, '单活', '一个人撑一场'); });
      return h;
    }

    /* 群口：点满三个就成 */
    if (G.pmode === 'g3') {
      var sel = (G.gsel || []).slice();
      h += '<div class="p2-gsel">'
        + (sel.length ? sel.map(function (n, k) {
          return '<span data-gdel="' + k + '">' + esc(n) + '<i>×</i></span>';
        }).join('') : '<em>还没点人</em>')
        + '<b>' + sel.length + ' / 3</b></div>';
      var cands = roster().filter(function (n) {
        return ok(n) && sel.indexOf(n) < 0;
      });
      /* 能跟已选的人真搭上的排前面：群口至少得有一对是真的 */
      cands.sort(function (a, b) {
        var ra = sel.some(function (x) { return legal(a, x); }) ? 0 : 1;
        var rb = sel.some(function (x) { return legal(b, x); }) ? 0 : 1;
        if (ra !== rb) return ra - rb;
        return sum(dims(b)) - sum(dims(a));
      });
      if (!cands.length) {
        h += '<div class="p2-notice">' + (q ? '没这个叫法的人。' : '班子的人都排上了，凑不出第三个。') + '</div>';
      }
      cands.forEach(function (n) {
        var mp = sel.filter(function (x) { return legal(n, x); });
        h += piRow(n, mp.length ? '搭' + mp[0] : '加一个',
          mp.length ? '跟他真搭过' : (D[n].s ? '一个人能开场' : '跟他没搭过'), !!mp.length);
      });
      return h;
    }

    if (!G.first) {
      var cands = roster().filter(function (n) {
        if (D[n].s || !ok(n)) return false;
        if (!partnersInHand(n).length) return false;
        return true;
      });
      if (!cands.length) {
        h += '<div class="p2-notice">' + (q ? '这个人搭不上，或者不在你班子。'
          : '班子里没有能搭的对子，去集卡添人。') + '</div>';
      }
      cands.forEach(function (n) {
        var ps = partnersInHand(n);
        h += piRow(n, ps.length + ' 条线', '能搭 ' + ps.join(' / '));
      });
      return h;
    }

    var ps2 = partnersInHand(G.first).filter(function (n) { return ok(n); });
    h += '<div class="p2-pi" data-reset="1"><div class="p2-ava">×</div>'
      + '<div><div class="p2-mn">重选</div><div class="p2-msub">换掉刚才那个人</div></div><span></span></div>';
    var ownedNow = ownedSet();
    var riftedNow = (D[G.first].p || []).filter(function (p) { return ownedNow[p] && lieOn(G.first, p); });
    if (riftedNow.length) {
      h += '<div class="p2-notice"><b>' + esc(G.first) + '</b> 跟 <b>' + riftedNow.map(esc).join('、')
        + '</b> 正闹裂穴（还 ' + Math.max.apply(null, riftedNow.map(function (p) { return lieLeft(G.first, p); }))
        + ' 夜）——暂时不能同上台。清盘一桌后台对活全班子说和，或给任一方添份子说和。</div>';
    }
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
    var v = dims(n), tc = tonightCount(n);
    return '<div class="p2-pi' + (hot ? ' hot' : '') + '" data-name="' + esc(n) + '">'
      + '<div class="p2-ava">' + esc(n.charAt(0)) + '</div>'
      + '<div><div class="p2-mn">' + esc(n) + '</div>'
      + '<div class="p2-msub">' + esc(sub) + '　活 ' + v[0] + ' 底 ' + v[2] + ' 火 ' + v[4]
      + '　人心 ' + RENNAME[renOf(n) + 2]
      + (tc ? '　今夜已排 ' + tc + ' 场' : '') + '</div></div>'
      + '<span class="st' + (st === '搭过' ? '' : ' dim') + '">' + st + '</span></div>';
  }

  function choose(n) {
    var i = G.slot;
    if (i === 0 && G.pmode !== 'pair') {
      S.lineup[0] = { a: n, b: null };
      G.bet = null;
      closeSheet(); persist(); render();
      return;
    }
    /* 群口：凑满三个，验一下再上牌 */
    if (G.pmode === 'g3') {
      G.gsel = G.gsel || [];
      if (G.gsel.indexOf(n) >= 0) return;
      if (G.gsel.length >= 3) return;
      G.gsel.push(n);
      if (G.gsel.length < 3) { paintPick(); return; }
      var sel = G.gsel.slice(0, 3);
      if (!g3ok(sel[0], sel[1], sel[2])) {
        G.gsel = [];
        toast('这三个人凑不成群口：得有一对真搭过，或者三个人都能单口');
        paintPick();
        return;
      }
      /* 有真搭的一对就摆在前面，逗的按谁活更硬来定 */
      if (!legal(sel[0], sel[1])) {
        if (legal(sel[0], sel[2])) sel = [sel[0], sel[2], sel[1]];
        else if (legal(sel[1], sel[2])) sel = [sel[1], sel[2], sel[0]];
      }
      var A3 = dims(sel[0]), B3 = dims(sel[1]);
      var d3 = A3[0] > B3[0] ? sel[0] : B3[0] > A3[0] ? sel[1] : (A3[1] <= B3[1] ? sel[0] : sel[1]);
      S.lineup[i] = { a: sel[0], b: sel[1], c: sel[2], dou: d3 === sel[0] ? 'a' : 'b' };
      G.gsel = []; G.pmode = 'pair'; G.bet = null;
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
    if (!S.lineup.every(function (x) { return x && slCanPlay(x); })) {
      toast('水牌上有人上不了台，先换下来');
      purgeLineup(); render();
      return;
    }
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
        + (rg.pr > 0.4 ? '　倒二压底 −' + rg.pr.toFixed(0) : '') + '</i></div>';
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
        h += '<div class="p2-tip">赔率按他今晚的真实状态算：五维、默契、人心、疲劳、倒二压底都在里头，抽水 7%。'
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
    if (!S.lineup.every(function (x) { return x && slCanPlay(x); })) {
      toast('水牌上有上不了台的人（撂了挑子、在外头），先换下来');
      if (purgeLineup()) { persist(); render(); }
      return;
    }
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

  /* ---------- 结算：一场一场揭 ----------
     五块水牌逐场亮，评级像有人拿尺子从右往左量过去，
     量到哪一格就停在哪一格；量完五场才落整场、才落钱。 */
  var SEQ = { id: 0, t: [] };
  function whoSl(sl, full) {
    if (!sl) return '';
    if (sl.c) return full ? (sl.a + ' · ' + (sl.b || '') + ' · ' + sl.c) : (sl.a + ' 等三人');
    if (!sl.b) return sl.a;
    var dou = sl.dou === 'b' ? sl.b : sl.a, peng = sl.dou === 'b' ? sl.a : sl.b;
    return dou + ' · ' + peng;
  }
  function liveActs(r) {
    var h = '<div class="p2-live">';
    for (var i = 0; i < 5; i++) {
      var a = r.acts[i], sl = S.lineup[i], t = a.t;
      var cells = '';
      for (var k = 0; k < 8; k++) {
        cells += '<i' + (k <= t ? ' class="on"' : '') + ' style="transition-delay:' + (k * 34) + 'ms"></i>';
      }
      var note = a.dup ? '越了 · ' + esc(a.why || '一路') : '';
      if (a.gv) note += '　群口多了';
      if (a.mis) note = note ? note + '　误场' : '误场';
      h += '<div class="p2-lv' + (i === 4 ? ' key' : '') + '" data-i="' + i + '">'
        + '<div class="p2-lvh"><span class="pos">' + POSNAME[i]
        + (sl && sl.c ? '<b class="g3">群口</b>' : '') + '</span>'
        + '<span class="who">' + esc(whoSl(sl)) + '</span>'
        + '<b class="co">×' + COEF[t].toFixed(2) + '</b></div>'
        + '<div class="p2-lvt" style="--x:' + Math.round((t + 0.5) / 8 * 100) + '%">'
        + '<div class="p2-lvs">' + cells + '</div>'
        + '<span class="p2-lvk"></span>'
        + '<div class="p2-lvo"><b class="tn t' + (t + 1) + '">' + TIERNAME[t] + '</b>'
        + '<em>' + esc(note) + '</em></div>'
        + '</div></div>';
    }
    return h + '</div>';
  }
  function seqStop() {
    SEQ.t.forEach(function (x) { clearTimeout(x); });
    SEQ.t = [];
    SEQ.id++;
  }
  function revealAll() {
    seqStop();
    var q = document.querySelectorAll('#p2Mask .p2-lv, #p2Mask .p2-seq > *');
    for (var i = 0; i < q.length; i++) q[i].classList.add('on');
  }
  function runSeq() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      revealAll();
      return;
    }
    seqStop();
    var id = SEQ.id;
    var lvs = [].slice.call(document.querySelectorAll('#p2Mask .p2-lv'));
    var rows = [].slice.call(document.querySelectorAll('#p2Mask .p2-seq > *'));
    var STEP = 560, GAP = 115;
    lvs.forEach(function (n, i) {
      SEQ.t.push(setTimeout(function () {
        if (id !== SEQ.id) return;
        n.classList.add('on');
      }, 120 + i * STEP));
    });
    var base = 120 + lvs.length * STEP + 120;
    rows.forEach(function (n, i) {
      SEQ.t.push(setTimeout(function () {
        if (id !== SEQ.id) return;
        n.classList.add('on');
      }, base + i * GAP));
    });
  }

  function showResult(r, bet) {
    var h = '<div class="p2-sh-hd"><b>' + (r.back ? '回 场' : '掰 把') + '</b>'
      + '<span style="margin-left:auto;display:flex;gap:8px">'
      + (r.back ? '' : '<button class="p2-sh-x" data-skip="1">跳过</button>')
      + '<button class="p2-sh-x" data-pclose="1">收</button></span></div><div class="p2-sh-bd">';

    /* 人走了 / 快走了：两句话，别让人不知道人去哪了 */
    var walkedH = '';
    if (r.walked && r.walked.length) {
      walkedH = '<div class="p2-ban bad"><b>走了</b>：' + r.walked.map(esc).join('、')
        + ' 连着六夜想走、撂了挑子，三夜没人哄回来，收拾东西走了。想请回来，点开他掏两成身价。</div>';
    }
    var leaveH = '';
    if (!(r.walked && r.walked.length)) {
      var lvL = Object.keys(S.leave || {}).filter(function (n) {
        return isRefuse(n);
      });
      if (lvL.length) {
        var freshRef = r.refused && r.refused.length;
        leaveH = '<div class="p2-ban"><b>撂挑子了 · 不上台</b>：' + lvL.map(esc).join('、')
          + (freshRef ? ' 连着六夜没收心，从明晚起不上台了。' : ' 已经撂挑子不上台了。')
          + '再连着三夜还哄不回来，人就走了——点开他<b>添份子</b>还能请回来。</div>';
      }
    }
    var arrH = '';
    if (r.arr && r.arr.length) {
      var upL = [], dnL = [], arrParts = [];
      r.arr.forEach(function (x) {
        var s1 = esc(x.n) + ' ' + POSNAME[x.from] + '→' + POSNAME[x.to];
        var netv = (typeof x.net === 'number') ? x.net : x.d;
        if (netv === 0) {
          arrParts.push(s1 + '（心里' + (x.d > 0 ? '痛快' : '憋屈') + '，可这夜台上没使好，一来一回落空，人心没动）');
        } else if (netv > 0) {
          upL.push(s1 + '（人心 +' + netv + '）');
        } else {
          dnL.push(s1 + '（人心 −' + Math.abs(netv) + '）');
        }
      });
      if (upL.length || dnL.length || arrParts.length) {
        arrH = '<div class="p2-ban' + (dnL.length ? '' : (upL.length ? ' good' : '')) + '"><b>调了场次</b>：'
          + (upL.length ? '升场 ' + upL.join('、') + '，心里痛快' : '')
          + (upL.length && dnL.length ? '；' : '')
          + (dnL.length ? '降场 ' + dnL.join('、') + '，心里憋屈' : '')
          + ((upL.length || dnL.length) && arrParts.length ? '；' : '')
          + arrParts.join('；') + '。</div>';
      }
    }
    var sulkH = '';
    if (!(r.walked && r.walked.length)) {
      var sulkL = roster().filter(function (n) {
        return renOf(n) <= -2 && !isRefuse(n) && !isGone(n) && !isFired(n);
      });
      if (sulkL.length) {
        sulkH = '<div class="p2-ban"><b>心里想走 · 还肯上台</b>：' + sulkL.map(function (n) {
          return esc(n) + '（已忍 ' + sulkOf(n) + ' 夜，再忍 ' + Math.max(0, SULK_LIMIT - sulkOf(n)) + ' 夜就撂挑子）';
        }).join('、') + '。使响了、升场、添份子都能把人哄回来；连着六夜同一口气，才不上台。</div>';
      }
    }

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
        + walkedH + leaveH
        + '<button class="p2-go" data-pclose="1" style="margin-top:14px">进入第 ' + S.day + ' 夜</button>';
      sheet(h + '</div>');
      return;
    }

    /* 押底结果先存着，等五场揭完再落下来——不能一进门就把攒底卖了 */
    var betH = '';
    if (bet) {
      var got = TIERNAME[r.acts[4].t];
      betH = '<div class="p2-verdict ' + (bet.win ? 'win' : 'lose') + '">'
        + '<span>' + (bet.win ? '押 中' : '押 空') + '</span>'
        + '<b>' + (bet.win ? '+' + num(bet.delta) : '−' + num(bet.amount)) + '<i>洋</i></b>'
        + '<em>' + (bet.win
          ? '押「' + TIERNAME[bet.line] + '」以上，攒底给了「' + got + '」'
          : '押「' + TIERNAME[bet.line] + '」以上，只到「' + got + '」')
        + '　·　攒底两位人心 ' + (bet.win ? '+1' : '−1') + '</em>'
        + '</div>';
      try { if (navigator.vibrate) navigator.vibrate(bet.win ? [0, 50, 70, 50] : 35); } catch (e) {}
    }

    h += liveActs(r);
    if (r.dui && r.dui.length) {
      h += '<div class="p2-ban good"><b>对活</b>：' + r.dui.map(function (x) {
        var left = (S.dui && S.dui[pairKey(x.a, x.b)]) || 0;
        return esc(x.a) + '·' + esc(x.b) + '（×' + x.lv + '，台上使过，用掉一层'
          + (left ? '，还剩 ' + left + ' 层' : '，这层用完了') + '）';
      }).join('、') + '。</div>';
    }
    if (r.mt) {
      h += '<div class="p2-ban good"><b>满堂对活</b>：整台各场发挥 +' + MT_BONUS + '，这一场开锣用掉了'
        + '（清盘还能续）。</div>';
    }
    h += '<div class="p2-seq" id="p2Seq">';
    h += '<div class="p2-whole">整场 <b>×' + r.whole.toFixed(2) + '</b>'
      + (r.enc ? '<i>＋花篮 ' + r.enc.pairs + ' 对</i>' : '') + '<span>基准 1.00</span></div>';
    h += betH;

    if (r.pressed > 0) {
      h += '<div class="p2-ban"><b>倒二压了底</b>：倒二比攒底热 '
        + Math.round((r.press.ratio - 1) * 100) + '%，攒底上台接不住，扣了 '
        + r.pressed.toFixed(1) + ' 点发挥。下次把强的往前挪。</div>';
    } else if (r.press && r.press.ratio > 0.98) {
      h += '<div class="p2-ban good"><b>底压得住</b>：倒二和攒底正顶得上，'
        + '攒底接得住，这一夜没塌。</div>';
    }
    if (r.enc) {
      h += '<div class="p2-ban good"><b>返场</b>：' + TIERNAME[r.acts[4].t]
        + '，台下不走、鼓掌不歇，往台上送 <b>' + r.enc.pairs + ' 对花篮</b>（一对 '
        + BASKET + ' 洋）。园子抽三成 <b>+' + num(r.enc.mine) + '</b>，'
        + '另 ' + num(r.enc.theirs) + ' 洋当场分给攒底那几位——那是他们的，不进你的账。'
        + '嗓子哑了，明晚这一场发挥少 2 点。</div>';
    }
    if (r.mis && r.mis.length) {
      var mtxt = r.mis.map(function (x) {
        return esc(x.who) + ' ' + POSNAME[x.from - 1] + '赶' + POSNAME[x.i] + '，没赶上';
      }).join('；');
      h += '<div class="p2-ban bad"><b>误场</b>：' + mtxt + '。这一场空在台上，退票赔观众 <b>−'
        + num(r.misFee) + '</b> 洋，演员倒贴 <b>+' + num(r.misBack) + '</b> 洋——还是抵不上你赔的。</div>';
    }

    /* 老活听腻了：挑最严重那一对说一句，别一次糊一屏 */
    var worst = null;
    for (var q = 1; q < 5; q++) {
      var sq = S.lineup[q];
      if (!sq || (!sq.b && !sq.c)) continue;
      var fn = freshOfSl(sq), fpc = freshPct(sq);
      if (fpc > 0 && (!worst || fpc > worst.p)) worst = { n: whoSl(sq, true), d: fn, p: fpc };
    }
    /* 越了与群口排多了：两处都是当场就能看见的错，写清楚，别让人猜 */
    var yues = [];
    for (var dq = 0; dq < 5; dq++) {
      var ay = r.acts[dq];
      if (ay.dup) yues.push(POSNAME[dq] + '跟' + POSNAME[ay.dup - 1] + '撞了' + (ay.why || '一路'));
    }
    if (yues.length) {
      h += '<div class="p2-ban"><b>越了</b>：' + esc(yues.join('；'))
        + '。前后两场是同一套路数，后一场怎么使都是白使，扣 ' + YUE_PEN + ' 点发挥。</div>';
    }
    if (r.g3 >= 2) {
      h += '<div class="p2-ban"><b>群口排多了</b>：一晚 ' + r.g3
        + ' 段群口，台下要看的是"对儿"，多出来的接不住，整场都散。</div>';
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

    if (r.events && r.events.length) {
      var evH = '<div class="p2-evwrap"><div class="p2-evhd"><b>今 夜 插 曲</b>'
        + '<span>两百多桩里的稀客 · 中了 ' + r.events.length + ' 桩</span></div>';
      r.events.forEach(function (e) {
        evH += '<div class="p2-ev' + (e.good === true ? ' good' : e.good === false ? ' bad' : ' flat') + '"><b>' + esc(e.n) + '</b>' + esc(e.t) + '</div>';
      });
      evH += '</div>';
      h += evH;
    }
    h += line('来的观众', Math.round(r.occ) + ' 位')
      + line('毛票房', '+' + num(r.gross))
      + line('实收', '+' + num(r.real))
      + line('单间开启', '−' + num(r.openCost))
      + (r.enc ? line('返场花篮（你落三成）', '+' + num(r.enc.mine)) : '')
      + (r.mis && r.mis.length
        ? line('误场退票赔观众', '−' + num(r.misFee), 'bad') + line('误场演员倒贴', '+' + num(r.misBack), 'good')
        : '')
      + (r.sideAdj ? line('插曲收支', sgn(r.sideAdj) + ' 洋', r.sideAdj >= 0 ? 'good' : 'bad') : '')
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
    h += line('招牌', '+' + r.signGain.toFixed(1) + '　共 ' + num(S.sign) + '（' + LEVELS[clamp(S.level | 0, 0, LEVELS.length - 1)].n + '）');
    h += line('名声', Math.round(repOf()) + ' / 100', repOf() >= 75 ? 'good' : repOf() < 25 ? 'bad' : '');
    if (r.stick) h += line('酥粘', '粘子要散 · 实收 −8% · 招牌 ×0.9', 'bad');

    /* 下台的人得说两句：最响的那个和最砸的那个，各自开口。
       群口开的是"逗"的那一位——他领的活，他领的话。 */
    var talkers = {}, talkH = '';
    if (window.TALK && r.acts && r.acts.length === 5) {
      var bw = 0, ww = 0, a1;
      for (a1 = 1; a1 < 5; a1++) {
        if (r.acts[a1].t > r.acts[bw].t) bw = a1;
        if (r.acts[a1].t < r.acts[ww].t) ww = a1;
      }
      var whoOf = function (i) {
        var sl = S.lineup[i];
        if (!sl) return '';
        if (sl.c) {
          var vs = [[sl.a, dims(sl.a)[0]], [sl.b, dims(sl.b)[0]], [sl.c, dims(sl.c)[0]]];
          vs.sort(function (x, y) { return y[1] - x[1]; });
          return vs[0][0];
        }
        if (!sl.b) return sl.a;
        return sl.dou === 'b' ? sl.b : sl.a;
      };
      var say = [], na = whoOf(bw);
      if (na) say.push({ n: na, s: r.acts[bw].t >= 4 ? 'nightGood' : 'nightMid' });
      var nb = whoOf(ww);
      if (nb && nb !== na) say.push({ n: nb, s: r.acts[ww].t <= 2 ? 'nightBad' : 'nightMid' });
      say.forEach(function (x) { talkers[x.n] = 1; });
      if (say.length) {
        talkH += '<div class="p2-tkq">';
        say.forEach(function (x) {
          talkH += '<div><b>' + esc(x.n) + '</b><span>'
            + esc(window.TALK.line(x.n, x.s, ctxOf()).text) + '</span></div>';
        });
        talkH += '</div>';
      }
    }

    /* 散场以后，同台的一个人说另一个——只挑真同过台的 */
    if (window.TALK && window.TALK.gossip) {
      var ppl = [];
      S.lineup.forEach(function (sl) {
        if (!sl) return;
        [sl.a, sl.b, sl.c].forEach(function (x) { if (x && ppl.indexOf(x) < 0) ppl.push(x); });
      });
      var quiet = ppl.filter(function (x) { return !talkers[x]; });
      if (quiet.length >= 2) ppl = quiet;
      if (ppl.length >= 2) {
        var pairG = null;
        for (var gg = 0; gg < 12 && !pairG; gg++) {
          var ga = ppl[(Math.random() * ppl.length) | 0];
          var gb = ppl[(Math.random() * ppl.length) | 0];
          if (ga && gb && ga !== gb && palsWith(ga, gb)) pairG = { a: ga, b: gb };
        }
        if (pairG) {
          var gtx = window.TALK.gossip(pairG.a, pairG.b, ctxOf(), ppl);
          if (gtx) {
            talkH += '<div class="p2-gsq"><b>' + esc(pairG.a) + '</b> 散场后说 <b>' + esc(pairG.b)
              + '</b>：' + esc(gtx) + '</div>';
          }
        }
      }
    }
    h += talkH;

    var nxt = LEVELS[clamp(S.level | 0, 0, LEVELS.length - 1) + 1];
    if (S.broke) {
      h += '<div class="p2-ban bad"><b>关张</b>：洋欠到 ' + num(S.cash)
        + '，园子撑不住了。收藏和杵一分不动，园子从摆地重来。</div>'
        + '<button class="p2-go" id="p2Broke" style="margin-top:14px">从 头 再 来</button>';
      sheet(h + '</div></div>', runSeq);
      return;
    }
    if (nxt && S.sign >= nxt.sign && S.cash >= nxt.plaque) {
      h += '<div class="p2-ban"><b>够得着「' + nxt.n + '」了</b>：招牌到了，匾银也够了。去园子页挂匾。</div>';
    }
    if (S.day === 1) {
      h += '<div class="p2-ban"><b>封箱</b>：第 ' + (S.season - 1) + ' 季走完了。开箱重起一季，账照算。</div>';
    }
    /* 开了几块地：这一场完了还有几场要开 */
    var lf = r.closed ? 0 : landLeft();
    if (lf > 0) {
      h += '<div class="p2-ban"><b>还没收工</b>：今天还有 ' + lf + ' 块地没开锣，都开过才翻夜。</div>';
    }
    h += arrH + sulkH + walkedH + leaveH;

    h += '</div>';
    h += '<button class="p2-go" data-pclose="1" style="margin-top:14px">'
      + (lf > 0 ? '回 后 台' : '进入第 ' + S.day + ' 夜') + '</button>';
    sheet(h + '</div>', runSeq);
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
  /* 闲话得先有人同过台：没一起站过台，开口说人家就是编 */
  function rollGossip() {
    var pairs = gossipPairs(), out = [], ca = {}, cb = {};
    for (var i = pairs.length - 1; i > 0; i--) {
      var j = (Math.random() * (i + 1)) | 0;
      var t = pairs[i]; pairs[i] = pairs[j]; pairs[j] = t;
    }
    for (var k = 0; k < pairs.length && out.length < 8; k++) {
      var a = pairs[k][0], b = pairs[k][1];
      if ((ca[a] || 0) >= 2 || (cb[b] || 0) >= 2) continue;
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
        + '<div class="p2-sh-bd"><div class="p2-notice">后台的闲话，得<b>同过台</b>才说得出。'
        + '带人上几场，同一个台上站过了，这里的嘴才开。</div></div>');
      return;
    }
    sheet('<div class="p2-sh-hd"><b>后 台</b><button class="p2-sh-x" data-pclose="1">撤</button></div>'
      + '<div class="p2-sh-bd">'
      + '<div class="p2-notice">只收<b>同过台</b>的人说的话。<b>点一条，换个人说给你听</b>。</div>'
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
      lv: LEVELS[clamp(S.level | 0, 0, LEVELS.length - 1)].n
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
  /* 谁跟谁同过台：后台闲话只从这张表里出。
     新人刚进班子，没人跟他站过台，他就没有闲话——这是对的。 */
  function gossipPairs() {
    var have = {}, seen = {}, res = [];
    roster().forEach(function (n) { have[n] = 1; });
    roster().forEach(function (n) {
      palsOf(n).forEach(function (o) {
        if (!have[o] || n === o) return;
        var k = palKey(n, o);
        if (seen[k]) return;
        seen[k] = 1;
        res.push(Math.random() < 0.5 ? [n, o] : [o, n]);
      });
    });
    return res;
  }
  function gossipBlock(n) {
    if (!window.TALK || !window.TALK.gossip) return '';
    var pals = palsOf(n).filter(function (x) { return !!D[x]; });
    if (!pals.length) {
      return '<div class="p2-gsm"><div><i>后台</i><span>他还没跟谁同过台，后台没人说他，他也不说别人。</span></div></div>';
    }
    var b = pals[(Math.random() * pals.length) | 0];
    var pool = roster();
    var one = window.TALK.gossip(n, b, ctxOf(), pool, true);
    /* 反过来的那一句，也要找一个跟他同过台、且不是同一个人的人来说 */
    var others = pals.filter(function (x) { return x !== b; });
    var a = others.length ? others[(Math.random() * others.length) | 0] : '';
    var two = a ? window.TALK.gossip(a, n, ctxOf(), pool, true) : '';
    if (!one && !two) return '';
    return '<div class="p2-gsm">'
      + (one ? '<div><i>他说 ' + esc(b) + '</i><span>' + esc(one) + '</span></div>' : '')
      + (two ? '<div><i>' + esc(a) + ' 说他</i><span>' + esc(two) + '</span></div>' : '')
      + '</div>';
  }

  /* 撬人的那一道门：先看清是谁、凭什么价，再让他点。别一按就扣洋。 */
  function showPoach(n) {
    var H = holdOf(n);
    if (!H) { buyMan(n); return; }
    var v = dims(n), cost = Math.ceil(H.price * 1.5);
    var comp = Math.round(cost * 0.3);
    var K = ['活', '量', '底', '稳', '火'];
    var h = '<div class="p2-sh-hd"><b>撬 ' + esc(n) + '</b><button class="p2-sh-x" data-pclose="1">撤</button></div>'
      + '<div class="p2-sh-bd">'
      + '<div class="p2-notice">' + esc(H.nick || '同行') + ' 先把他记住了。角儿全服只有一份，'
      + '想让他上你的台，只能按 <b>1.5 倍</b>撬过来。</div>';
    h += '<div class="p2-line"><span>他现在的身价</span><b>' + num(H.price) + ' 洋</b></div>';
    h += '<div class="p2-line"><span>撬价（1.5 倍）</span><b>' + num(cost) + ' 洋</b></div>';
    h += '<div class="p2-line"><span>其中给原主的让台费</span><b>' + num(comp) + ' 洋</b></div>';
    h += '<div class="p2-line"><span>你手上</span><b' + (S.cash >= cost ? '' : ' class="bad"') + '>'
      + num(S.cash) + ' 洋</b></div>';
    h += '<div class="p2-sec-t"><b>他 的 底 子</b><span>撬过来就是这个数</span></div>';
    for (var i = 0; i < 5; i++) {
      h += '<div class="p2-line"><span>' + K[i] + '</span><b>' + v[i] + '</b></div>';
    }
    var fm = fameOf(n);
    if (fm) {
      h += '<div class="p2-notice">他带着 <b>第 ' + fm + ' 级名气</b>过来——这身名气跟着人走，'
        + '到你这儿还是抬发挥、抬身价。</div>';
    }
    h += '<button class="p2-buy poach" data-poach="' + esc(n) + '" style="width:100%;padding:10px;margin-top:10px"'
      + (S.cash >= cost ? '' : ' disabled') + '>撬 过 来 · ' + num(cost) + ' 洋</button>'
      + (S.cash >= cost ? '' : '<p class="p2-tip">还差 ' + num(cost - S.cash) + ' 洋，先演几夜。</p>')
      + '</div>';
    sheet(h);
  }

  function showMan(n) {
    var v = dims(n), tr = S.train[n];
    var K = ['活', '量', '底', '稳', '火'];
    var h = '<div class="p2-sh-hd"><b>' + esc(n) + '</b><button class="p2-sh-x" data-pclose="1">撤</button></div>'
      + '<div class="p2-sh-bd">';
    if (isGone(n)) {
      var rc = rehireCost(n), mkG = moodOf(n), mdG = MDEF(mkG);
      h += '<div class="p2-moodbox">'
        + '<button class="p2-emo big" data-emo="' + esc(n) + '">' + moodEmoji(n) + '</button>'
        + '<div><b>' + mdG.name + '</b><i>' + esc(mdG.sub || '') + '</i>'
        + '<span>点表情，听他说句心里话</span></div></div>'
        + '<div class="p2-notice">他走了，人已经不在班子。想让他回来，得掏<b>两成身价</b>。</div>'
        + '<div class="p2-line"><span>请回来</span><b>' + num(rc) + ' 洋</b></div>'
        + '<button class="p2-buy" data-rehire="' + esc(n) + '" style="width:100%;padding:10px;margin-top:10px"'
        + (S.cash >= rc ? '' : ' disabled') + '>请 回 来 · ' + num(rc) + ' 洋</button>'
        + (S.cash >= rc ? '' : '<p class="p2-tip">还差 ' + num(rc - S.cash) + ' 洋。</p>');
      sheet(h + '</div>');
      return;
    }
    if (isFired(n)) {
      h += '<div class="p2-notice">他已经<b>淤了</b>：踢出园子，往后永远不能再选他上台。</div>';
      sheet(h + '</div>');
      return;
    }
    var mk0 = moodOf(n), md1 = MDEF(mk0);
    h += '<div class="p2-moodbox">'
      + '<button class="p2-emo big" data-emo="' + esc(n) + '">' + moodEmoji(n) + '</button>'
      + '<div><b>' + md1.name + '</b><i>' + esc(md1.sub || '') + '</i>'
      + '<span>点表情，听他说句心里话</span></div></div>';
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
    if (isLegendMan(n)) {
      h += '<div class="p2-ban' + (legendOwned() ? ' good' : '') + '"><b>限量传奇 · 全服 20 张</b>：'
        + (legendOwned()
          ? '整卡在你手上——马三立·张庆森搭得上台，使出来格外响。'
          : '没抽到「马三立·张庆森」整卡，这二位搭不上台；身价是常人的两百倍，撬价更是天价。')
        + '</div>';
    }
    h += pxChart(n);
    var rn0 = renOf(n), gc = giftCost(n), liedNow = liePartners(n);
    h += '<div class="p2-sec-t"><b>人 心</b><span>' + RENNAME[rn0 + 2] + '</span></div>';
    if (moodWhy(n)) h += '<p class="p2-tip">他心里的结：' + esc(moodWhy(n)) + '</p>';
    if (liedNow.length) {
      h += '<div class="p2-ban bad"><b>裂穴中</b>：跟 <b>' + liedNow.map(esc).join('、') + '</b> 正闹裂穴（还 '
        + Math.max.apply(null, liedNow.map(function (p) { return lieLeft(n, p); }))
        + ' 夜）——这 ' + LIE_N + ' 夜里不能同上台。点<b>添份子</b>能把这层也说和；后台对活清盘一桌全班子说和；熬过这几夜也自己消气。</div>';
    }
    if (rn0 <= -2) {
      if (isRefuse(n)) {
        h += '<div class="p2-ban bad"><b>想走 · 已经撂挑子不上台</b>：连着六夜没收心，他把挑子撂了。'
          + '再连着三夜还没回心转意，人就走了。点<b>添份子</b>先把人心抬回来，人才能重新上台。</div>';
      } else {
        h += '<div class="p2-ban"><b>想走 · 还肯上台</b>：这口气已经连着 <b>' + sulkOf(n) + '</b> 夜了——再连着 <b>'
          + Math.max(0, SULK_LIMIT - sulkOf(n)) + '</b> 夜没收心，才撂挑子不上台。'
          + '台上使响、把场次往后挪（升场）、添份子都能把他哄回来。</div>';
      }
    }
    h += '<button class="p2-buy" data-gift="' + esc(n) + '" style="width:100%;padding:10px"'
      + ((rn0 >= 2 && !liedNow.length) || S.cash < gc ? ' disabled' : '') + '>'
      + (rn0 >= 2 && !liedNow.length ? '人 心 到 顶 了'
        : liedNow.length
          ? '添 份 子 · ' + num(gc) + ' 洋 · 说 和 裂 穴' + (rn0 < 2 ? ' + 人心' : '')
          : '添 份 子 · ' + num(gc) + ' 洋 · 人心 +1') + '</button>'
      + '<p class="p2-tip">' + (rn0 >= 2 && !liedNow.length ? '他已经死心塌地。'
        : isRefuse(n) ? '已经撂挑子不上台了：台上的活够不着他，只有添份子（或插曲）能把他请回来。'
          : rn0 <= -2 ? '心里想走，可还肯上台：台上使响、升场次（往后挪）、押中、添份子都能把他往回拉。'
            : '台上演得好、押中、照实派出去、升场次都能拢人心；添份子是把人心往上抬最快的一条，越往上越贵。')
        + (liedNow.length ? ' 眼下带着裂穴：添份子顺带说和。' : '') + '</p>';

    /* 名气：捧出去的人更贵，名气跟着人走 */
    var fm = fameOf(n);
    h += '<div class="p2-sec-t"><b>名 气</b><span>'
      + (fm ? '第 ' + fm + ' 级 · 身价 ×' + fameMul(n).toFixed(2) : '没上过节目') + '</span></div>';
    if (fm >= FAME_CAP) {
      h += '<div class="p2-notice">已经捧到<b>第六级</b>——这条街上认他了。再往上捧也是虚的。</div>';
    } else {
      h += '<div class="p2-med">';
      MEDIA.forEach(function (m) {
        var c = medCost(m.base, fm);
        h += '<button data-med="' + m.k + '" data-mn="' + esc(n) + '"'
          + (S.cash >= c ? '' : ' disabled') + '>'
          + '<b>' + m.n + '</b><i>' + m.sub + '</i><em>' + num(c) + '</em></button>';
      });
      h += '</div><p class="p2-tip">上一档名气 +1，最多六级。名气抬<b>发挥</b>，也抬<b>身价</b>：'
        + '添份子、请回来都跟着涨。名气是捧出来的，也是人自己的，走到哪儿跟到哪儿。</p>';
    }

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
          + '<div class="p2-msub">默契 ' + moOf(n, p)
          + (lieOn(n, p) ? ' · <b style="color:#b03a2e">裂穴中 · 还 ' + lieLeft(n, p) + ' 夜</b>'
            : (duiLv(n, p) ? ' · <b style="color:#9e2b20">对活 ×' + duiLv(n, p) + '</b>' : '')) + '</div></div>'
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
    h += '<div class="p2-sec-t"><b>淤 了</b><span>踢出园子 · 永不再用</span></div>'
      + '<div class="p2-notice">淤了就是把人踢出去：往后永远不能再选他上台，手上有卡也没用。'
      + '淤了就是淤了，收不回来。</div>'
      + '<button class="p2-buy" data-fire="' + esc(n) + '" style="width:100%;padding:10px;margin-bottom:6px">淤 了 · 不 让 他 干 了</button>';
    sheet(h + '</div>');
  }

  /* ---------- 挂匾 / 买设施 ---------- */
  function doPlaque(go) {
    var lv = clamp(S.level | 0, 0, LEVELS.length - 1), nxt = LEVELS[lv + 1];
    if (!nxt) return;
    if (S.sign < nxt.sign || S.cash < nxt.plaque) return;
    if (!go) {
      askYes('挂匾「' + esc(nxt.n) + '」：花 ' + num(nxt.plaque) + ' 洋，座位 ' + S.seats
        + ' → ' + nxt.seats + '，开门门槛涨到 ' + Math.floor(nxt.seats * 0.15) + ' 位。', '挂 匾', function () { doPlaque(1); });
      return;
    }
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
      + '<div class="p2-ban"><b>你是穴头</b>，管一个园子，园名自己起。全服同字号的园子都在<b>榜单</b>上（赚洋、分店两本），'
      + '按累计净利排；戏单页最上面那条就是你的名次，点开看前五十。'
      + '真正跟你抢客的是<b>招牌最接近的十来家</b>——榜是全服的，客是分街的。</div>'
      + '<div class="p2-rule"><b>一、班子只认卡</b>能上台的一对，必须是真搭过的一对；'
      + '而且两个人都得在你班子里——班子只认卡：抽到的演员卡让他进班子，搭档卡（整卡或合璧）让两个人都进班子；'
      + '人市也出卡：买断、撬来、请回、收下别家放出的人，入手就发一张他的演员卡，进图鉴也进班子。'
      + '没卡的人上不了台。侯宝林配郭启儒、马三立配张庆森 / 王凤山 / 赵佩茹，都行；马三立配侯宝林，不行。'
      + '开局不送人，班子多厚，全看手里有什么卡。</div>'
      + '<div class="p2-rule"><b>二、五场怎么排</b>开场·头场·腰·倒二·攒底，权重 0.08 / 0.14 / 0.20 / 0.25 / 0.33。'
      + '攒底一个人占三分之一的权重，他弱整场就弱。开场只能上单口、快板、评书这类一个人的活。'
      + '排好的水牌，按住牌位或右边把手上下拖，能换场次顺序。</div>'
      + '<div class="p2-rule"><b>三、倒二不能压底</b>两场比的是真能落下来的发挥（乘法比，不是五维相加）：'
      + '倒二得比攒底高出一成才算压住，高多少罚多少；底本来就比倒二响，就不罚。'
      + '手里两个强对儿，得挪一个到腰去。</div>'
      + '<div class="p2-rule"><b>四、座位是每晚的算术</b>池子 15 洋人多、雅座 25 洋、单间 40 洋。'
      + '三拨客人互不替代，客流变了最优配比就变。单间每开一间要养伙计——茶房升了才敢多留。</div>'
      + '<div class="p2-rule"><b>五、六个人才开门</b>来的观众不满座位的一成半，今晚回场：票全退、'
      + '结半价车钱、戏台日照样过，人心还掉一档。</div>'
      + '<div class="p2-rule"><b>六、押底是赌眼力</b>开演前押攒底到第几档。赔率按他今晚的真实状态算'
      + '（五维、默契、人心、疲劳全算进去），每局抽水 7%；你看到的概率就是真概率。押中人心 +1，押错 −1。</div>'
      + '<div class="p2-rule"><b>七、八档效果</b>泥了 / 闭住了 / 很温馨 / 小呲牙 / 大咔嚓 / 山崩地 / 兜四角 / 挑房盖。'
      + '山崩地以上触发<b>返场</b>：台下往台上送花篮，一对 100 洋，一般一对、唱得越响越可能上来好几对；'
      + '园子只抽三成台费，七成当场分给演员（不进你的账）。攒底那几位明晚嗓子哑，发挥少 2 点。</div>'
      + '<div class="p2-rule"><b>八、字号与设施</b>招牌攒够了再花匾银挂匾，座位跟着涨，'
      + '40 → 60 → 80 → 120 → 200，票价也涨。门脸拉客流与招牌，茶房压单间成本，'
      + '后台抬整场系数，科班每夜发练功券——练谁你自己挑。</div>'
      + '<div class="p2-rule"><b>九、洋只在这里花</b>洋兑不成杵。洋的去向：挂匾、升设施、添份子、送人上节目、骑一道、街坊走动，还有<b>人市</b>。'
      + '人市不歇：买断、撬人、请回、收人，入手就发一张他的演员卡——进图鉴，也进班子。</div>'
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
      + '<div class="p2-rule"><b>十四、找不到人就搜</b>班子页、选人上面都有一格搜索。'
      + '打一个字就能筛：<b>名字 / 团体 / 他搭过的人</b>都认。'
      + '班子页搜索旁边那个<b>「练功」</b>把全班子摆成一排，谁还差几点、券够不够，点一下就练——不用再翻名单找人了。</div>'
      + '<div class="p2-rule"><b>十五、后台听闲话</b>班子页搜索旁边有个<b>「闲 话」</b>：'
      + '散场以后，谁在背后怎么说谁。<b>只收同过台的人说的话</b>——没在一个台上站过，'
      + '说人家就是编。点一条就换个人说给你听，换一批就全重来。'
      + '说法看两样：<b>两人什么关系</b>（同门、搭档、前辈、后辈、普通同行），'
      + '<b>说话人是什么路子</b>（活好的人挑筋节，话密的人爱絮叨，底厚的人讲规矩，稳的人嫌浮，火旺的人只认掌声）。'
      + '点开一个人也能听到两句：他怎么说别人，别人怎么说他。<b>人越带越多，闲话就越厚。</b></div>'
      + '<div class="p2-rule"><b>十六、群口</b>选人那块上面有<b>「一对 / 群口」</b>两个口子。'
      + '群口是<b>三个人一台</b>：一对搭档加一个人，或者三个都能单口的人。'
      + '火比一对旺，可它占三个人、也腻得快——连着上两三夜就要换。'
      + '一晚最多排一段，排两段台下就接不住了（结算里会告诉你）。</div>'
      + '<div class="p2-rule"><b>十七、越了</b>五段连着使，偶尔会<b>越了</b>：后头某一场跟前头的段子撞了同一路数——'
      + '也许是垫话，也许是包袱，也许是整块活的路子重了。'
      + '越了的那一场怎么使都是白使，扣发挥。结算里会点名「第几场跟第几场撞了垫话」，'
      + '看懂了就把两对调个位、或者换一段路数。</div>'
      + '<div class="p2-rule"><b>十八、开分店</b>园子页最底下是<b>地盘</b>：一块地一套班子、一份水牌。'
      + '第一块新地 <b>1 万</b>、往后每块 <b>2 万</b>，新地摆地 40 座、沾总号两成半招牌。'
      + '开了几块地，<b>每天每块都要开锣</b>，都开过才翻夜；开了几块地，一个人一夜里可以赶场。'
      + '卖地：卖回系统只值三成；<b>地市</b>上卖给同行能自己报价、当面议价——'
      + '地一挂出去就交出去了，不能再开锣，直到下架或者被人买走。</div>'
      + '<div class="p2-rule"><b>十九、名气与上节目</b>点开一个人，能把他送上<b>电台 / 短视频 / 电视台</b>，'
      + '一级一级捧，最多六级。名气抬<b>发挥</b>，也抬<b>身价</b>（添份子、请回来、撬价都跟着涨）。'
      + '名角全服只有一份，被别家记住的人只能按一点五倍撬；撬价三成记到原主账上。</div>'
      + '<div class="p2-rule"><b>二十、成就</b>「更多 → 成就」里一百二十多条，分卡池、园子、两头通三路，'
      + '还有一路<b>藏着的</b>：不写条件，触发了才现形，当场自动进账。'
      + '园子那几条读的是真账——开过几夜、赚过多少、捧过谁、砸过谁，不是另记一套。</div>'
      + '<div class="p2-rule"><b>二十一、人心与淤了</b>人心分五档：死心塌地、服你、还行、有怨气、<b>想走（铁了心要走）</b>。'
      + '人心是<b>按各自那一场</b>算的：开场泥了只扣开场的人，攒底红了只涨攒底的人，绝不拿一场连坐全台；'
      + '而且一回最多掉一档——再没使好，也不会一场就从「还行」摔到想走。'
      + '<b>调场次也定人心</b>：跟昨儿比，把人往后挪（开场→腰、腰→攒底……）是<b>升场</b>，心里痛快，人心 <b>+1</b>；'
      + '往前挪（攒底→倒二、头场→开场……）是<b>降场</b>，心里憋屈，人心 <b>−1</b>；翻夜结算时一并算进人心。'
      + '掉到「想走」还肯上台，不是马上撂挑子：<b>连着六夜同一口气没收心，才不上台</b>。'
      + '这六夜里台上使响、押中、升场、照实外派、掏钱<b>添份子</b>都能把他往回拉（添份子一次抬一档，想走那档最贵，可也降了价）。'
      + '真撂了挑子不上台，点开他添份子能先请回来；再连着<b>三夜</b>还哄不回来，人才走。'
      + '点一下他的表情，气泡头一句就写着他是为什么寒了心：自己包袱使泥了、押底押空了、场子回场了、被挪了场次、外派吃了差价……'
      + '走了的人在「班子」页的<b>「走了的」</b>那一栏里，点开他掏<b>两成身价</b>请回来，回来时人心是「有怨气」。'
      + '点开人最下面有<b>淤了</b>：把人踢出园子，往后永远不能再选他上台——你自己淤过的人永远不能再收。</div>'
      + '<div class="p2-rule"><b>二十二、名声</b>园子在这条街上的口碑，0 ~ 100，起手 50。'
      + '台上一夜：演得好、奇遇顺当就涨；回场、被人砸场子、惹了街坊就掉。'
      + '名声好，客流多，老主顾还会送匾；名声太差，有人闹事、炸穴，台都快搭不住。'
      + '戏单台口和园子页都挂着你现在的名声和称号。行话里还有一种<b>酥粘</b>：粘子坐不住、快要散——'
      + '沾上它接下来几夜实收少 8%、招牌只涨九成；撞上<b>圆粘子</b>把场子兜住，酥粘也就解了。</div>'
      + '<div class="p2-rule"><b>二十三、今夜插曲</b>开锣不总照着水牌走。台上会出岔子（场子凉了、报错活、台下走神、稳住阵脚），'
      + '散场更有<b>两百多桩</b>稀罕事：天时、身子骨、看客、街坊同行、屋宇、衙门、网上、钱物、节日、稀奇古怪……'
      + '桩桩概率都极小，一晚上最多撞上两桩，还得看园子的条件够不够。'
      + '有的动钱，有的动招牌、名声、人心，有的叫人<b>夯了</b>、<b>撇苏了</b>；'
      + '同一件事落到不同园子，看底子、设施、名声和台上是谁，结果可能反过来。结算单上「今夜插曲」一条条写着。</div>'
      + '<div class="p2-rule"><b>二十四、街坊走动</b>园子页最底下是<b>街坊</b>：同字号、招牌最接近的真人有来有往。'
      + '<b>捧场</b>：花小钱结人情，自己得名声和招牌，对方进园子也收一份人情。'
      + '<b>砸场子</b>：花钱去搅对方，砸成了对方名声掉、招牌掉；字号越大越难砸动，失了手钱照花，还败自己的名声。'
      + '帖子递过去，对方下次进园子才领回执（名声、招牌在那边才结算）；一人一天最多出手五次，对同一家园子同一种手段一天只算一次。</div>'
      + '<div class="p2-rule"><b>二十五、演员有情绪</b>班子、详情、水牌上的人换成表情符号：'
      + '生气（急了）都叫<b>夯了</b>，哭了叫<b>撇苏了</b>，心里想走叫<b>想走</b>（还肯上台，连着六夜才撂挑子），'
      + '真收拾东西走了叫<b>一走了之</b>；美了、飘了、乏了、慌了、憋屈各有各的脸。'
      + '点一下那张脸，他会冒个气泡说句心里话。</div>'
      + '<div class="p2-rule"><b>二十六、人市</b>班子页最下面进人市。买断、撬人、换一批、搜人、请回走了的、收下别家放出的，'
      + '入手都发一张他的演员卡（进图鉴，也进班子）；角儿全服只有一份，被别家记住的只能撬；'
      + '人市每天会摆几个正能搭上你手上的人、几个单活、几个缺搭档的。</div>'
      + '<div class="p2-rule"><b>二十七、限量传奇</b>马三立·张庆森是<b>全服限量 20 张</b>的传奇整卡：'
      + '每个包都有一线机会抽中，抽完二十张就再没有了。<b>没抽到整卡，这二位搭不上台</b>；'
      + '抽到了就能使，使出来效果<b>格外响</b>。这两位的<b>身价是常人的两百倍</b>（六十万保底），'
      + '想从别家撬走，得掏一笔天价，撬价也照一点五倍再乘上去。'
      + '而且<b>得等全服有人抽到整卡之后</b>，这二位才会在人市里刷得出来。</div>'
      + '<div class="p2-rule"><b>二十八、身价折线</b>点开任何一位演员，五维下面挂着他的<b>身价折线</b>：'
      + '近十四夜每夜记一笔，涨了红线、跌了绿线；人市行尾也有小折线。身价随名气走，捧得越高线越陡。</div>'
      + '<div class="p2-rule"><b>二十九、后台对活（六关叠垛搭子局）</b>园子页签最右边是<b>「对活」</b>：六关「活局」——从第 1 关「开场」'
      + '（5×4、三层垛 38 张、点醒 2 重排 2）一路到第 6 关「绝活」（6×5、八层垛 76 张、没有点醒）；<b>清盘一关才开下一关</b>。'
      + '<b>一座垛是一格上叠着好几层牌</b>：上层压着下层，只有垛顶那张露着脸——<b>扣着的牌不露字</b>，拆掉顶上那张，下面一张才翻出来，'
      + '翻开之前不知道底下是谁；垛子右下角的 <b>×N</b> 是这垛还剩几张。'
      + '每关从多套垛阵模板里随机抽一局、随机四向镜像，再随机抽真搭档对、随机发到解法步上——<b>对子不挨着放</b>'
      + '（隔着半张桌、在不同垛顶），同一关每一桌摆法、牌面都不同，但每桌都必有一解。'
      + '<b>一张牌是一个角儿</b>：点两张露出且<b>真搭过的人</b>（跟台上认搭档一个理），两张牌之间的路要空着'
      + '（最多拐两下，空着的垛位和场子外头一圈都能绕）。'
      + '第 3 关起有<b>错配陷阱</b>：同一位角儿在台上有两张牌、能跟两位不同的搭档搭；牌对是按解法步发的，'
      + '要是搭错人（把搭档链中间那对先拆了两回），边上的角儿就被晾成单张——剩下的牌凑不成对，就是<b>错配走死</b>，重排也救不回来。'
      + '每关有若干次<b>点醒</b>（亮出一对能连的）和<b>重排</b>（把剩下牌的位置按模板重新码成可解摆法）；'
      + '路走死先自动洗牌一次（只换牌面、位置不动），再走死自动吃一次重排，重排用完仍无路才真正走死。'
      + '<b>半路对上的不算数，整桌全对完（清盘）才结算</b>：桌上班子里的对子<b>对活 +1 层</b>（一对最多 ' + DUI_MAX
      + ' 层，台上使活每层<b>发挥 +' + DUI_BONUS + '</b>，演过一夜消一层）；桌上<b>寒了心</b>的班子人（有怨气 / 想走 / 撂挑子）'
      + '人心 <b>+1</b>，想走与撂挑子那口气当场对开；<b>听腻了</b>的对子压回热身线 ' + FRESH_WARM + ' 夜；'
      + '还落下<b>满堂对活</b>：下一场开锣整台五场各场发挥 <b>+' + MT_BONUS + '</b>；并把这桌的对子身上的裂穴全部说和。'
      + '这些都不进洋也不进杵，全落在班子的人心、听腻、发挥上。</div>'
      + '<div class="p2-rule"><b>三十、裂穴风险</b>后台对活没对完就<b>收手认栽</b>，或走死（错配走死：剩牌配不成对；'
      + '或路绝了、重排也用完了）算<b>散桌</b>：'
      + '没有奖励；桌上的班子对子随机至多 <b>' + LIE_MAX + ' 对</b>闹<b>裂穴</b>——对活凉一层，<b>' + LIE_N
      + ' 夜内不能同上台</b>（排戏单与群口都会自动避开）。说和的路：清盘一桌后台对活（全班子当场说和）、'
      + '给任一方<b>添份子</b>、或者熬过这 ' + LIE_N + ' 夜自己消气。班子页和点开人都会标「裂穴中」。</div>'
      + '<div class="p2-rule"><b>三十一、打赏提醒</b>累计净利每过一档会提一次打赏：'
      + '10 万以内每 1 万提一次；过 10 万到 30 万每 5 万提一次；过 30 万每 10 万提一次。同一档只提一次，不想看就关掉。</div>'
      + '<div class="p2-rule" style="color:#6f6152">欠到 −2000 洋就关张，园子从摆地重来，收藏和杵一分不动。</div>'
      + '</div>');
  }

  /* ---------- 重开 ---------- */
  /* ---------- 重开 ---------- */
  function reset(silent) {
    if (!silent) {
      askYes('重开一局？<br><br>园子里的招牌、洋、人心、设施全清，收藏不动。', '重 开 一 局', function () { reset(true); });
      return;
    }
    var st = window.__qa.state();
    st.park = newState();
    S = st.park;
    G.bet = null; G.tab = 'bill';
    CC = null;
    NEI = { lv: -1, sign: -1, at: 0, n: 0, avg: 0, list: [] };
    BORD = { n: 0, list: [], me: null, at: 0 };
    bust(); persist(); mount(root);
  }

  /* ---------- 引导 ---------- */
  var GUIDE = [
    { t: '先把五场排满', d: '点空的牌位选人。开场只能上一个（单口 / 快板 / 评书），其余四场都得是一对——而且得是真搭过的一对。', sel: '#p2Plates' },
    { t: '攒底最值钱', d: '攒底一个人占三分之一权重，他弱整场就弱；倒二真比他响，他上台接不住。', sel: '#p2Plates .p2-plate.key' },
    { t: '开锣前分座位', d: '点「开锣」，先分池子 / 雅座 / 单间，想赌再押一把攒底。座位押错真会亏。', sel: '#p2Foot' },
    { t: '攒招牌，挂匾升字号', d: '招牌到了再花匾银挂匾，座位就涨。门脸、茶房、后台、科班都在园子页里。', sel: '#p2Nav' },
    { t: '榜都在榜单页', d: '戏单页最上面那条只写你排第几，点一下就跳到榜单：搭档、赚洋、分店三个榜都在这儿。点顶上的园名能改名，名字会挂到榜上。', sel: '#p2Rank' }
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
  /* 水牌拖动：按住牌位片刻，或按住右侧把手，上下拖到别的位置松手 */
  document.addEventListener('pointerdown', function (e) {
    if (!S || !root || G.tab !== 'bill') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('[data-clear]')) return;
    var plate = t.closest('#p2Plates .p2-plate');
    if (!plate || plate.classList.contains('empty')) return;
    var i = +plate.dataset.slot;
    if (t.closest('[data-grip]')) { e.preventDefault(); startDrag(i, e, plate); return; }
    cancelPress();
    var pr = { id: e.pointerId, x: e.clientX, y: e.clientY, plate: plate, slot: i };
    pr.t = setTimeout(function () {
      if (G.press !== pr) return;
      G.press = null;
      if (!S || !root || G.tab !== 'bill' || !plate.isConnected) return;
      startDrag(i, { clientX: pr.x, clientY: pr.y, pointerId: pr.id }, plate);
    }, DRAG_HOLD);
    G.press = pr;
  });
  document.addEventListener('pointermove', function (e) {
    var pr = G.press;
    if (pr && pr.id === e.pointerId
      && (Math.abs(e.clientX - pr.x) > DRAG_SLOP || Math.abs(e.clientY - pr.y) > DRAG_SLOP)) {
      cancelPress();
    }
    var d = G.drag;
    if (!d || d.id !== e.pointerId) return;
    dragMove(e);
    if (d.moved && e.cancelable) e.preventDefault();
  }, { passive: false });
  document.addEventListener('touchmove', function (e) {
    if (G.drag && G.drag.moved && e.cancelable) e.preventDefault();
  }, { passive: false });
  function pointerDone(e, cancel) {
    if (G.press && G.press.id === e.pointerId) cancelPress();
    var d = G.drag;
    if (!d || d.id !== e.pointerId) return;
    endDrag(cancel);
  }
  document.addEventListener('pointerup', function (e) { pointerDone(e, false); });
  document.addEventListener('pointercancel', function (e) { pointerDone(e, true); });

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
    else if (t.id === 'p2Q_train') { SX.train = v; paintTrainList(); }
  });

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (!t.closest('.p2') && !t.closest('.p2-mask')) return;
    if (!S) return;
    if (G.suppressClick && Date.now() < G.suppressClick) { G.suppressClick = 0; return; }
    var emoB = t.closest('[data-emo]');
    if (emoB) { showEmo(emoB, emoB.dataset.emo); return; }
    var oldBub = el('p2Bubble');
    if (oldBub && oldBub.parentNode) oldBub.parentNode.removeChild(oldBub);

    if (t.id === 'p2Gnext') { nextGuide(); return; }
    if (t.closest('[data-skip]')) { revealAll(); return; }
    if (t.closest('[data-pclose]')) { closeSheet(); return; }
    var ccb = t.closest('[data-cc]');
    if (ccb) { ccClick(ccb.dataset.cc); return; }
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
    if (t.id === 'p2Market') { showMarket(); return; }
    if (t.closest('#p2Name')) { showRename(); return; }
    var gb = t.closest('[data-goboard]');
    if (gb) { goBoard(gb.dataset.goboard); return; }
    if (t.closest('#p2Rank')) { goBoard('money'); return; }
    if (t.id === 'p2NameOk') { saveName(); return; }
    var nmb = t.closest('[data-nm]');
    if (nmb) { var nin = el('p2NameIn'); if (nin) nin.value = nmb.dataset.nm; return; }
    if (t.id === 'p2Auto') { autoLineup(); return; }
    var chb = t.closest('[data-cheer]');
    if (chb) { favorAsk(chb.dataset.cheer, 'cheer'); return; }
    var smb = t.closest('[data-smash]');
    if (smb) { favorAsk(smb.dataset.smash, 'smash'); return; }
    if (t.id === 'p2FavGo') { favorAct(t.dataset.fgo, t.dataset.fkind); return; }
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
    if (t.id === 'p2Land') { buyLand(); return; }
    var sellB = t.closest('[data-sell]');
    if (sellB) { sellLand(+sellB.dataset.sell); return; }
    var ldB = t.closest('[data-land]');
    if (ldB) {
      if (ldB.dataset.land === 'add') { buyLand(); return; }
      if (useSpot(+ldB.dataset.land)) { G.tab = 'bill'; render(); }
      return;
    }
    /* 地市：买、还价、挂牌、下架、应价、回绝、撤价、取地 */
    var ldB2 = t.closest('[data-lbuy]');
    if (ldB2) { if (!ldB2.disabled) buyLandAt(ldB2.dataset.lbuy); return; }
    var ldO = t.closest('[data-loffer]');
    if (ldO) { showOffer(ldO.dataset.loffer); return; }
    var ldL = t.closest('[data-llist]');
    if (ldL) { showListLand(+ldL.dataset.llist); return; }
    var ldP = t.closest('[data-lpull]');
    if (ldP) { if (!ldP.disabled) unlistLand(ldP.dataset.lpull); return; }
    var ldT = t.closest('[data-ltake]');
    if (ldT) { takeOffer(+ldT.dataset.ltake); return; }
    var ldD = t.closest('[data-ldeny]');
    if (ldD) { denyOffer(+ldD.dataset.ldeny); return; }
    var ldR = t.closest('[data-ldrop]');
    if (ldR) { dropOffer(ldR.dataset.ldrop); return; }
    var ldG = t.closest('[data-lget]');
    if (ldG) { landTakeBox(true); return; }
    var pmB = t.closest('[data-pmode]');
    if (pmB) {
      G.pmode = pmB.dataset.pmode === 'g3' ? 'g3' : 'pair';
      G.first = null; G.gsel = [];
      paintPick();
      return;
    }
    var gdB = t.closest('[data-gdel]');
    if (gdB) {
      G.gsel = G.gsel || [];
      G.gsel.splice(+gdB.dataset.gdel, 1);
      paintPick();
      return;
    }

    var tr = t.closest('[data-train]');
    if (tr) { if (!tr.disabled) { trainOne(tr.dataset.train); showMan(tr.dataset.train); } return; }
    var med = t.closest('[data-med]');
    if (med) { if (!med.disabled) promote(med.dataset.mn, med.dataset.med); return; }
    var poa = t.closest('[data-poach]');
    if (poa) { if (!poa.disabled) poachMan(poa.dataset.poach); return; }
    var hire = t.closest('[data-hire]');
    if (hire) {
      var H2 = holdOf(hire.dataset.hire);
      if (H2 && H2.uid !== meUid()) { showPoach(hire.dataset.hire); return; }
      buyMan(hire.dataset.hire); return;
    }
    var gft = t.closest('[data-gift]');
    if (gft) { if (!gft.disabled) giftMan(gft.dataset.gift); return; }
    var fir = t.closest('[data-fire]');
    if (fir) { fireMan(fir.dataset.fire); return; }
    var reh = t.closest('[data-rehire]');
    if (reh) { rehireGone(reh.dataset.rehire); return; }
    var lgt = t.closest('[data-letgo]');
    if (lgt) { takeLetgo(lgt.dataset.letgo); return; }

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

    if (t.closest('[data-grip]')) return;
    var slot = t.closest('[data-slot]');
    if (slot) {
      /* 点场次就是进这一场挑人：原排的还在，选中才覆盖；要清空点右上角 × */
      openPick(+slot.dataset.slot);
      return;
    }
  });

  /* 成就读的这一份：现算的（名气、同台、现金）和存档里的计数合在一起。
     放一个口出去，成就表只认这里，不在别处另算。 */
  function parkStats() {
    var st = S.st || {}, fam6 = 0, famMax = 0, palBest = 0;
    Object.keys(S.fame || {}).forEach(function (n) {
      var f = fameOf(n);
      if (f >= 6) fam6++;
      if (f > famMax) famMax = f;
    });
    Object.keys(S.pal || {}).forEach(function (k) {
      var c = S.pal[k] && S.pal[k].c || 0;
      if (c > palBest) palBest = c;
    });
    var lv = S.level || 0;
    return {
      nights: S.nights || 0, win: st.win || 0, back: st.back || 0,
      total: S.total || 0, best: st.best || 0, occ: st.occ || 0, full: st.full || 0,
      enc: st.enc || 0, encPairs: st.encPairs || 0, encMine: st.encMine || 0,
      g3n: st.g3n || 0, g3x2: st.g3x2 || 0, yue: st.yue || 0, yueWin: st.yueWin || 0,
      press: st.press || 0,
      betN: S.bets ? S.bets.n : 0, betW: S.bets ? S.bets.w : 0,
      betNet: S.bets ? S.bets.net : 0,
      betStreak: st.betStreak || 0, betBest: st.betBest || 0,
      poach: S.poach || 0, poachFame: st.poachFame || 0,
      landBuy: st.landBuy || 0, landSell: st.landSell || 0, landList: st.landList || 0,
      landDeal: st.landDeal || 0, landGot: st.landGot || 0,
      lands: (S.spots || []).length || 1,
      med: st.med || 0, fam6: fam6, famMax: famMax,
      ride: S.ride || 0, kept: S.kept || 0,
      rideClean: st.rideClean || 0, caught: st.caught || 0,
      broke: st.broke || 0, comeback: st.comeback || 0,
      allTop: st.allTop || 0, allBad: st.allBad || 0,
      pairOpen: st.pairOpen || 0, soloOpen: st.soloOpen || 0,
      cashMax: st.cashMax || 0, streakMax: st.streakMax || 0,
      inDebt: st.inDebt || 0,
      moneyRank: st.moneyRank || 0, landRank: st.landRank || 0,
      palBest: palBest,
      gift: st.gift || 0, walk: st.walk || 0, rehire: st.rehire || 0, fire: st.fire || 0,
      dui: st.dui || 0, duiClear: st.duiClear || 0, duiCalm: st.duiCalm || 0, duiFail: st.duiFail || 0,
      chase: st.chase || 0, mis: st.mis || 0, leave: st.leave || 0,
      rep: Math.round(repOf()), evt: st.evt || 0,cheer: st.cheerN || 0, smash: st.smashN || 0,
      sign: Math.round(S.sign || 0), level: lv, seats: S.seats || 0,
      streak: S.streak || 0, bestStreak: S.bestStreak || 0,
      cash: Math.round(S.cash || 0), name: S.name || '', day: S.day || 1,
      season: S.season || 1
    };
  }

  /* 过审搭档并进 PARK_DATA 之后叫一声：清掉班子缓存，园子在开着就重画 */
  function dataSync() {
    bust();
    if (root) render();
  }
  window.PARK = {
    mount: mount, paint: render, dataSync: dataSync, state: function () { return S; },
    runNight: runNight, apply: applyResult, reset: reset,
    auto: autoLineup, pairs: allPairs,
    /* 调试/校验用：赔率口径必须和实演对得上 */
    bet: betChance, range: rangeOf, act: act, TH: TH, TIER: TIERNAME,
    press: pressOf, encore: encoreOf, result: showResult,
    mil: showMilestone,
    ride: doRide, rideQuote: rideQuote, rideRisk: rideRisk,
    holds: function () { return HOLD.list; },
    board: function () { pullBoard(); return BORD; },
    stats: parkStats,
    lands: function () { return (S.spots || []).length; },
    /* 调试/校验用：人心、淤了、赶场 */
    moveSlot: moveSlot,
    giftCost: giftCost, gift: giftMan, fire: fireMan, rehire: rehireGone,
    rehireCost: rehireCost, letgoPrice: letgoPrice, letgo: function () { return LGO.list; },
    pullLetgo: pullLetgo, takeLetgo: takeLetgo, canPlay: slCanPlay, chase: chaseScan,
    rep: repOf, repTitle: repTitle, favorCost: favorCost, favorAct: favorAct, favorPull: pullFavor,
    purge: purgeLineup,
    /* v37：情绪、插曲、酥粘、人市发卡 —— 调试/校验用 */
    mood: function (n) { var k = moodOf(n); return { k: k, name: MDEF(k).name, emo: moodEmoji(n), line: moodSay(n), why: moodWhy(n) }; },
    moodOf: moodOf, moodWhy: moodWhy,
    events: function () { return window.PARK_EVENTS || []; },
    grantCard: grantActorCard, cardIdOf: actorCardId,
    stick: function () { return isStick(); }, stickLeft: stickLeft,
    /* v38：限量传奇、身价折线 —— 调试/校验用 */
    priceOf: priceOf, px: function (n) { return pxOf(n); },
    legendOwned: legendOwned, legendPair: isLegendPair, legendDrawn: legendDrawn,
    resetPx: function () { S.px = {}; },
    /* v47/v48/v49：后台对活（六关叠牌连连看）、裂穴、打赏分档 —— 调试/校验用 */
    cc: function () { return CC; }, ccNew: ccNew, ccTap: ccTap, ccLink: ccLink,
    ccLevels: function () { return CC_LEVELS; }, ccPool: function () { return CC_POOL; },
    ccSetLevel: ccSetLevel, ccNext: ccNext, ccHint: ccHintClick, ccShove: ccShoveClick,
    ccMaxLv: ccMaxLv, ccHintText: ccHintText, ccDecodeTpl: ccDecodeTpl, ccPairNames: ccPairNames,
    ccMatchable: ccMatchable, ccTplTiles: ccTplTiles, ccSafePick: ccSafePick,
    rwDue: rwDue, dui: duiLv, duiOf: duiOf, mtOn: mtOn,
    legal: legal, ccFind: ccFind, ccAnyMove: ccAnyMove, ccGeomMove: ccGeomMove, ccNoMove: ccNoMove,
    ccBusy: ccBusy, ccCovered: ccCovered, ccFree: ccFree, ccMovePick: ccMovePick,
    ccTablePairs: ccRosterPairsOnTable,
    ccShuffle: ccDealShuffle, ccReshuffle: ccReshuffle, ccShuffleNames: ccShuffleNames,
    ccAward: ccWinAward, ccWin: ccWin, ccLose: ccLose, ccGiveUp: ccGiveUp,
    lieOn: lieOn, lieLeft: lieLeft, liePartners: liePartners, activeLiePairs: activeLiePairs
  };
})();
