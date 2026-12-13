import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const URLV = 'https://dangjianghu.app.workbuddy.host/?sharecode=FT5CDK2BB6';
const OUT = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/';
const SAVE = (o) => ({ v: 3, cu: 20, fulls: {}, halfs: {}, offers: {}, rr: {}, pk: {}, day: '', ...o });

const b = await chromium.launch({ channel: 'msedge', headless: true });
const mk = async (uid, save) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(([u, s, n]) => {
    localStorage.setItem('DANG_UID_V1', u);
    localStorage.setItem('DANG_NICK_V1', n);
    localStorage.setItem('DANG_HJ_V3', JSON.stringify(s));
  }, [uid, save, uid === 'liveA' ? '甲' : '乙']);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URLV, { waitUntil: 'load' });
  await p.waitForTimeout(2500);
  return { p, errs };
};

const A = await mk('liveA', SAVE({ halfs: { p010_a: 1 } }));
const cloudA = await A.p.evaluate(() => ({ btn: document.querySelector('#cloudBtn').textContent, on: DANG_CLOUD.isOn(), uid: DANG_CLOUD.uid }));
console.log('A 云', JSON.stringify(cloudA));
await A.p.screenshot({ path: OUT + 'lv_1_packs.png' });

// A 挂单
await A.p.evaluate(() => document.querySelector('#tabs button[data-t="half"]').click());
await A.p.waitForTimeout(400);
await A.p.screenshot({ path: OUT + 'lv_2_half.png' });
await A.p.evaluate(() => document.querySelector('[data-offer]')?.click());
await A.p.waitForTimeout(1500);
const aOff = await A.p.evaluate(() => ({ offers: JSON.stringify(window.__qa.state().offers), full: !!window.__qa.state().fulls.p010 }));
console.log('A 挂单', JSON.stringify(aOff));

// B 换卡台
const B = await mk('liveB', SAVE({ halfs: { p010_b: 1 } }));
await B.p.evaluate(() => document.querySelector('#tabs button[data-t="swap"]').click());
await B.p.waitForTimeout(1800);
await B.p.screenshot({ path: OUT + 'lv_3_swap.png' });
const bBoard = await B.p.evaluate(() => ({
  items: document.querySelectorAll('#boardList .pitem').length,
  txt: document.querySelector('#boardList .pf b')?.textContent,
  btn: document.querySelector('[data-take]')?.textContent
}));
console.log('B 台面', JSON.stringify(bBoard));

await B.p.evaluate(() => document.querySelector('[data-take]')?.click());
await B.p.waitForTimeout(2000);
await B.p.screenshot({ path: OUT + 'lv_4_join.png' });
const bRes = await B.p.evaluate(() => ({ full: !!window.__qa.state().fulls.p010, title: document.querySelector('.dlg h3')?.textContent }));
console.log('B 成交', JSON.stringify(bRes));

// 榜单
await B.p.evaluate(() => window.__close?.());
await B.p.evaluate(() => document.querySelector('#tabs button[data-t="rank"]').click());
await B.p.waitForTimeout(1500);
await B.p.screenshot({ path: OUT + 'lv_5_rank.png' });
const rank = await B.p.evaluate(() => ({ n: document.querySelectorAll('#rankList .pitem').length, txt: document.querySelector('#rankList')?.textContent.replace(/\s+/g, ' ').slice(0, 80) }));
console.log('榜单', JSON.stringify(rank));

console.log('错误A', JSON.stringify(A.errs));
console.log('错误B', JSON.stringify(B.errs));
await b.close();
