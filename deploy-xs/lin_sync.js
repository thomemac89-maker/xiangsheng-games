/* v12.48 师承跨页面同步：所有页面只改 xs_lineage 这一个数据源，
   修改后用 localStorage + BroadcastChannel + postMessage 通知同源其他页面立即刷新。 */
(function () {
  if (window.XS_LIN_SYNC) return;
  var KEY = 'xs_lin_changed_v1';
  var bus = null;
  try { if (window.BroadcastChannel) bus = new BroadcastChannel(KEY); } catch (e) {}
  var listeners = [];
  function emit(source) {
    var payload = { t: Date.now(), source: source || 'unknown' };
    try { localStorage.setItem(KEY, JSON.stringify(payload)); } catch (e) {}
    if (bus) { try { bus.postMessage(payload); } catch (e) {} }
    try { window.postMessage({ type: KEY, payload: payload }, '*'); } catch (e) {}
    var ev = { type: KEY, detail: payload };
    listeners.forEach(function (fn) { try { fn(payload); } catch (e) {} });
    window.dispatchEvent(new CustomEvent(KEY, { detail: payload }));
  }
  function onStorage(e) {
    if (e.key !== KEY || !e.newValue) return;
    try { var p = JSON.parse(e.newValue); listeners.forEach(function (fn) { try { fn(p); } catch (_) {} }); window.dispatchEvent(new CustomEvent(KEY, { detail: p })); } catch (_) {}
  }
  function onMessage(e) {
    var d = e.data;
    if (d && d.type === KEY && d.payload) {
      listeners.forEach(function (fn) { try { fn(d.payload); } catch (_) {} });
      window.dispatchEvent(new CustomEvent(KEY, { detail: d.payload }));
    }
  }
  window.addEventListener('storage', onStorage);
  window.addEventListener('message', onMessage);
  if (bus) bus.onmessage = onMessage;
  window.XS_LIN_SYNC = {
    notify: emit,
    listen: function (fn) { if (typeof fn === 'function') listeners.push(fn); return function () { listeners = listeners.filter(function (x) { return x !== fn; }); }; },
    key: KEY
  };
})();
