import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');

const URL = 'https://dangjianghu.app.workbuddy.host/?sharecode=FT5CDK2BB6';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const opts = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 };
const errs = [];
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ✔ ' + n); } else { fail++; console.log('  ✘ ' + n + (x ? '  → ' + x : '')); } };

async function player(tag) {
  const ctx = await b.newContext(opts);
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(tag + ':' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(tag + ':' + m.text()); });
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForTimeout(2200);
  return p;
}

const A = await player('A');
const B = await player('B');

console.log('\n【1】两个浏览器都连通云端');
for (const [n, p] of [['A', A], ['B', B]]) {
  const st = await p.evaluate(() => ({ on: DANG_CLOUD.isOn(), btn: document.querySelector('#cloudBtn').textContent, uid: DANG_CLOUD.uid }));
  ok(n + ' 云·通', st.on && st.btn === '云·通', JSON.stringify(st));
}

console.log('\n【2】A 开左面，B 开右面');
const CID = 'p007';
await A.evaluate(id => document.querySelector('.pool.new[data-id="' + id + 'a"]').click(), CID);
await A.waitForTimeout(1600);
const aOpen = await A.evaluate(() => ({
  sub: document.querySelector('.sheet .sub')?.textContent || '',
  side: Object.keys(JSON.parse(localStorage.getItem('DANG_HJ_V2')).halfs)[0]
}));
ok('A 拿到左半', /左半/.test(aOpen.sub), aOpen.sub);
await A.evaluate(() => window.__close());

await B.evaluate(id => document.querySelector('.pool.new[data-id="' + id + 'b"]').click(), CID);
await B.waitForTimeout(1600);
const bOpen = await B.evaluate(() => ({
  sub: document.querySelector('.sheet .sub')?.textContent || '',
  halfs: Object.keys(JSON.parse(localStorage.getItem('DANG_HJ_V2')).halfs)
}));
ok('B 拿到右半', /右半/.test(bOpen.sub), bOpen.sub);
await B.evaluate(() => window.__close());

console.log('\n【3】A 挂上台');
await A.evaluate(() => document.querySelector('#tabs button[data-t="swap"]').click());
await A.waitForTimeout(1500);
await A.evaluate(() => {
  document.querySelector('#nickIn').value = '甲';
  document.querySelector('#nickOk').click();
});
await A.evaluate(() => document.querySelector('#tabs button[data-t="half"]').click());
await A.waitForTimeout(400);
await A.evaluate(() => document.querySelector('[data-offer]').click());
await A.waitForTimeout(2000);
const aOffer = await A.evaluate(() => ({
  sheet: document.querySelector('#mask').className,
  sub: document.querySelector('.sheet .sub')?.textContent || '',
  toast: document.querySelector('#toast')?.textContent || ''
}));
ok('A 挂单成功（已上台或自动对上也行）', /已上台|合璧/.test(aOffer.sub) || /上台|对上/.test(aOffer.toast), JSON.stringify(aOffer));
await A.evaluate(() => window.__close());

console.log('\n【4】B 在台上看到 A 的单并换');
await B.evaluate(() => document.querySelector('#tabs button[data-t="swap"]').click());
await B.waitForTimeout(1800);
const board = await B.evaluate(() => ({
  items: document.querySelectorAll('#brdList .pitem').length,
  txt: document.querySelector('#brdList')?.textContent.replace(/\s+/g, ' ').slice(0, 90) || ''
}));
console.log('  台上:', board.items, board.txt);

await B.evaluate(() => {
  const btn = document.querySelector('#brdList [data-take]');
  if (btn) btn.click();
});
await B.waitForTimeout(2200);
const bJoin = await B.evaluate(() => ({
  title: document.querySelector('.sheet h3')?.textContent || '',
  full: !!document.querySelector('.sheet .dcard.full'),
  cu: +document.querySelector('#cuNum').textContent,
  fulls: Object.keys(JSON.parse(localStorage.getItem('DANG_HJ_V2')).fulls)
}));
ok('B 换到整卡', /合璧/.test(bJoin.title) && bJoin.full, JSON.stringify(bJoin));
ok('整卡入 B 的图鉴', bJoin.fulls.includes('p007'), JSON.stringify(bJoin.fulls));
await B.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/live_3_join.png' });

console.log('\n【5】A 刷新后也拿到整卡');
await A.evaluate(() => document.querySelector('#tabs button[data-t="swap"]').click());
await A.waitForTimeout(2200);
const aAfter = await A.evaluate(() => ({
  fulls: Object.keys(JSON.parse(localStorage.getItem('DANG_HJ_V2')).fulls),
  cu: +document.querySelector('#cuNum').textContent
}));
ok('A 也拿到整卡', aAfter.fulls.includes('p007'), JSON.stringify(aAfter));

console.log('\n运行时报错', JSON.stringify(errs));
console.log('\n通过 ' + pass + ' / 失败 ' + fail);
await b.close();
