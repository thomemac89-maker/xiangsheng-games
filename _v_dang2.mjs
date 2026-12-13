import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');

const URL = 'file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/dang/index.html';
const ROOT = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/';

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✔ ' + name); }
  else { fail++; console.log('  ✘ ' + name + (extra ? '  → ' + extra : '')); }
}

const b = await chromium.launch({
  channel: 'msedge', headless: true,
  args: ['--force-device-scale-factor=1']
});
const opts = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 };
const errs = [];

async function mkPage(tag) {
  const ctx = await b.newContext(opts);
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(tag + ':' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(tag + '.console:' + m.text()); });
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForTimeout(350);
  return { ctx, p };
}

/* ========== 1. 首屏 ========== */
console.log('\n【1】首屏与卡池');
const A = await mkPage('A');
const pA = A.p;

const meta = await pA.evaluate(() => {
  const g = { pair: 0, actor: 0, work: 0 };
  CARDS.forEach(c => { g[c.g]++; });
  return {
    cards: CARDS.length,
    g,
    photos: Object.keys(PHOTOS).length,
    cu: +document.querySelector('#cuNum').textContent,
    pools: document.querySelectorAll('.pool').length,
    cloudKey: DANG_CLOUD.conf.key,
    cloudOn: DANG_CLOUD.isOn()
  };
});
ok('卡池 1045 张', meta.cards === 1045, meta.cards);
ok('分组 69/880/96', meta.g.pair === 69 && meta.g.actor === 880 && meta.g.work === 96, JSON.stringify(meta.g));
ok('照片池 288 张', meta.photos === 288, meta.photos);
ok('首屏搭档 120 格（138 面分 2 页）', meta.pools === 120, meta.pools);
ok('初始杵 40（30 基准 + 10 签到）', meta.cu === 40, meta.cu);
ok('file:// 下即便填了 key 也判离线', meta.cloudKey.startsWith('wbpk_') && meta.cloudOn === false, meta.cloudKey.slice(0, 12) + '/' + meta.cloudOn);
await pA.screenshot({ path: ROOT + 'dang2_1_pool.png' });

/* ========== 2. 抽卡 ========== */
console.log('\n【2】开台口');
await pA.click('.pool.new');
await pA.waitForTimeout(400);
const d1 = await pA.evaluate(() => ({
  title: document.querySelector('.sheet h3')?.textContent || '',
  sub: document.querySelector('.sheet .sub')?.textContent || '',
  hasHalf: !!document.querySelector('.sheet .dcard.half'),
  hasMiss: !!document.querySelector('.sheet .hole'),
  isTb: !!document.querySelector('.sheet .dcard.tb'),
  hasFace: !!document.querySelector('.sheet .card-face .card-art'),
  cu: +document.querySelector('#cuNum').textContent
}));
ok('弹层有卡名', d1.title.length > 0, d1.title);
ok('弹层出现半卡', d1.hasHalf);
ok('半卡用旧站卡面结构', d1.hasFace);
ok('单卡半卡留缺口', d1.isTb ? d1.hasMiss : true, 'tb=' + d1.isTb);
ok('扣了 1 杵', d1.cu === 39, d1.cu);
await pA.screenshot({ path: ROOT + 'dang2_2_draw.png' });

/* ========== 3. 已开台口不能重复开 ========== */
await pA.evaluate(() => window.__close());
await pA.waitForTimeout(200);
const closedCount = await pA.$$eval('.pool.closed', e => e.length);
ok('台口标记为已开', closedCount === 1, closedCount);

/* ========== 4. 半卡页与交换码 ========== */
console.log('\n【3】半卡与交换码');
await pA.evaluate(() => document.querySelector('#tabs button[data-t="half"]').click());
await pA.waitForTimeout(250);
const h1 = await pA.evaluate(() => ({
  n: document.querySelectorAll('.hcell').length,
  lead: document.querySelector('.hlead')?.textContent || ''
}));
ok('半卡 1 张', h1.n === 1, h1.n);
ok('半卡有名字标注', h1.lead.length > 2, h1.lead);
await pA.screenshot({ path: ROOT + 'dang2_3_half.png' });

await pA.click('.hcell .btn');
await pA.waitForTimeout(350);
const codeA = (await pA.textContent('.sheet .code')).trim();
ok('生成交换码带前缀', /^DP-[PAW]\d{3}-[AB]-[A-Z0-9]{4}$/.test(codeA), codeA);
await pA.screenshot({ path: ROOT + 'dang2_4_code.png' });

/* ========== 5. 两个玩家换卡 ========== */
console.log('\n【4】两人合璧');
await pA.evaluate(() => window.__close());

const B = await mkPage('B');
const pB = B.p;

// A 手上 p005 左半（甲），B 手上 p005 右半（乙）
await pA.evaluate(() => {
  localStorage.setItem('DANG_HJ_V2', JSON.stringify({
    v: 2, cu: 40, pools: { p005a: 1 }, halfs: { p005_a: 1 }, fulls: {}, offers: {},
    day: (() => { const t = new Date(); return t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate(); })()
  }));
});
await pA.reload({ waitUntil: 'load' }); await pA.waitForTimeout(300);
await pB.evaluate(() => {
  localStorage.setItem('DANG_HJ_V2', JSON.stringify({
    v: 2, cu: 40, pools: { p005b: 1 }, halfs: { p005_b: 1 }, fulls: {}, offers: {},
    day: (() => { const t = new Date(); return t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate(); })()
  }));
});
await pB.reload({ waitUntil: 'load' }); await pB.waitForTimeout(300);

await pA.evaluate(() => document.querySelector('#tabs button[data-t="half"]').click());
await pA.waitForTimeout(200);
await pA.click('.hcell .btn');
await pA.waitForTimeout(300);
const codeA2 = (await pA.textContent('.sheet .code')).trim();
console.log('  A 的码:', codeA2);

// B 导入
await pB.evaluate(() => document.querySelector('#tabs button[data-t="swap"]').click());
await pB.waitForTimeout(250);
await pB.fill('#joinIn', codeA2);
await pB.click('#doJoin');
await pB.waitForTimeout(500);
const jr = await pB.evaluate(() => ({
  title: document.querySelector('.sheet h3')?.textContent || '',
  full: !!document.querySelector('.sheet .dcard.full'),
  cu: +document.querySelector('#cuNum').textContent,
  fulls: Object.keys(JSON.parse(localStorage.getItem('DANG_HJ_V2')).fulls).length
}));
ok('合璧成功弹层', /合璧/.test(jr.title), jr.title);
ok('弹层是整卡', jr.full);
ok('合璧返 5 杵（40→45）', jr.cu === 45, jr.cu);
ok('整卡入图鉴', jr.fulls === 1, jr.fulls);
await pB.screenshot({ path: ROOT + 'dang2_5_join.png' });

/* ========== 6. 重复合璧 / 伪造码 ========== */
console.log('\n【5】异常分支');
await pB.evaluate(() => window.__close());
await pB.waitForTimeout(150);
await pB.fill('#joinIn', codeA2);
await pB.click('#doJoin');
await pB.waitForTimeout(300);
const dupToast = await pB.textContent('#toast');
ok('重复合璧被拦', /已经合璧/.test(dupToast), dupToast);

const bad = codeA2.replace(/.$/, d => d === 'A' ? 'B' : 'A');
await pB.fill('#joinIn', bad);
await pB.click('#doJoin');
await pB.waitForTimeout(300);
const badToast = await pB.textContent('#toast');
ok('改过的码被拒', /无效|格式/.test(badToast), badToast);

/* ========== 7. 图鉴 ========== */
console.log('\n【6】图鉴');
await pB.evaluate(() => document.querySelector('#tabs button[data-t="book"]').click());
await pB.waitForTimeout(300);
const bk = await pB.evaluate(() => ({
  cells: document.querySelectorAll('.bcell').length,
  fullCells: document.querySelectorAll('.bcell:not(.half):not(.lock-only)').length,
  total: document.querySelector('.sec span')?.textContent || '',
  barText: [...document.querySelectorAll('.bcell .bar')].slice(0, 3).map(e => e.textContent)
}));
ok('图鉴每页 90 格', bk.cells === 90, bk.cells);
ok('图鉴统计 1/1045', /1 \/ 1045/.test(bk.total), bk.total);
await pB.screenshot({ path: ROOT + 'dang2_6_book.png' });

// 切分组
await pB.evaluate(() => document.querySelector('#bkg button[data-g="work"]').click());
await pB.waitForTimeout(250);
const wbook = await pB.evaluate(() => ({
  cells: document.querySelectorAll('.bcell').length,
  total: document.querySelector('.sec span')?.textContent || ''
}));
ok('作品组首页 90 格', wbook.cells === 90, wbook.cells);
ok('作品 96 张分两页', /1 \/ 2/.test(await pB.evaluate(() => document.querySelector('.pager .pg')?.textContent || '')));

/* ========== 8. 分页 ========== */
console.log('\n【7】分页与随机开');
await pB.evaluate(() => document.querySelector('#tabs button[data-t="pool"]').click());
await pB.waitForTimeout(250);
const pgPair = await pB.evaluate(() => document.querySelector('.pager')?.textContent || '无分页');
ok('搭档 138 面分 2 页', /1 \/ 2/.test(pgPair), pgPair);

await pB.evaluate(() => document.querySelector('#gsw button[data-g="actor"]').click());
await pB.waitForTimeout(300);
const pgActor = await pB.evaluate(() => ({
  pg: document.querySelector('.pager .pg')?.textContent || '',
  cells: document.querySelectorAll('.pool').length
}));
ok('人物 530 面分 5 页', /1 \/ 5/.test(pgActor.pg), pgActor.pg);
ok('单页 120 格', pgActor.cells === 120, pgActor.cells);

for (let i = 0; i < 4; i++) {
  await pB.evaluate(() => {
    const btns = [...document.querySelectorAll('.pager button')];
    const nx = btns.find(b => b.textContent === '下一页' && !b.disabled);
    if (nx) nx.click();
  });
  await pB.waitForTimeout(160);
}
const lastPg = await pB.evaluate(() => ({
  pg: document.querySelector('.pager .pg')?.textContent || '',
  cells: document.querySelectorAll('.pool').length
}));
ok('末页 50 格（530-480）', lastPg.cells === 50, lastPg.cells);

// 随机开：应自动选中本组未开的一格并弹层
await pB.evaluate(() => document.querySelector('#tabs button[data-t="pool"]').click());
await pB.waitForTimeout(150);
await pB.evaluate(() => document.querySelector('#gsw button[data-g="work"]').click());
await pB.waitForTimeout(250);
await pB.click('#rndOpen');
await pB.waitForTimeout(400);
const rnd = await pB.evaluate(() => ({
  hasSheet: !!document.querySelector('.sheet .dcard'),
  title: document.querySelector('.sheet h3')?.textContent || ''
}));
ok('随机开能开出卡', rnd.hasSheet && rnd.title.length > 0, rnd.title);

/* 开放范围：台口只列有影像的卡，没照片的锁在图鉴里 */
const scope = await pB.evaluate(() => {
  const g = { pair: 0, actor: 0, work: 0 };
  CARDS.forEach(c => { if (c.g !== 'actor' || (c.u && PHOTOS[c.u]) || (c.a && ((c.a.p && PHOTOS[c.a.p]) || PHOTOS[c.a.n])) || (c.b && ((c.b.p && PHOTOS[c.b.p]) || PHOTOS[c.b.n]))) g[c.g]++; });
  const btns = [...document.querySelectorAll('#gsw button')].map(x => x.textContent.trim());
  return { open: g, btns, total: CARDS.length };
});
ok('开放 69/265/96（合计 430 张 / 860 面）', scope.open.pair === 69 && scope.open.actor === 265 && scope.open.work === 96, JSON.stringify(scope.open));
ok('分组按钮写开放数', scope.btns.join('|') === '搭档 69|人物 265|作品 96', scope.btns.join('|'));
ok('图鉴仍是全量 1045', scope.total === 1045, scope.total);

/* 重撕一面：扣 1 杵、换不必成、最多 3 次、失败不扣 */
const rr = await pB.evaluate(() => {
  const st = window.__qa.state();
  const keys = Object.keys(st.halfs);
  if (!keys.length) return { err: '手上没有半卡' };
  const cid = keys[0].split('_')[0];
  const before = st.cu, seen = [];
  for (let i = 0; i < 4; i++) {
    window.__qa.reroll(cid);
    const s2 = window.__qa.state();
    seen.push({
      cu: s2.cu,
      n: s2.rr[cid] || 0,
      sides: Object.keys(s2.halfs).filter(k => k.split('_')[0] === cid).length
    });
  }
  return { cid, before, seen };
});
ok('重撕扣杵（3 次各扣 1）', rr.before - 3 === rr.seen[2].cu, JSON.stringify(rr.seen.map(x => x.cu)));
ok('重撕后只剩一面', rr.seen.every(x => x.sides === 1), JSON.stringify(rr.seen.map(x => x.sides)));
ok('重撕第 4 次被拦（不扣杵）', rr.seen[3].cu === rr.seen[2].cu && rr.seen[3].n === 3, JSON.stringify(rr.seen[3]));

/* 一卡两面：自己开了一面，另一面不许自己开 */
const own = await pB.evaluate(() => {
  const st = window.__qa.state();
  const held = Object.keys(st.halfs).map(k => k.split('_')[0]);
  document.querySelector('#tabs button[data-t="pool"]').click();
  const btn = [...document.querySelectorAll('.pool.new')].find(b => {
    const cid = b.dataset.id.slice(0, -1);
    return /^[paw]\d{3}[ab]$/.test(b.dataset.id) && !held.includes(cid);
  });
  if (!btn) return { err: '当前页找不到可开的搭档台口' };
  const pid = btn.dataset.id, cid = pid.slice(0, -1);
  const other = pid.slice(-1) === 'a' ? 'b' : 'a';
  const cu0 = window.__qa.state().cu;
  btn.click();
  const after = document.querySelector('.pool.new[data-id="' + cid + other + '"]');
  if (!after) return { err: '兄弟台口不在当前页 ' + cid + other };
  after.click();
  const t = document.querySelector('#toast')?.textContent || '';
  const st2 = window.__qa.state();
  return { t, cu0, cu1: st2.cu, hasPid: !!st2.pools[cid + other], cuAfterFirst: cu0 - 1 };
});
ok('另一面不许自己开', /另一面/.test(own.t) && own.cu1 === own.cuAfterFirst && !own.hasPid, JSON.stringify(own));await pB.evaluate(() => window.__close());
await pB.screenshot({ path: ROOT + 'dang2_7_pool120.png' });

/* ========== 9. 报错 ========== */
console.log('\n【8】运行时报错');
ok('无 pageerror / console.error', errs.length === 0, errs.join(' | '));

console.log('\n────────────────────');
console.log('通过 ' + pass + ' / 失败 ' + fail);
await b.close();
process.exit(fail ? 1 : 0);
