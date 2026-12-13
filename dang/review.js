/* 搭档江湖 · 审查站
   口令只存在本机 localStorage，校验在云端函数里做（xs_dp_apply_*_v1）。
   通过 = 这张搭档立刻进所有人的卡池；驳回可以写一句理由，申请人看得到。 */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var KEY = 'DANG_RV_KEY';
  var key = '';
  try { key = localStorage.getItem(KEY) || ''; } catch (e) { }
  var status = 'wait';

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m];
    });
  }
  var tt = null;
  function toast(m) {
    var el = $('#toast');
    el.textContent = m; el.classList.add('on');
    clearTimeout(tt); tt = setTimeout(function () { el.classList.remove('on'); }, 2200);
  }
  function when(t) {
    if (!t) return '';
    var d = new Date(t);
    if (isNaN(d.getTime())) return '';
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return (d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function paintLock() {
    var on = !!key;
    $('#lock').style.display = on ? 'none' : '';
    $('#panel').style.display = on ? '' : 'none';
    if (on) load();
    else $('#stat').textContent = '未解锁';
  }

  function load() {
    $('#list').innerHTML = '<div class="empty">读取中…</div>';
    if (!DANG_CLOUD.isOn()) {
      $('#list').innerHTML = '<div class="empty">云端没连上<br>检查网络再刷新</div>';
      return;
    }
    DANG_CLOUD.reviewList(key, status).then(function (r) {
      if (!r || !r.ok) {
        if (r && r.code === 'key') {
          $('#list').innerHTML = '<div class="empty">口令不对</div>';
          $('#stat').textContent = '口令错';
          return;
        }
        $('#list').innerHTML = '<div class="empty">读不到，稍后再试</div>';
        return;
      }
      var arr = r.list || [];
      $('#stat').textContent = arr.length + ' 条';
      if (!arr.length) {
        $('#list').innerHTML = '<div class="empty">这一栏空着</div>';
        return;
      }
      $('#list').innerHTML = arr.map(function (x) {
        var pa = x.img_a ? '<div class="pic"><img src="' + x.img_a + '" alt=""></div>'
          : '<div class="pic">' + esc(String(x.a || '？').slice(0, 1)) + '</div>';
        var pb = x.img_b ? '<div class="pic"><img src="' + x.img_b + '" alt=""></div>'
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
          + '<div class="d">' + esc(x.d || '（没写简介）') + '</div>'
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
    });
  }

  function act(id, action, note) {
    DANG_CLOUD.review(key, id, action, note).then(function (r) {
      if (r && r.ok) {
        toast(action === 'ok' ? '通过了，已进卡池' : '已驳回');
        load();
      } else if (r && r.code === 'key') toast('口令不对');
      else toast('没成功：' + ((r && r.code) || '网络'));
    });
  }

  $('#keyGo').addEventListener('click', function () {
    var v = ($('#keyIn').value || '').trim();
    if (!v) { toast('先填口令'); return; }
    key = v;
    try { localStorage.setItem(KEY, key); } catch (e) { }
    paintLock();
  });
  $('#keyOut').addEventListener('click', function () {
    key = '';
    try { localStorage.removeItem(KEY); } catch (e) { }
    paintLock();
  });
  $('#keyIn').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') $('#keyGo').click();
  });
  document.querySelectorAll('#tabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      status = b.dataset.s;
      document.querySelectorAll('#tabs button').forEach(function (x) { x.classList.toggle('on', x === b); });
      load();
    });
  });
  $('#reload').addEventListener('click', load);

  if (DANG_CLOUD.ping) DANG_CLOUD.ping().then(paintLock);
  else paintLock();
})();
