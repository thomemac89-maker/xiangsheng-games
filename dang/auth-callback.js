/* 园子穴头模拟器 · 登录回调承接
   只有带 WorkBuddy 授权回调（code + provider=workbuddy）时才动，
   普通访问立刻返回，不加载 SDK、不影响首屏。
   回调地址之所以落在站点根路径，是因为静态站没有 history 回退，
   子路径会 404 把 code 丢掉（Cloud 登录的硬约束）。
   接完就把人送回发起登录的那一页（审查站）。 */
(function () {
  'use strict';
  var u;
  try { u = new URL(location.href); } catch (e) { return; }
  if (!u.searchParams.has('code') && !u.searchParams.has('error')) return;
  var prov = u.searchParams.get('provider');
  if (prov !== 'workbuddy' && prov !== 'wechat') return;

  var CFG = window.DANG_CLOUD_CFG || {};
  var rv = u.searchParams.get('rv');
  var CLEAN = ['code', 'state', 'provider', 'rv'];

  function fallback(msg) {
    var back = u.search || '';
    var paint = function () {
      document.body.innerHTML =
        '<div style="min-height:100vh;display:grid;place-items:center;padding:24px;'
        + 'background:#0e151c;color:#dfe7ee;font-family:system-ui,sans-serif;text-align:center">'
        + '<div><p style="font-size:15px;line-height:1.9">' + msg + '</p>'
        + '<a href="/review.html' + back + '" style="display:inline-block;margin-top:14px;'
        + 'padding:10px 20px;border-radius:10px;background:#c99a4a;color:#3a2500;'
        + 'text-decoration:none;font-weight:700">回审查页重新登录</a></div></div>';
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint);
    else paint();
  }

  function done(url) {
    CLEAN.forEach(function (k) { url.searchParams.delete(k); });
    if (rv === '1') { location.replace('/review.html' + url.search + url.hash); return true; }
    history.replaceState(null, '', url.pathname + url.search + url.hash);
    location.reload();
    return true;
  }

  var s = document.createElement('script');
  s.src = CFG.sdkUrl || 'https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-cloud-sdk@dev/lib/index.global.js';
  s.onerror = function () { fallback('登录组件没加载出来，检查网络后再试。'); };
  s.onload = function () {
    try {
      var cloud = window.WorkBuddyCloud.createWorkBuddyCloud({
        endpoint: CFG.endpoint,
        oauthRelayBaseUrl: CFG.oauthRelayBaseUrl,
        publishableKey: CFG.publishableKey
      });
      var step = (prov === 'wechat' && typeof cloud.auth.handleWechatWebCallback === 'function')
        ? cloud.auth.handleWechatWebCallback()
        : cloud.auth.handleWorkBuddyCallback();
      step.then(function (r) {
        if (r && r.data) { done(u); return; }
        var m = (r && r.error && (r.error.message || r.error.code)) || '';
        fallback('这次登录没走完。' + (m ? '（' + m + '）' : ''));
      }).catch(function () { fallback('登录校验出错，回审查页重新登录。'); });
    } catch (e) { fallback('登录校验出错，回审查页重新登录。'); }
  };
  document.head.appendChild(s);
})();
