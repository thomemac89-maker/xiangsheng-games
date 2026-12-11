/* v12.91 首页作者手记改相册式：一天一张 · 左右划/点箭头切换 · 日期与今天昨天标注 · 只留最近 7 条 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:4233';
let pass = 0, fail = 0;
const ok = (n, c, extra) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' · ' + n + (c ? '' : '  → ' + JSON.stringify(extra))); };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await ctx.addInitScript(() => { try { localStorage.setItem('ann_v12871', '1'); localStorage.setItem('xs_disc_ok', '1') } catch (e) { } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e.message).slice(0, 200)));
await p.goto(BASE + '/?sharecode=DGZL52ZCWR', { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(6000);
/* 关掉首屏遮罩，本测试只验手记相册本身 */
await p.evaluate(() => { const m = document.getElementById('mask'); if (m) { m.style.display = 'none'; m.style.pointerEvents = 'none'; } });

/* 1) 结构：容器显示、卡片数、7 条上限 */
const r1 = await p.evaluate(() => {
  const box = document.getElementById('authorNote'), tr = document.getElementById('anTrack');
  return {
    on: !!box && box.classList.contains('on'),
    cards: tr ? tr.children.length : -1,
    total: (typeof AUTHOR_NOTES !== 'undefined') ? AUTHOR_NOTES.length : -1,
    dates: (typeof AUTHOR_NOTES !== 'undefined') ? AUTHOR_NOTES.map(n => n.d) : [],
    w: tr ? tr.clientWidth : 0,
    h: tr ? [...tr.children].map(c => c.offsetHeight) : []
  };
});
ok('作者手记容器显示', r1.on === true);
ok('渲染出 2 张日签', r1.cards === 2, r1.cards);
ok('最新一条在最前（12-11）', r1.dates[0] === '2026-12-11' && r1.dates[1] === '2026-12-10', r1.dates);
ok('数据源不超过 7 条（7 天封顶）', r1.total > 0 && r1.total <= 7, r1.total);
ok('两张卡等高（切换不跳高）', r1.h.length === 2 && r1.h[0] === r1.h[1] && r1.h[0] > 40, r1.h);

/* 2) 首屏日期 = 今天 */
const r2 = await p.evaluate(() => ({
  txt: document.getElementById('anDate').innerText,
  prevDis: document.getElementById('anPrev').disabled,
  nextDis: document.getElementById('anNext').disabled,
  dot: [...document.getElementById('anDots').children].map(i => i.classList.contains('on'))
}));
ok('首屏日期为 12月11日 + 今天', /^12月11日/.test(r2.txt) && r2.txt.includes('今天'), r2.txt);
ok('首屏「上一条」禁用、「下一条」可用', r2.prevDis === true && r2.nextDis === false);
ok('圆点高亮第 1 个', r2.dot[0] === true && r2.dot[1] === false, r2.dot);

/* 3) 点箭头翻到第 2 张 */
await p.click('#anNext');
await p.waitForTimeout(700);
const r3 = await p.evaluate(() => ({
  txt: document.getElementById('anDate').innerText,
  left: document.getElementById('anTrack').scrollLeft,
  w: document.getElementById('anTrack').clientWidth,
  prevDis: document.getElementById('anPrev').disabled,
  nextDis: document.getElementById('anNext').disabled,
  dot: [...document.getElementById('anDots').children].map(i => i.classList.contains('on'))
}));
ok('翻页后日期为 12月10日 + 昨天', /^12月10日/.test(r3.txt) && r3.txt.includes('昨天'), r3.txt);
ok('轨道滚到第 2 屏', Math.abs(r3.left - r3.w) < 6, r3.left + '/' + r3.w);
ok('末页「下一条」禁用、「上一条」可用', r3.nextDis === true && r3.prevDis === false);
ok('圆点高亮第 2 个', r3.dot[1] === true && r3.dot[0] === false, r3.dot);

/* 4) 手势滑动（直接设 scrollLeft，等同用户划） */
await p.evaluate(() => { const t = document.getElementById('anTrack'); t.scrollLeft = 0; });
await p.waitForTimeout(700);
const r4 = await p.evaluate(() => ({ txt: document.getElementById('anDate').innerText, dot: [...document.getElementById('anDots').children].map(i => i.classList.contains('on')) }));
ok('划回第 1 张时日期同步回今天', /^12月11日/.test(r4.txt) && r4.txt.includes('今天'), r4.txt);
ok('划回后圆点回到第 1 个', r4.dot[0] === true, r4.dot);

/* 5) 内容口径 */
const r5 = await p.evaluate(() => document.getElementById('anTrack').innerText);
ok('12-11 提到想采纳但复杂 / 门户 / 上班 / 谱系图', ['采纳', '门户', '上班', '谱系图'].every(k => r5.includes(k)), r5.slice(0, 40));
ok('12-10 原话保留（七人 + SSR）', ['我是鸡翅', '皮克斯', '传奇也如风', '身骑白马', '语霖铃', '多多', '后天也不能努力', 'SSR'].every(k => r5.includes(k)));
ok('无「几乎靠谁一个人」类表述', !/几乎|全靠|一个人扛/.test(r5));
ok('无表情符号', !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(r5));

/* 6) 不遮挡、不溢出 */
const r6 = await p.evaluate(() => {
  const box = document.getElementById('authorNote').getBoundingClientRect();
  const card = document.querySelector('.anCard').getBoundingClientRect();
  return { bw: box.width, bh: box.height, over: card.right - box.right, vw: innerWidth };
});
ok('手记在屏宽内、卡片不溢出容器', r6.bw <= r6.vw && r6.over <= 1, r6);

ok('无 JS 运行时错误', errs.length === 0, errs);

await p.screenshot({ path: 'tests/_v1291_note_1.png', fullPage: false }).catch(() => { });
console.log(`\n=== ${pass} pass / ${fail} fail ===`);
await b.close();
process.exit(fail ? 1 : 0);
