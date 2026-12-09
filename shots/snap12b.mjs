import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html', { waitUntil: 'networkidle' });
await page.evaluate(() => {
  if(!document.getElementById('mask').classList.contains('hidden'))document.getElementById('okBtn').click();
  window._origGES = gainExpByRarity; gainExpByRarity = () => {}; // 屏蔽升级弹窗干扰截图
});
// 高光时刻截图
await page.evaluate(() => {
  save.quick = true; save.packs.classic = 10; renderPacks();
  const ssr = ALL.find(c => c.rare === 'SSR' && c.name !== '机智的鸡翅');
  let i = 0; window._od = drawCard; drawCard = () => (i++ === 0 ? ssr : ALL.find(c => c.rare === 'N' && c.type === 'actor'));
  startOpen('classic', 10);
});
await page.waitForTimeout(950);
await page.evaluate(() => drawCard = window._od);
await page.screenshot({ path: 'v93_hilight2.png' });
// 查看全部
await page.evaluate(() => $('seeAll').click());
await page.waitForTimeout(1100);
await page.screenshot({ path: 'v93_grid2.png' });
// 特殊包连点流
await page.evaluate(() => { $('openMask').classList.remove('on'); startOpen('master'); });
await page.evaluate(() => { $('pack3d').click(); $('pack3d').click(); $('pack3d').click(); $('pack3d').click(); $('pack3d').click(); });
await page.waitForTimeout(2400);
await page.screenshot({ path: 'v93_staged2.png' });
await browser.close();
