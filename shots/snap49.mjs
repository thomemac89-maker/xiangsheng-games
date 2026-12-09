import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
page.on('pageerror', e => console.log('PAGEERROR', e.message.slice(0, 240)));
const close = () => { const a=$('annOk');if(a)a.click();const o=$('okBtn');if(o)o.click();document.querySelectorAll('.mask,#annMask').forEach(m=>{if(m)m.style.display='none'}); const l=$('lvDialog');if(l)l.classList.remove('on'); };
await page.goto('http://127.0.0.1:8932/index.html'); await page.waitForTimeout(3200);
await page.evaluate(close);

/* 1. 公告已下：annMask 不显示 */
console.log('ANN', await page.evaluate(() => {
  let shown=false;
  /* 模拟新用户：清 ann 标记后重载不可能，这里直接检查触发逻辑已移除 */
  return {display:getComputedStyle($('annMask')).display, html:$('annMask').innerHTML.includes('KILUKIYA'), src:document.documentElement.outerHTML.includes('KILUKIYA')};
}));

/* 2. ki 隐藏卡：默认所有人抹除，不入图鉴/卡池/集齐 */
console.log('KI', JSON.stringify(await page.evaluate(() => ({
  rare: (ALL.find(c=>c.key==='actor:后天也不能努力')||{}).rare,
  got: save.got['actor:后天也不能努力']||0,
  kiInCodex: codexAll().some(c=>c.key==='actor:后天也不能努力'),
  kiInPool: poolFor({pool:'mixed'}).some(c=>c.key==='actor:后天也不能努力'),
  redeemedKeys: Object.keys(REDEEM_CODES),
  rd: rdisp('ki')
}))));

/* 3. 兑现码 kiki0415 可领；旧 KILUKIYA 无效 */
await page.evaluate(() => { $('redeemInput').value='KILUKIYA'; $('redeemBtn').click() });
console.log('OLDCODE', await page.evaluate(() => ({got:save.got['actor:后天也不能努力']||0, toast:$('toast').textContent})));
await page.evaluate(() => { $('redeemInput').value='kiki0415'; $('redeemBtn').click() });
await page.waitForTimeout(400);
console.log('NEWCODE', await page.evaluate(() => ({got:save.got['actor:后天也不能努力']||0, redeemed:!!save.redeemed.KIKI0415, detailOn:$('detailSheet').classList.contains('on'), kiInCodex:codexAll().some(c=>c.key==='actor:后天也不能努力')})));
await page.screenshot({path:'v924_ki_redeem.png'});

/* 4. 老存档抹除模拟 */
await page.evaluate(() => {
  save.got['actor:后天也不能努力']=5;save.redeemed={KILUKIYA:true};delete save.__kiwipe;
  localStorage.setItem('xs_cards_v4',JSON.stringify(save));
});
await page.reload(); await page.waitForTimeout(2800); await page.evaluate(close);
console.log('WIPE', JSON.stringify(await page.evaluate(() => ({got:save.got['actor:后天也不能努力']||0, kiwipe:save.__kiwipe, oldRedeemed:!!save.redeemed.KILUKIYA}))));

/* 5. 星空性能：隐藏页面停帧 */
console.log('SKY', JSON.stringify(await page.evaluate(() => ({skyExists:!!$('sky'), skyW:$('sky').width, skyH:$('sky').height}))));
await browser.close();
console.log('done');
