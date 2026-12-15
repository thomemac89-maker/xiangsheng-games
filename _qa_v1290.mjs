import { chromium } from 'playwright';
import fs from 'fs';

const OUT = 'shots_v1290';
fs.mkdirSync(OUT, { recursive: true });
const URL = 'http://127.0.0.1:8814/index.html';
const errors = [];
const results = {};
function ok(name, cond, extra) {
  results[name] = { ok: !!cond, extra };
  if (!cond) errors.push('FAIL ' + name + (extra ? ' :: ' + JSON.stringify(extra) : ''));
}

const browser = await chromium.launch();
async function closeLv(page) {
  try { if (await page.locator('#lvDialog.on').count()) { await page.click('#lvOk'); await page.waitForTimeout(200); } } catch (e) {}
}

async function newPage(seed, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await ctx.route('**/*', route => {
    const u = route.request().url();
    if (u.startsWith('http://127.0.0.1:8814') || u.startsWith('data:') || u === 'about:blank') return route.continue();
    return route.abort();
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 240)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errs.push('CON ' + m.text().slice(0, 200)); });
  await page.addInitScript(({ seed, opts }) => {
    try {
      if (localStorage.getItem('__qa_seeded') === '1') return;
      localStorage.clear();
      localStorage.setItem('__qa_seeded', '1');
      if (seed) localStorage.setItem('xs_cards_v4', JSON.stringify(seed));
      if (opts.annRead) localStorage.setItem('ann_v1215', '1');
    } catch (e) {}
  }, { seed, opts });
  return { ctx, page, errs };
}

/* ---------- A. 开屏致歉 / 云存档指引 / 补偿领取 ---------- */
{
  const seed = { seen: true, man: 100, chu: 0, packs: { classic: 5 }, got: {}, lv: 1, exp: 0, draws: 0, ach: {}, author10: false };
  const { ctx, page, errs } = await newPage(seed, { annRead: false });
  await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(1600);
  const modal = await page.evaluate(() => {
    const m = document.getElementById('annMask');
    return { display: getComputedStyle(m).display, text: m.innerText };
  });
  ok('A1 开屏告玩家书自动弹出', modal.display !== 'none' && /特别特别抱歉/.test(modal.text) && /8888/.test(modal.text) && /20 张十连抽卡包/.test(modal.text) && /搭档江湖/.test(modal.text), modal.display);
  await page.screenshot({ path: OUT + '/apology_modal.png' });
  await page.click('#apClaim');
  await page.waitForTimeout(300);
  const afterClaim = await page.evaluate(() => ({
    man: save.man, ten: save.packs.ten, flag: save.comp1215,
    claimDisp: getComputedStyle(document.getElementById('apClaim')).display,
    doneDisp: getComputedStyle(document.getElementById('apClaimed')).display,
    barSub: document.getElementById('apBarSub').textContent,
    manTxt: document.getElementById('manNum').textContent,
    tenInRail: document.getElementById('packRail').innerText.includes('满堂彩')
  }));
  ok('A2 领取 8888 蔓 + 20 十连包', afterClaim.man === 8988 && afterClaim.ten === 20 && afterClaim.flag === true, afterClaim);
  ok('A3 领取后按钮隐藏/已领取提示', afterClaim.claimDisp === 'none' && afterClaim.doneDisp !== 'none' && afterClaim.manTxt === '8988', afterClaim);
  ok('A4 首页横幅已更新', /补偿已领取/.test(afterClaim.barSub), afterClaim.barSub);

  // 刷新后不再自动弹，且不能重复领
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(900);
  const modal2 = await page.evaluate(() => ({
    disp: getComputedStyle(document.getElementById('annMask')).display,
    man: save.man, ten: save.packs.ten, bar: !!document.getElementById('apologyBar') && getComputedStyle(document.getElementById('apologyBar')).display !== 'none'
  }));
  ok('A5 刷新后不重复弹窗且数值不重复', modal2.disp === 'none' && modal2.man === 8988 && modal2.ten === 20 && modal2.bar, modal2);

  // 首页入口再打开 → 去云存档
  await page.click('#apologyOpen');
  await page.waitForTimeout(200);
  const reopened = await page.evaluate(() => ({
    disp: getComputedStyle(document.getElementById('annMask')).display,
    claimDisp: getComputedStyle(document.getElementById('apClaim')).display
  }));
  ok('A6 首页入口可再次打开且显示已领取', reopened.disp !== 'none' && reopened.claimDisp === 'none', reopened);
  await page.click('#apGoCloud');
  await page.waitForTimeout(500);
  const cloudView = await page.evaluate(() => {
    const rs = document.getElementById('ruleSheet');
    const box = document.getElementById('cloudSaveBox');
    const r = box.getBoundingClientRect();
    return { ruleOn: rs.classList.contains('on'), boxVisible: r.width > 0 && r.height > 0 && r.top >= 0 && r.top < innerHeight, note: rs.innerText.includes('没有开过云存档') };
  });
  ok('A7 去云存档按钮直达云存档区', cloudView.ruleOn && cloudView.boxVisible && cloudView.note, cloudView);
  await page.screenshot({ path: OUT + '/cloud_guide.png' });
  ok('A8 场景A无脚本报错', errs.length === 0, errs);
  await ctx.close();
}

/* ---------- B. 搭档包：无半卡时 25 张、可重开 ---------- */
{
  const seed = { seen: true, man: 0, chu: 10, packs: { classic: 5 }, got: {}, lv: 1, exp: 0, draws: 0, ach: {}, author10: false };
  const { ctx, page, errs } = await newPage(seed, { annRead: true });
  await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => { Math.random = () => 0.5; }); // 不中隐藏、不中半卡
  await page.evaluate(() => document.getElementById('caveEntry').click());
  await page.waitForTimeout(500);
  const grid = await page.evaluate(() => ({
    openBtns: document.querySelectorAll('#pairGrid [data-open]').length,
    txt: document.getElementById('pairGrid').innerText,
    info: document.getElementById('caveApp').innerText.includes('一杵一包 25 张')
  }));
  ok('B1 对台 10 档可开包、文案已改', grid.openBtns === 10 && /一包二十五张/.test(grid.txt) && /25张/.test(grid.txt) && grid.info, grid.openBtns);
  await page.screenshot({ path: OUT + '/cave_pairs.png' });
  await page.click('#pairGrid [data-open="dp1"]');
  await page.waitForTimeout(1200);
  const r1 = await page.evaluate(() => ({
    chu: save.chu, n: lastCards.length, half: !!(save.half && save.half.dp1),
    opOn: document.getElementById('opResult').classList.contains('on'),
    banner: getComputedStyle(document.getElementById('pairHalfBanner')).display,
    pairId: curPack && curPack.pairId, gotCount: Object.keys(save.got).length,
    title: document.getElementById('opResultTitle').textContent
  }));
  ok('B2 1杵开 25 张 + 未中半卡', r1.chu === 9 && r1.n === 25 && r1.half === false && r1.opOn && r1.pairId === 'dp1' && r1.banner === 'none' && r1.gotCount > 0, r1);
  // 再开一包 → 同一对继续开（扣第二杵）
  await closeLv(page);
  await page.click('#opAgain');
  await page.waitForTimeout(1100);
  const r2 = await page.evaluate(() => ({ chu: save.chu, n: lastCards.length, pairId: curPack && curPack.pairId, opOn: document.getElementById('opResult').classList.contains('on') }));
  ok('B3 再开一包继续同一对并扣杵', r2.chu === 8 && r2.n === 25 && r2.pairId === 'dp1' && r2.opOn, r2);
  // 收下回秘境
  await closeLv(page);
  await page.click('#opClose3');
  await page.waitForTimeout(400);
  const r3 = await page.evaluate(() => ({ caveOn: document.getElementById('caveApp').classList.contains('on'), openMask: document.getElementById('openMask').classList.contains('on') }));
  ok('B4 收下后回到水穴', r3.caveOn && !r3.openMask, r3);
  ok('B5 场景B无脚本报错', errs.length === 0, errs);
  await ctx.close();
}

/* ---------- C. 强制中半卡：提示、取影、不可再开该对、可搭对 ---------- */
{
  const seed = { seen: true, man: 0, chu: 5, packs: { classic: 5 }, got: {}, lv: 1, exp: 0, draws: 0, ach: {}, author10: false };
  const { ctx, page, errs } = await newPage(seed, { annRead: true });
  await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => { Math.random = () => 0.01; }); // 隐藏不中(0.01>0.0087)，普通半卡中(0.01<0.0369)，side=a
  await page.evaluate(() => document.getElementById('caveEntry').click());
  await page.waitForTimeout(400);
  await page.click('#pairGrid [data-open="dp2"]');
  await page.waitForTimeout(1200);
  const r1 = await page.evaluate(() => ({
    chu: save.chu, n: lastCards.length, half: save.half && save.half.dp2,
    banner: getComputedStyle(document.getElementById('pairHalfBanner')).display,
    bannerTxt: document.getElementById('pairHalfBanner').innerText
  }));
  ok('C1 开 25 张并中半卡', r1.chu === 4 && r1.n === 25 && r1.half === 'a' && r1.banner !== 'none' && /得一影/.test(r1.bannerTxt), r1);
  await page.screenshot({ path: OUT + '/pair_half_banner.png' });
  await closeLv(page);
  await page.click('#phbGo');
  await page.waitForTimeout(350);
  const r2 = await page.evaluate(() => ({
    dpOn: document.getElementById('dpMask').classList.contains('on'),
    t: document.getElementById('dpT').textContent,
    out: document.getElementById('dpBody').innerText,
    sub: document.getElementById('dpSub').textContent
  }));
  ok('C2 看这一半正确显示', r2.dpOn && /取 一 影/.test(r2.t) && /马三立/.test(r2.out) && /另一半/.test(r2.sub), r2);
  await page.screenshot({ path: OUT + '/pair_half_draw.png' });
  await page.click('#dpClose');
  await closeLv(page);
  await page.click('#opClose3');
  await page.waitForTimeout(400);
  const r3 = await page.evaluate(() => ({
    mergeBtn: !!document.querySelector('#pairGrid [data-merge="dp2"]'),
    openBtn: !!document.querySelector('#pairGrid [data-open="dp2"]'),
    halfTxt: document.querySelectorAll('#pairGrid .dpPool')[1].innerText
  }));
  ok('C3 该对只剩换卡入口、不可再开包', r3.mergeBtn && !r3.openBtn && /一影在手/.test(r3.halfTxt) && /去换卡台换/.test(r3.halfTxt), r3);
  // 强制再开该对：pairOpen 应被拦（直接调用看 toast / 状态不变）
  const blocked = await page.evaluate(() => { pairOpen('dp2'); return { chu: save.chu, half: save.half.dp2 }; });
  ok('C4 已有半卡时禁止再开该对', blocked.chu === 4 && blocked.half === 'a', blocked);
  await page.screenshot({ path: OUT + '/cave_half_state.png' });
  ok('C5 场景C无脚本报错', errs.length === 0, errs);
  await ctx.close();
}

/* ---------- D. 跳转站 ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await ctx.route('**/*', route => {
    const u = route.request().url();
    if (u.startsWith('file:') || u.startsWith('data:')) return route.continue();
    return route.abort();
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 200)));
  await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs-jump/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(400);
  const jump = await page.evaluate(() => ({
    links: [...document.querySelectorAll('a.site')].map(a => a.href),
    text: document.body.innerText,
    overflow: document.documentElement.scrollWidth > innerWidth + 1
  }));
  const need = [
    'https://xiaolin-cards.app.workbuddy.host/?sharecode=6DRUXKP7GH',
    'https://guyun-cards.app.workbuddy.host/?sharecode=2F6KT6XEQY',
    'https://dangjianghu.app.workbuddy.host/?sharecode=FT5CDK2BB6'
  ];
  ok('D1 跳转站三站链接齐全', need.every(u => jump.links.includes(u)) && jump.links.length === 3, jump.links);
  ok('D2 跳转站含致歉/补偿/云存档说明', /特别特别抱歉/.test(jump.text) && /8888/.test(jump.text) && /20/.test(jump.text) && /云存档/.test(jump.text), jump.text.slice(0, 120));
  ok('D3 跳转站无横向溢出/无报错', !jump.overflow && errs.length === 0, { overflow: jump.overflow, errs });
  await page.screenshot({ path: OUT + '/jump_home.png', fullPage: true });
  await ctx.close();
}

await browser.close();
const fails = Object.entries(results).filter(([, v]) => !v.ok);
for (const [k, v] of Object.entries(results)) console.log((v.ok ? 'PASS ' : 'FAIL ') + k + (v.ok ? '' : ' :: ' + JSON.stringify(v.extra)));
console.log('TOTAL', Object.keys(results).length, 'FAIL', fails.length);
if (fails.length) process.exit(1);
