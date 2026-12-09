import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
const URL = 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
await page.goto(URL);
await page.waitForTimeout(3200);
const out = {};

out.codes = await page.evaluate(() => Object.keys(REDEEM_CODES));
out.before = await page.evaluate(() => Object.keys(save.got).length);
await page.evaluate(() => { $('redeemInput').value='jichi2026all'; $('redeemBtn').click() });
await page.waitForTimeout(400);
out.after = await page.evaluate(() => ({
  got: Object.keys(save.got).length, all: ALL.length,
  kiGot: save.got['actor:后天也不能努力'] || 0,
  masterRedeemed: !!save.redeemed[MASTER_CODE]
}));

// 审核台
await page.goto(URL + '#admin');
await page.reload();
await page.waitForTimeout(2800);
await page.evaluate(() => { $('aKey').value='jiachi2026'; $('aKeyBtn').click() });
await page.waitForTimeout(600);
out.admin = await page.evaluate(() => ({
  addBtns: document.querySelectorAll('#aAddTypes button').length,
  packOpts: document.querySelectorAll('#aPackSel option').length,
  photoBtn: !!$('aPhotoBtn')
}));
out.errors = errors;
console.log(JSON.stringify(out, null, 2));
await browser.close();
