import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
await page.goto('http://127.0.0.1:8932/index.html'); await page.waitForTimeout(3500);
/* 关掉公告与首访免责层 */
await page.evaluate(() => { const a = $('annOk'); if (a) a.click(); const o = $('okBtn'); if (o) o.click(); document.querySelectorAll('.mask,.disclaimer,#annMask').forEach(m => { if (m && m.style) m.style.display = 'none'; }); });
await page.waitForTimeout(300);

/* 1. 详情卡正面 → 翻转到卡背 */
await page.evaluate(() => {
  const s = { lv: 8, exp: 0, got: { 'actor:常贵田': 2 }, draws: 5, ann: 'v9.22', seen: true };
  localStorage.setItem('xs_cards_v4', JSON.stringify(s));
});
await page.reload(); await page.waitForTimeout(3200);
await page.evaluate(() => { const a = $('annOk'); if (a) a.click(); const o = $('okBtn'); if (o) o.click(); document.querySelectorAll('.mask,#annMask').forEach(m => { if (m && m.style) m.style.display = 'none'; }); });
await page.evaluate(() => { const c = ALL.find(x => x.key === 'actor:常贵田'); showDetail(c, [c]); });
await page.waitForTimeout(600);
await page.screenshot({ path: 'v922_detail_front.png' });
await page.evaluate(() => document.querySelector('#detailBody .dcard3d').classList.add('flipped'));
await page.waitForTimeout(700);
await page.screenshot({ path: 'v922_detail_back.png' });
await page.keyboard.press('Escape').catch(() => {});
await page.evaluate(() => { document.querySelectorAll('.sheet').forEach(s => s.classList.remove('on')); });

/* 2. 拉黑管理 */
await page.evaluate(() => {
  save.blacklist = ['actor:常贵田', 'actor:岳云鹏'];
  $('blMgrBtn').click();
});
await page.waitForTimeout(500);
await page.screenshot({ path: 'v922_blacklist.png' });
await page.evaluate(() => { document.querySelectorAll('.sheet').forEach(s => s.classList.remove('on')); });

/* 3. 卡包撕口 */
await page.evaluate(() => { document.querySelectorAll('.sheet').forEach(s => s.classList.remove('on')); document.querySelector('.pack3d').scrollIntoView({ block: 'center' }); });
await page.waitForTimeout(400);
await page.screenshot({ path: 'v922_pack.png' });
await browser.close();
console.log('shots done');
