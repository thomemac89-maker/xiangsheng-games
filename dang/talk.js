/* 演员说话 —— 拼句子
   一句话 = 招呼 + 场合 + 垫话 + 收尾，四个池子随机取，互不重复。
   语气由他的五维决定：火高的爱显摆，底厚的爱讲规矩，稳的爱慢条斯理，量大的话密，活高的爱比划。
   场合由园子当前状态决定：今晚上台 / 闲着 / 外头 / 听腻了 / 刚练过 / 没搭档 / 账紧 / 阔了 / 刚演完……
   同一个名字连着点，最近四句不会重样。 */
(function () {
  var TD = window.TALK_DATA || {};
  var GS = window.GOSSIP || {};
  var P = window.PARK_DATA || {};
  var KEY = 'dang.talk.v1';
  var store = read();
  var LAST = {};

  /* 续编的语料并进来，原来的文件不动 */
  (function merge() {
    var TM = window.TALK_MORE || {};
    Object.keys(TM).forEach(function (k) {
      var add = TM[k];
      if (!add) return;
      if (Array.isArray(TD[k])) { TD[k] = TD[k].concat(add); return; }
      if (TD[k] && typeof TD[k] === 'object') {
        Object.keys(add).forEach(function (kk) {
          if (Array.isArray(add[kk])) TD[k][kk] = (TD[k][kk] || []).concat(add[kk]);
        });
      }
    });
  })();

  function read() {
    try {
      var s = localStorage.getItem(KEY);
      if (s) {
        var o = JSON.parse(s);
        if (o && typeof o.heard === 'number') { o.by = o.by || {}; return o; }
      }
    } catch (e) {}
    return { heard: 0, rare: 0, by: {} };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {}
  }

  function dims(n) { var d = P[n]; return (d && d.v) || [10, 10, 10, 10, 10]; }

  /* 0 活　1 量　2 底　3 稳　4 火 —— 谁最高就像谁，同分按这个顺序让位 */
  var TONES = ['act', 'chat', 'senior', 'slow', 'hot'];
  var ORDER = [4, 2, 3, 1, 0];
  function toneOf(n) {
    var v = dims(n), best = -1, bi = 0;
    for (var i = 0; i < ORDER.length; i++) {
      var k = ORDER[i];
      if (v[k] > best) { best = v[k]; bi = k; }
    }
    return TONES[bi];
  }

  function mateOf(n) {
    var d = P[n];
    if (!d || !d.k) return '';
    var ks = Object.keys(P), out = [];
    for (var i = 0; i < ks.length && out.length < 8; i++) {
      if (ks[i] !== n && P[ks[i]] && P[ks[i]].k === d.k) out.push(ks[i]);
    }
    return out.length ? out[(Math.random() * out.length) | 0] : '';
  }

  function fill(s, n, ctx) {
    var d = P[n] || {};
    var p = (d.p && d.p[0]) || '我那半拉';
    var out = String(s)
      .replace(/\{n\}/g, n)
      .replace(/\{p\}/g, p)
      .replace(/\{g\}/g, d.g || '这一行')
      .replace(/\{x\}/g, mateOf(n) || '同行');
    if (!ctx) return out;
    return out.replace(/\{(\w+)\}/g, function (m, k) {
      return ctx[k] === undefined || ctx[k] === null ? m : ctx[k];
    });
  }

  /* 带真数的句子：值取不到（0 或空）就换一句，不说瞎话 */
  function factOf(ctx) {
    if (!ctx) return '';
    var pool = (TD.fact || []).slice();
    while (pool.length) {
      var i = (Math.random() * pool.length) | 0, s = pool.splice(i, 1)[0], miss = false;
      s.replace(/\{(\w+)\}/g, function (_, k) {
        var v = ctx[k];
        if (v === undefined || v === null || v === '' || v === 0 || v === '0') miss = true;
        return '';
      });
      if (!miss) return s;
    }
    return '';
  }

  function pick(pool, key, used) {
    if (!pool || !pool.length) return '';
    var seen = LAST[key] || [];
    for (var t = 0; t < 8; t++) {
      var v = pool[(Math.random() * pool.length) | 0];
      if (seen.indexOf(v) < 0 && (!used || used.indexOf(v) < 0)) {
        var a = LAST[key] || (LAST[key] = []);
        a.push(v);
        if (a.length > 4) a.shift();
        return v;
      }
    }
    return pool[(Math.random() * pool.length) | 0];
  }

  function compose(parts, n, ctx) {
    var seen = [], out = [];
    parts.forEach(function (p) {
      if (!p || seen.indexOf(p) >= 0) return;
      seen.push(p);
      out.push(fill(p, n, ctx));
    });
    return out.join('');
  }

  function bump(n, rare) {
    store.heard++;
    store.by[n] = (store.by[n] || 0) + 1;
    if (rare) store.rare++;
    save();
  }

  /* 场合：只认识 TD.scene 里有的；没有就当闲着 */
  function line(n, scene, ctx) {
    var sc = (TD.scene && TD.scene[scene]) ? scene : 'idle';
    var t = toneOf(n), parts = [], rare = false;

    /* 偶尔不讲短句，讲一整段——这种人最招人听 */
    if (TD.story && TD.story.length && Math.random() < 0.07) {
      var st = pick(TD.story, 'story', []);
      bump(n, true);
      return { text: fill(st, n, ctx), rare: true, story: true, n: n };
    }

    if (Math.random() < 0.5) parts.push(pick(TD.greet, 'g', parts));
    parts.push(pick(TD.scene[sc], 's' + sc, parts));
    if (Math.random() < 0.26) parts.push(factOf(ctx));
    else if (Math.random() < 0.42) parts.push(pick((TD.pad && TD.pad[t]) || [], 'p' + t, parts));
    if (Math.random() < 0.26) parts.push(pick(TD.extra || [], 'e', parts));
    if (Math.random() < 0.10) {
      parts.push(pick(TD.rare, 'r', parts));
      rare = true;
    } else if (Math.random() < 0.85) {
      parts.push(pick(TD.tail, 't', parts));
    }
    /* 招牌话一辈子说一回就够，别三句里冒两回 */
    if (TD.sig && TD.sig[n] && Math.random() < 0.16) {
      var sg = TD.sig[n], hist = LAST['sig' + n] || [];
      if (hist.indexOf(sg) < 0) {
        parts.push(sg);
        hist.push(sg);
        if (hist.length > 6) hist.shift();
        LAST['sig' + n] = hist;
      }
    }
    bump(n, rare);
    return { text: compose(parts, n, ctx), rare: rare, n: n };
  }

  /* 捧他 / 损他 / 问正事 —— 他记得你连着怎么对他 */
  function reply(n, kind, ctx) {
    var t = toneOf(n);
    var att = store.att || (store.att = {});
    var a = att[n] || (att[n] = { p: 0, t: 0, m: 0 });
    var k = (TD.reply && TD.reply[kind]) ? kind : 'ask';

    if (k === 'tease') {
      a.p = 0; a.t++;
      if (a.t >= 3) { k = 'hurt'; a.t = 0; }
    } else if (k === 'praise') {
      a.t = 0; a.p++;
      if (a.p >= 3) { k = 'flatter'; a.p = 0; }
    } else {
      a.p = 0; a.t = 0; a.m++;
      if (a.m >= 6) { k = 'many'; a.m = 0; }
    }

    var parts = [pick(TD.reply[k], 'k' + k, [])];
    if (Math.random() < 0.55) parts.push(pick((TD.pad && TD.pad[t]) || [], 'p' + t, parts));
    if (Math.random() < 0.35) parts.push(pick(TD.tail, 't', parts));
    bump(n, false);
    var text = compose(parts, n, ctx).replace(/\{of\}/g, store.by[n] || 1);
    return { text: text, rare: false, n: n, mood: k };
  }

  function count(n) {
    return { heard: store.heard, rare: store.rare, of: (store.by[n] || 0) };
  }

  /* ---------- 后台闲话 ---------- */
  /* 谁跟谁是什么关系，决定从哪个池子起头、拿什么佐证 */
  function sum(v) { return v[0] + v[1] + v[2] + v[3] + v[4]; }

  function relOf(a, b) {
    var da = P[a] || {}, db = P[b] || {};
    if (da.k && db.k && da.k === db.k) return 'same';
    if (da.p && da.p.indexOf(b) >= 0) return 'mate';
    var ta = sum(dims(a)), tb = sum(dims(b));
    if (ta - tb >= 12) return 'senior';
    if (tb - ta >= 12) return 'junior';
    return 'plain';
  }

  /* 一个人说另一个人：起头 + 看法 + 佐证 +（第三个人）+ 收尾 */
  function gossip(a, b, ctx, pool, opt) {
    if (!a || !b || a === b || !GS.open) return '';
    var short = opt === true || (opt && opt.short);
    var rel = relOf(a, b), t = toneOf(a);
    var op = GS.open[rel] || GS.open.plain || [];
    var tk = (GS.take && GS.take[t]) || [];
    var pf = (GS.proof && (GS.proof[rel] || GS.proof.plain)) || [];
    var tl = GS.tail || [];
    if (!op.length || !tk.length || !tl.length) return '';

    var parts = [], used = [];
    function add(s) {
      if (!s || used.indexOf(s) >= 0) return;
      used.push(s); parts.push(s);
    }
    if (!short && GS.lead && GS.lead.length && Math.random() < 0.42) add(pick(GS.lead, 'gl', used));
    add(pick(op, 'go' + rel, used));
    add(pick(tk, 'gt' + t, used));
    if (Math.random() < (short ? 0.45 : 0.78)) add(pick(pf, 'gp' + rel, used));

    /* 闲话没有不牵连人的：把第三个人拽进来（说自己搭档时不掺外人，口径对不上） */
    if (rel !== 'mate' && Math.random() < 0.28 && GS.chain && GS.chain.length && pool && pool.length > 2) {
      var cand = pool.filter(function (x) { return x && x !== a && x !== b; });
      if (cand.length) {
        var x = cand[(Math.random() * cand.length) | 0];
        var ch = pick(GS.chain, 'gc', used);
        if (ch) { used.push(ch); parts.push(ch.replace(/\{x\}/g, x)); }
      }
    }
    if (!short && GS.mid && GS.mid.length && Math.random() < 0.34) add(pick(GS.mid, 'gm', used));
    add(pick(tl, 'gtl', used));

    var out = parts.map(function (s) {
      return fill(String(s).replace(/\{o\}/g, b), a, ctx);
    }).join('');
    bump(a, false);
    return out;
  }

  function gossipStat() {
    if (!GS.open || !GS.tail) return null;
    var rels = ['plain', 'same', 'mate', 'senior', 'junior'];
    var tones = ['act', 'chat', 'senior', 'slow', 'hot'];
    var combos = 0, frag = 0;
    var lead = (GS.lead || []).length, mid = (GS.mid || []).length;
    rels.forEach(function (r) {
      var o = (GS.open[r] || []).length;
      var p = ((GS.proof && GS.proof[r]) || []).length;
      frag += o + p;
      tones.forEach(function (t) {
        var k = ((GS.take && GS.take[t]) || []).length;
        combos += o * k * (p || 1) * GS.tail.length;
      });
    });
    /* 垫话与转折是可选的，按出现概率折算 */
    var mul = (1 + 0.42 * lead) * (1 + 0.34 * mid);
    return {
      frag: frag + GS.tail.length + ((GS.chain || []).length) + lead + mid,
      combos: Math.round(combos * mul),
      chain: (GS.chain || []).length
    };
  }

  window.TALK = {
    line: line, reply: reply, count: count, tone: toneOf,
    gossip: gossip, rel: relOf,
    /* 调试：看池子多大 */
    pools: function () {
      var n = 0, s = 0, all = 0;
      Object.keys(TD.scene || {}).forEach(function (k) {
        n += TD.scene[k].length; s++; all += TD.scene[k].length;
      });
      ['greet', 'tail', 'rare', 'fact', 'extra', 'story'].forEach(function (k) {
        all += (TD[k] || []).length;
      });
      Object.keys(TD.pad || {}).forEach(function (k) { all += TD.pad[k].length; });
      Object.keys(TD.reply || {}).forEach(function (k) { all += TD.reply[k].length; });
      return {
        scenes: s, sceneLines: n, greet: TD.greet.length, tail: TD.tail.length,
        rare: TD.rare.length, fact: (TD.fact || []).length,
        extra: (TD.extra || []).length, story: (TD.story || []).length,
        lines: all,
        gossip: gossipStat()
      };
    }
  };
})();
