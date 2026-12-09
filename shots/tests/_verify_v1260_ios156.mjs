/** 本地构建产物冒烟：版本 / SDK 挂载 / cloud 初始化 / 卡池 / 页面错误 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL = process.argv[2] || 'http://127.0.0.1:4199/index.html';
const b = await chromium.launch({channel: 'msedge', headless: true});
let fail = 0;
const ok = (n, c, i) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  [' + JSON.stringify(i) + ']' : '')); if (!c) fail++; };
const ctx = await b.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1'});
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await p.goto(URL, {waitUntil: 'load', timeout: 120000});
await p.waitForTimeout(6000);
const base = await p.evaluate(() => ({
  ver: XS_VER,
  sdk: typeof window.WorkBuddyCloud,
  cloud: !!cloud,
  rpc: cloud && typeof cloud.database.rpc,
  all: ALL.length,
  hasSDKFlag: typeof CLOUD_HAS_SDK !== 'undefined' ? CLOUD_HAS_SDK : null,
  initErr: typeof CLOUD_INIT_ERR !== 'undefined' ? CLOUD_INIT_ERR : null,
  staticLeft: (document.documentElement.innerHTML.match(/static\{/g) || []).length
}));
console.log('BASE', JSON.stringify(base));
ok('版本=20261209h', base.ver === '20261209h', base.ver);
ok('SDK 已挂载', base.sdk === 'object');
ok('cloud 非空', base.cloud === true, base.initErr);
ok('database.rpc 是函数', base.rpc === 'function');
ok('卡池正常', base.all > 1900, base.all);
ok('无页面错误', errs.length === 0, errs.slice(0, 3));
await b.close();
console.log(fail ? '\n✗ ' + fail + ' 项失败' : '\n✓ 冒烟全过');
process.exit(fail ? 1 : 0);
