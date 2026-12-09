import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CON ' + m.text()); });
page.on('dialog', async d => { await d.accept(); });

async function passMask() {
  const vis = await page.evaluate(() => !document.getElementById('mask').classList.contains('hidden'));
  if (vis) await page.click('#okBtn');
  await page.waitForTimeout(200);
}

// 场景1：新卡包入池——women包出女演员、mingpiao包出X名票
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html', { waitUntil: 'networkidle' });
await passMask();
const r1 = await page.evaluate(() => {
  save.man += 1000;
  save.packs.women = 3; save.packs.mingpiao = 2;
  const w = [], x = [];
  for (let i = 0; i < 3; i++) { const c = drawCard(PACKS.find(p => p.id === 'women')); w.push(c.name + '(' + c.rare + ')'); }
  for (let i = 0; i < 2; i++) { const c = drawCard(PACKS.find(p => p.id === 'mingpiao')); x.push(c.name + '(' + c.rare + ')'); }
  return { w, x, shopIds: genShop().map(s => s.id) };
});
console.log('场景1 新卡包:', JSON.stringify(r1));
await page.evaluate(() => { document.querySelectorAll('.sheet.on').forEach(s => s.classList.remove('on')) });

// 场景2：成就——十连触发首批成就并给奖励
await page.evaluate(() => {
  save.packs.ten = 1;
  renderPacks();
});
await page.click('[data-open="ten"]', { force: true });
await page.click('#pack3d', { force: true });
await page.waitForTimeout(1300);
const r2 = await page.evaluate(() => ({ ach: Object.keys(save.ach), man: save.man, lv: save.lv }));
console.log('场景2 成就触发:', JSON.stringify(r2));
// 关掉结果页与升级弹窗
await page.evaluate(() => { document.getElementById('lvDialog')?.classList.remove('on') });
await page.click('#opClose3');
await page.evaluate(() => { document.getElementById('lvDialog')?.classList.remove('on') });

// 场景3：功簿面板渲染
await page.click('#achBtn', { force: true });
await page.waitForTimeout(400);
const r3 = await page.evaluate(() => document.querySelectorAll('.achRow').length);
console.log('场景3 功簿行数:', r3);
await page.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/v8-ach.png' });
await page.evaluate(() => { document.getElementById('achSheet').classList.remove('on') });

// 场景4：雷同介绍与新演员抽查（详情页文案）
const r4 = await page.evaluate(() => {
  const names = ['赵魁然', '荷花女', '马贵荣', '周庆典', '赵立同', '何信言'];
  return names.map(n => { const a = ACTORS.find(x => x[0] === n); return n + ':' + a[2] + '|' + a[5].slice(0, 18); });
});
console.log('场景4 抽查:', JSON.stringify(r4, null, 0));

console.log('JS错误:', errs.length ? errs : '无');
await browser.close();
