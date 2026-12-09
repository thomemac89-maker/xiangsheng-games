/** 线上 #admin 审查站在 iPhone 15.6 UA 下能否进到登录门（不提交任何账号） */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL = 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin';
const b = await chromium.launch({channel: 'msedge', headless: true});
let fail = 0;
const ok = (n, c, i) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  [' + JSON.stringify(i) + ']' : '')); if (!c) fail++; };
const ctx = await b.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1'});
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await p.goto(URL, {waitUntil: 'load', timeout: 120000});
await p.waitForTimeout(9000);
const st = await p.evaluate(() => {
  const gate = document.getElementById('aGate');
  const cs = gate ? getComputedStyle(gate) : null;
  return {
    ver: XS_VER,
    adminMode: document.body.classList.contains('adminMode'),
    adminRootShown: getComputedStyle(document.getElementById('adminRoot')).display,
    gateVisible: cs ? (cs.display !== 'none' && !gate.classList.contains('ahidden')) : null,
    gateText: gate ? gate.innerText.replace(/\s+/g, ' ').slice(0, 90) : null,
    hasLogin: !!(gate && gate.querySelector('button')),
    cloud: !!cloud, sdk: typeof window.WorkBuddyCloud,
    workbench: typeof window.startReviewWorkbench,
    appHidden: getComputedStyle(document.querySelector('.app')).display,
    scrollable: getComputedStyle(document.documentElement).overflowY
  };
});
console.log('STATE', JSON.stringify(st));
ok('版本=20261209h', st.ver === '20261209h', st.ver);
ok('#admin 进入审核台模式', st.adminMode === true);
ok('审核台容器已显示', st.adminRootShown !== 'none', st.adminRootShown);
ok('登录门渲染出来', st.gateVisible === true);
ok('有登录按钮', st.hasLogin === true);
ok('审查工作台已就位', st.workbench === 'function');
ok('云端可用', st.cloud === true && st.sdk === 'object');
ok('游戏画面已隐藏', st.appHidden === 'none', st.appHidden);
ok('整页可滚动(手机审阅)', st.scrollable === 'auto', st.scrollable);
ok('无页面错误', errs.length === 0, errs.slice(0, 3));
await p.screenshot({path: 'shots/_review_ios156.png', fullPage: false}).catch(() => {});
await b.close();
console.log(fail ? '\n✗ ' + fail + ' 项失败' : '\n✓ 审查站在 15.6 UA 下可进入登录门');
process.exit(fail ? 1 : 0);
