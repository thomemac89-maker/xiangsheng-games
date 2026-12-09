import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console:' + m.text().slice(0, 200)); });
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/xiangsheng-single.html');
await page.waitForTimeout(1800);
const out = {};

// 1. 全卡码存在
out.codes = await page.evaluate(() => Object.keys(REDEEM_CODES));
out.masterCode = await page.evaluate(() => MASTER_CODE);

// 2. 兑换全卡码
out.before = await page.evaluate(() => Object.keys(save.got).length);
await page.evaluate(() => { $('redeemInput').value='jichi2026all'; $('redeemBtn').click() });
await page.waitForTimeout(300);
out.after = await page.evaluate(() => ({
  got: Object.keys(save.got).length,
  all: ALL.length,
  kiGot: (save.got['actor:后天也不能努力'] || 0),
  redeemedAll: !!save.redeemed[MASTER_CODE],
  redeemedKi: !!save.redeemed.KIKI0415
}));

// 3. 全卡码幂等
await page.evaluate(() => { $('redeemInput').value='JICHI2026ALL'; $('redeemBtn').click() });
await page.waitForTimeout(200);
out.idempotent = await page.evaluate(() => Object.keys(save.got).length);

// 4. 审核台三新面板存在
out.adminPanels = await page.evaluate(() => ({
  aAddTypes: !!document.getElementById('aAddTypes'),
  aPackSel: !!document.getElementById('aPackSel'),
  aPhotoBtn: !!document.getElementById('aPhotoBtn')
}));

// 5. 进入审核台
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/xiangsheng-single.html#admin');
await page.reload();
await page.waitForTimeout(1200);
await page.evaluate(() => { $('aKey').value='jiachi2026'; $('aKeyBtn').click() });
await page.waitForTimeout(600);
out.admin = await page.evaluate(() => ({
  addBtns: document.querySelectorAll('#aAddTypes button').length,
  packOpts: document.querySelectorAll('#aPackSel option').length,
  packKeysFn: typeof aPackInit,
  photoFn: typeof photoEditor
}));

// 6. pack override 运行时：给 classic 指定白名单
out.packWhitelist = await page.evaluate(() => {
  const p = PACKS.find(x => x.id === 'classic');
  p._keys = ['actor:侯宝林', 'actor:马三立'];
  const pool = poolFor(p);
  return pool.map(c => c.key);
});

// 7. photos replace + cover 运行时
out.cover = await page.evaluate(() => {
  const c = ALL.find(x => x.name === '侯宝林');
  OVR_ALBUM[c.key] = ['IMG_A', 'IMG_B', 'IMG_C'];
  OVR_COVER[c.key] = 2;
  return coverImg(c);
});

out.errors = errors;
console.log(JSON.stringify(out, null, 2));
await browser.close();
