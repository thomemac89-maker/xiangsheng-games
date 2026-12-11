/* v12.91 线上验收：作者手记相册已生效（只读，不写任何云端数据） */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const URL0 = 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
let pass = 0, fail = 0;
const ok = (n, c, extra) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' · ' + n + (c ? '' : '  → ' + JSON.stringify(extra))); };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
await p.goto(URL0 + '&_t=' + Date.now(), { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(8000);
await p.evaluate(() => { const m = document.getElementById('mask'); if (m) { m.style.display = 'none'; m.style.pointerEvents = 'none'; } });

const r1 = await p.evaluate(() => {
  const box = document.getElementById('authorNote'), tr = document.getElementById('anTrack');
  return {
    on: !!box && box.classList.contains('on'),
    cards: tr ? tr.children.length : -1,
    date: (document.getElementById('anDate') || {}).innerText || '',
    dots: document.getElementById('anDots') ? document.getElementById('anDots').children.length : -1,
    hasNav: !!document.getElementById('anPrev') && !!document.getElementById('anNext'),
    txt: tr ? tr.innerText : ''
  };
});
ok('线上作者手记容器显示', r1.on === true);
ok('线上渲染 2 张日签', r1.cards === 2, r1.cards);
ok('线上日期为 12月11日 今天', /^12月11日/.test(r1.date) && r1.date.includes('今天'), r1.date);
ok('线上圆点 2 个、箭头都在', r1.dots === 2 && r1.hasNav === true, [r1.dots, r1.hasNav]);
ok('线上正文含 门户/上班/谱系图', ['门户', '上班', '谱系图'].every(k => r1.txt.includes(k)), r1.txt.slice(0, 30));
ok('线上保留 12-10 七人名单', ['我是鸡翅', '皮克斯', '后天也不能努力'].every(k => r1.txt.includes(k)));

/* 线上翻页一次，确认交互没被混淆打断 */
await p.click('#anNext');
await p.waitForTimeout(800);
const r2 = await p.evaluate(() => ({ date: document.getElementById('anDate').innerText, left: document.getElementById('anTrack').scrollLeft }));
ok('线上点「下一条」翻到 12月10日 昨天', /^12月10日/.test(r2.date) && r2.date.includes('昨天') && r2.left > 10, r2);

ok('线上无 JS 运行时错误', errs.length === 0, errs);
await p.screenshot({ path: 'tests/_v1291_online.png' }).catch(() => { });
console.log(`\n=== ${pass} pass / ${fail} fail ===`);
await b.close();
process.exit(fail ? 1 : 0);
