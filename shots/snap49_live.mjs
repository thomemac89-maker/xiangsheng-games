import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
page.on('pageerror', e => console.log('PAGEERROR', e.message.slice(0, 240)));
const close = () => { const a=$('annOk');if(a)a.click();const o=$('okBtn');if(o)o.click();document.querySelectorAll('.mask,#annMask').forEach(m=>{if(m)m.style.display='none'}) };
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR');
await page.waitForTimeout(3600); await page.evaluate(close);

console.log('ANN', JSON.stringify(await page.evaluate(() => ({display:getComputedStyle($('annMask')).display, visible:$('annMask').classList.contains('on')}))));
console.log('KI', JSON.stringify(await page.evaluate(() => ({
  rare:(ALL.find(c=>c.key==='actor:后天也不能努力')||{}).rare,
  got:save.got['actor:后天也不能努力']||0,
  kiCodex:codexAll().some(c=>c.key==='actor:后天也不能努力'),
  kiPool:poolFor({pool:'mixed'}).some(c=>c.key==='actor:后天也不能努力'),
  codes:Object.keys(REDEEM_CODES)
}))));
/* 新码兑换 */
await page.evaluate(() => { $('redeemInput').value='kiki0415'; $('redeemBtn').click() });
await page.waitForTimeout(400);
console.log('REDEEM', JSON.stringify(await page.evaluate(() => ({got:save.got['actor:后天也不能努力']||0, detail:$('detailSheet').classList.contains('on')}))));
/* 审核落地：新卡/改名/照片 */
console.log('REVIEW', JSON.stringify(await page.evaluate(() => ({
  jiangchao: ALL.some(c=>c.name==='姜朝'),
  liusu: ALL.some(c=>c.name==='刘栗彤'),
  qianPhotoAlbum: (OVR_ALBUM['duo:钱城·隋意']||[]).length,
  swPhoto: (OVR_ALBUM['actor:盛伟']||[]).length,
  jbfPhoto: (OVR_ALBUM['actor:煎饼果子']||[]).length
}))));
console.log('SKY', JSON.stringify(await page.evaluate(() => ({w:$('sky').width,h:$('sky').height}))));
await browser.close();
console.log('live done');
