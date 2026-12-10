/* v12.83 线上只读自检：确认第七位成员名字为「后天也不能努力」，无「吧」残留 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const URL = 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log('PASS ' + n + (d !== undefined ? '  ' + JSON.stringify(d) : '')); } else { fail++; console.log('FAIL ' + n + '  ' + JSON.stringify(d)); } };

const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = [];
p.on('pageerror', e => errs.push(String(e)));
await p.goto(URL, { waitUntil: 'networkidle', timeout: 90000 });
await p.waitForTimeout(2500);

const r = await p.evaluate(() => {
  const sheet = document.getElementById('rewardSheet');
  const txt = sheet ? sheet.innerText : '';
  const an = (document.getElementById('anText') || {}).textContent || '';
  return {
    ver: (window.XS_VER || '') || (/XS_VER='([^']+)'/.exec(document.documentElement.innerHTML) || [])[1] || '',
    hasName: txt.includes('后天也不能努力'),
    hasBa: /努力吧/.test(txt),
    anName: an.includes('后天也不能努力'),
    anBa: /努力吧/.test(an),
    anText: an,
    teams: ['鸡翅', '皮克斯', '传奇也如风', '身骑白马', '语霖铃', '多多', '后天也不能努力'].filter(n => txt.includes(n)),
    sign: ((document.querySelector('#rewardSheet .rwSign') || {}).textContent || '').trim(),
    words: (document.querySelector('#rewardSheet .rwWords') || {}).innerText || ''
  };
});

ok('线上版本号为 20261210r', /20261210r/.test(r.ver), r.ver);
ok('面板名单为「后天也不能努力」（无「吧」）', r.hasName === true && r.hasBa === false, { hasName: r.hasName, hasBa: r.hasBa });
ok('首页作者手记同为「后天也不能努力」（无「吧」）', r.anName === true && r.anBa === false, r.anText.slice(0, 60));
ok('七位成员在面板全部出现', r.teams.length === 7, r.teams);
ok('落款为「鸡翅」', r.sign.includes('鸡翅'), r.sign);
ok('面板无「蔓最大的／不愿露名」', !/蔓最大的|不愿露名|不肯露名/.test(r.words));
ok('页面无脚本错误', errs.length === 0, errs.slice(0, 2));

await b.close();
console.log(fail === 0 ? ('ALL PASS ' + pass + '/' + (pass + fail)) : ('FAILED ' + fail));
process.exit(fail === 0 ? 0 : 1);
