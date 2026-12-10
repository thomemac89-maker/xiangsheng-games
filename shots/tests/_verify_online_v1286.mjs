/** v12.86 线上冒烟：文件字节已与本地构建一致，这里只确认线上页面能正常起、入口在、无 JS 报错 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const b = await chromium.launch({channel: 'msedge', headless: true});
let fail = 0;
const ok = (n, c, i) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  [' + JSON.stringify(i) + ']' : '')); if (!c) fail++; };
const ctx = await b.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(e.message));
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR', {waitUntil: 'load', timeout: 120000});
await p.waitForTimeout(7000);
const r = await p.evaluate(() => ({
  hall: !!document.getElementById('mHall'),
  fn: typeof openHallPanel,
  cards: typeof ALL !== 'undefined' ? ALL.length : 0,
  home: !!document.querySelector('.brand, #home, .homeWrap')
}));
console.log(JSON.stringify(r));
ok('线上首页正常渲染', r.home === true, r.home);
ok('换卡大厅入口在', r.hall === true);
ok('大厅函数可调用', r.fn === 'function', r.fn);
ok('卡池加载完整', r.cards > 1500, r.cards);
ok('无 JS 报错', errs.length === 0, errs.slice(0, 3));
await b.close();
console.log(fail ? '\n✗ ' + fail + ' 项失败' : '\n✓ 线上冒烟通过');
process.exit(fail ? 1 : 0);
