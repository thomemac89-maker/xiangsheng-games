/* ==========================================================================
   灵动层：手势与数字
   ——只管手感，不碰玩法。挂在最后加载，任何一步失败都不影响页面。
   ========================================================================== */
(function () {
  if (window.__MOTION) return;
  window.__MOTION = 1;

  var doc = document;
  var root = doc.documentElement;
  var main = doc.getElementById('main');
  function $(s, r) { return (r || doc).querySelector(s); }
  function all(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }
  function vib(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { } }

  try { history.scrollRestoration = 'manual'; } catch (e) { }

  /* ---------- ① 按下去的手感 ---------- */
  /* :active 在 iOS 上不可靠，统一用指针事件挂类。按下去立刻收，抬手慢慢弹回。 */
  var pressSel = 'button,.pitem,.p2-mini,.p2-buy,.p2-go,.p2-q,.p2-sh-x,.cnl,.p2-seat,.p2-cheer-b,.tierRow .tp,.manRow';
  doc.addEventListener('pointerdown', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var p = t.closest(pressSel);
    if (!p || p.disabled) return;
    p.classList.add('mPress');
    var off = function () {
      p.classList.remove('mPress');
      doc.removeEventListener('pointerup', off, true);
      doc.removeEventListener('pointercancel', off, true);
    };
    doc.addEventListener('pointerup', off, true);
    doc.addEventListener('pointercancel', off, true);
  }, { passive: true });

  /* ---------- ② 页签滑块 ---------- */
  var tabs = doc.getElementById('tabs');
  var bar = null;
  var lastTab = 0;
  if (tabs) {
    bar = doc.createElement('i');
    bar.className = 'tabInd';
    tabs.appendChild(bar);

    var syncBar = function (anim) {
      var on = $('button.on', tabs);
      if (!on || !bar) return;
      var r = on.getBoundingClientRect();
      var tr = tabs.getBoundingClientRect();
      if (!r.width) return;
      if (!anim) bar.style.transition = 'none';
      bar.style.width = r.width + 'px';
      bar.style.transform = 'translate3d(' + (r.left - tr.left) + 'px,0,0)';
      if (!anim) { void bar.offsetWidth; bar.style.transition = ''; }
    };
    var pending = 0;
    var schedule = function () {
      if (pending) return;
      pending = requestAnimationFrame(function () { pending = 0; syncBar(true); });
    };
    syncBar(false);

    /* app.js 用 classList 切 .on，这里跟着走 */
    if (window.MutationObserver) {
      new MutationObserver(schedule).observe(tabs, { attributes: true, subtree: true, attributeFilter: ['class'] });
    }
    window.addEventListener('resize', function () { syncBar(false); });
    window.addEventListener('orientationchange', function () { setTimeout(function () { syncBar(false); }, 260); });

    /* 换页带方向：往右翻就从右边进来 */
    doc.addEventListener('click', function (e) {
      var b = e.target && e.target.closest && e.target.closest('#tabs button');
      if (!b) return;
      var list = all('#tabs button');
      var i = list.indexOf(b);
      if (i < 0) return;
      var d = i > lastTab ? 1 : (i < lastTab ? -1 : 0);
      lastTab = i;
      if (!d || !main) return;
      main.classList.remove('mInR', 'mInL');
      main.classList.add(d > 0 ? 'mInR' : 'mInL');
    }, true);
  }

  /* ---------- ③ 顶栏随滚动收窄 ---------- */
  if (main) {
    var shrink = function () {
      doc.body.classList.toggle('mScrolled', main.scrollTop > 16);
    };
    main.addEventListener('scroll', shrink, { passive: true });
    shrink();
  }

  /* ---------- ④ 弹层往下拽就收 ---------- */
  var drag = null;
  var draggedAt = 0;
  doc.addEventListener('pointerdown', function (e) {
    if (!e.target || !e.target.closest) return;
    var hd = e.target.closest('.p2-sheet > .p2-sh-hd');
    if (!hd) return;
    var sh = hd.parentNode;
    if (!sh || !sh.classList || !sh.classList.contains('p2-sheet')) return;
    drag = { sh: sh, y: e.clientY, dy: 0, id: e.pointerId, t: Date.now(), moved: false };
    sh.classList.add('mDrag');
    try { hd.setPointerCapture(e.pointerId); } catch (err) { }
  }, { passive: true });

  doc.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dy = Math.max(0, e.clientY - drag.y);
    if (dy > 4) drag.moved = true;
    drag.dy = dy;
    drag.sh.style.setProperty('--dy', dy + 'px');
    drag.sh.style.opacity = String(Math.max(.3, 1 - dy / 420));
  }, { passive: true });

  var endDrag = function (e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    var sh = drag.sh, dy = drag.dy, dt = Date.now() - drag.t;
    var fast = dy / Math.max(1, dt) > 0.85;
    var moved = drag.moved;
    drag = null;
    if (!moved) {
      sh.classList.remove('mDrag');
      sh.style.removeProperty('--dy');
      sh.style.opacity = '';
      return;
    }
    draggedAt = Date.now();
    if (dy > 96 || (fast && dy > 26)) {
      sh.classList.remove('mDrag');
      sh.classList.add('mOut');
      setTimeout(function () {
        var x = sh.querySelector('[data-pclose]') || sh.querySelector('.p2-sh-x');
        if (x) x.click();
        else {
          var m = doc.getElementById('p2Mask');
          if (m) m.classList.remove('on');
        }
        sh.style.removeProperty('--dy');
        sh.style.opacity = '';
      }, 200);
    } else {
      /* 松手没到线：带着速度弹回去。mDrag 里是 transition:none，
         这里用内联过渡顶掉，隔一帧再改值，否则同一个样式计算里改完就归位了 */
      sh.style.transition = 'transform .4s cubic-bezier(.34,1.42,.64,1), opacity .32s ease';
      requestAnimationFrame(function () {
        sh.style.setProperty('--dy', '0px');
        sh.style.opacity = '';
      });
      setTimeout(function () {
        sh.classList.remove('mDrag');
        sh.style.transition = '';
        sh.style.removeProperty('--dy');
        sh.style.opacity = '';
      }, 430);
    }
  };
  doc.addEventListener('pointerup', endDrag, true);
  doc.addEventListener('pointercancel', endDrag, true);

  /* 刚拽完的那一下不算点 */
  doc.addEventListener('click', function (e) {
    if (Date.now() - draggedAt < 320) {
      e.stopPropagation();
      e.preventDefault();
      draggedAt = 0;
    }
  }, true);

  /* ---------- ⑤ 杵数走数 ---------- */
  var cu = doc.getElementById('cuNum');
  if (cu) {
    var shown = 0;
    var busy = false;
    var want = null;
    var readNum = function (s) {
      var n = parseInt(String(s == null ? '' : s).replace(/[^\d-]/g, ''), 10);
      return isNaN(n) ? null : n;
    };
    var put = function (v) { cu.textContent = String(Math.round(v)); };

    var run = function (to) {
      if (busy) { want = to; return; }
      var from = shown, d = Math.abs(to - from);
      if (!d) { put(to); shown = to; return; }
      busy = true;
      cu.classList.remove('mBump');
      void cu.offsetWidth;
      cu.classList.add('mBump');
      var t0 = performance.now();
      var dur = Math.min(720, 220 + d * 3);
      var step = function (now) {
        var p = Math.min(1, (now - t0) / dur);
        var e = 1 - Math.pow(1 - p, 3);
        shown = Math.round(from + (to - from) * e);
        put(shown);
        if (p < 1) requestAnimationFrame(step);
        else {
          put(to); shown = to;
          busy = false;
          setTimeout(function () { cu.classList.remove('mBump'); }, 200);
          /* 走数途中又被改过（抽卡加杵），等这一趟走完再补一趟 */
          if (want !== null && want !== to) { var q = want; want = null; run(q); }
        }
      };
      requestAnimationFrame(step);
    };

    var init = readNum(cu.textContent);
    if (init !== null) shown = init;

    if (window.MutationObserver) {
      new MutationObserver(function () {
        var t = readNum(cu.textContent);
        if (t === null || t === shown) return;
        want = t;
        if (busy) return;
        want = null;
        run(t);
      }).observe(cu, { childList: true, characterData: true, subtree: true });
    }
  }

  /* ---------- ⑥ 到位 ---------- */
  root.classList.add('mReady');

  /* 别的地方想用，留个口子 */
  window.MOTION = { haptic: vib };
})();
