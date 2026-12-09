/** 线上终验：版本 / SDK / cloud / 卡池 / 排行榜 / 页面错误 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL = 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const b = await chromium.launch({channel: 'msedge', headless: true});
let fail = 0;
const ok = (n, c, i) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  [' + JSON.stringify(i) + ']' : '')); if (!c) fail++; };
const ctx = await b.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1'});
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await p.goto(URL, {waitUntil: 'load', timeout: 120000});
await p.waitForTimeout(8000);
const base = await p.evaluate(() => ({
  ver: XS_VER, sdk: typeof window.WorkBuddyCloud, cloud: !!cloud,
  rpc: cloud && typeof cloud.database.rpc, all: ALL.length,
  staticLeft: (document.documentElement.innerHTML.match(/static\{/g) || []).length,
  lbEntry: !!document.getElementById('lbTopEntry'),
  trade: typeof openTradePick, errFn: typeof tradeErr
}));
console.log('LIVE', JSON.stringify(base));
ok('线上版本=20261209h', base.ver === '20261209h', base.ver);
ok('SDK 已挂载', base.sdk === 'object');
ok('cloud 非空', base.cloud === true);
ok('database.rpc 可调', base.rpc === 'function');
ok('卡池正常', base.all > 1900, base.all);
ok('页面里已无 static 块', base.staticLeft === 0);
ok('排行榜入口仍在', base.lbEntry === true);
ok('换卡函数就位', base.trade === 'function' && base.errFn === 'function');
const rpc = await p.evaluate(async () => {
  try {
    const r = await cloud.database.rpc('xs_leaderboard_v2', {p_metric: 'cards', p_limit: 3, p_code: null});
    return {err: r && r.error ? String(JSON.stringify(r.error)).slice(0, 120) : null, rows: (r && r.data && r.data.rows || []).length, total: r && r.data && r.data.total};
  } catch (e) { return {err: String(e).slice(0, 120)}; }
});
console.log('RPC', JSON.stringify(rpc));
ok('线上 RPC 通', !rpc.err && rpc.rows > 0, rpc);
ok('无页面错误', errs.length === 0, errs.slice(0, 3));
await b.close();
console.log(fail ? '\n✗ ' + fail + ' 项失败' : '\n✓ 线上终验全过');
process.exit(fail ? 1 : 0);
