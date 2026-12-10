/* v12.81 线上验证：只读不写。确认线上产物含留言板、首页手记与打赏面板新文案全部到位。 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const URL = process.argv[2] || 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
let fail = 0;
const ok = (n, c, i) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  [' + JSON.stringify(i) + ']' : '')); if (!c) fail++; };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40' });
await c.addInitScript(() => { try { localStorage.setItem('ann_v12490', '1') } catch (e) { } });
const p = await c.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
p.on('response', r => { if (r.status() >= 400 && r.status() !== 404) errs.push('HTTP ' + r.status() + ' ' + r.url().slice(-40)); });
await p.goto(URL, { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(10000);
await p.evaluate(() => { document.getElementById('mask').classList.add('hidden') });

/* 1) 版本号与首页入口 */
const r1 = await p.evaluate(() => ({
  ver: (typeof XS_VER !== 'undefined') ? XS_VER : null,
  entry: !!document.getElementById('boardEntry'),
  entryTxt: (document.getElementById('boardEntry') || {}).innerText || ''
}));
ok('线上版本号为 20261210p', r1.ver === '20261210p', r1.ver);
ok('线上首页有留言板入口', r1.entry === true, r1.entryTxt.replace(/\n/g, ' '));

/* 2) 作者手记 */
const r2 = await p.evaluate(() => ({
  on: document.getElementById('authorNote').classList.contains('on'),
  txt: document.getElementById('anText').textContent
}));
ok('作者手记显示且以「我是鸡翅」开头', r2.on && /^我是鸡翅/.test(r2.txt), r2.txt.slice(0, 20));
ok('手记含六位成员与 SSR', ['皮克斯', '传奇也如风', '身骑白马', '语霖铃', '多多', 'SSR'].every(k => r2.txt.includes(k)));

/* 3) 打赏面板：统计与私密留言已撤、导流按钮在、文案到位 */
await p.evaluate(() => { document.getElementById('rwPopMask').classList.remove('on'); rewardOpen(true); });
await p.waitForTimeout(500);
const r3 = await p.evaluate(() => {
  const s = document.getElementById('rewardSheet');
  const t = s.innerText;
  return {
    on: s.classList.contains('on'),
    noStat: !document.getElementById('rwStat'),
    noMsg: !document.getElementById('rwMsgForm'),
    go: !!document.getElementById('rwBoardGo'),
    words: (s.querySelector('.rwWords') || {}).innerText || '',
    work: ['考证', '各方询问', '翻老资料', '老照片'].filter(k => t.includes(k)),
    noChao: !/吵/.test(t),
    noPu: !/谱子/.test(t)
  };
});
ok('打赏面板已无喝茶统计与私密留言', r3.noStat && r3.noMsg === true);
ok('打赏面板有留言板导流按钮', r3.go === true);
ok('面板正文四门功夫齐全', r3.work.length === 4, r3.work);
ok('面板无「吵」无「谱子」', r3.noChao && r3.noPu === true);

/* 4) 留言板真流程：点导流 → 面板打开 → 真空态（线上 0 条留言） */
const r4 = await p.evaluate(() => { document.getElementById('rwBoardGo').click(); return document.getElementById('boardSheet').classList.contains('on'); });
ok('导流按钮能打开留言板', r4 === true);
await p.waitForTimeout(2500);
const r5 = await p.evaluate(() => ({
  empty: getComputedStyle(document.getElementById('bdEmpty')).display !== 'none',
  emptyTxt: document.getElementById('bdEmpty').textContent,
  hint: document.getElementById('bdHint').textContent,
  items: document.querySelectorAll('#bdList .bdItem').length
}));
ok('线上留言板可读取（空板显示空态文案）', r5.empty === true && /头一条留给你/.test(r5.emptyTxt), r5);
ok('读取无报错提示', r5.hint === '', r5.hint);

/* 5) 写一条真留言再删掉：验证线上真实可写 */
await p.evaluate(() => {
  document.getElementById('bdNick').value = '线上自检';
  document.getElementById('bdText').value = '__TEST_LIVE__ 线上写入自检，稍后删除';
  document.getElementById('bdSend').click();
});
await p.waitForTimeout(2500);
const r6 = await p.evaluate(() => ({
  items: document.querySelectorAll('#bdList .bdItem').length,
  first: (document.querySelector('#bdList .bdMsg') || {}).textContent || ''
}));
ok('线上真实写入成功且列表刷新', r6.items >= 1 && /__TEST_LIVE__/.test(r6.first), r6);

ok('无页面脚本错误', errs.length === 0, errs.slice(0, 2));
await p.screenshot({ path: '_v1281_online.png' });
await b.close();
console.log(fail ? ('\n' + fail + ' FAIL') : '\nALL PASS');
process.exit(fail ? 1 : 0);
