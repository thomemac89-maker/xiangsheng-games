import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
for (let run = 1; run <= 4; run++) {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })).newPage();
  page.on('pageerror', e => console.log('PAGEERR', e.message));
  await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html', { waitUntil: 'networkidle' });
  const r = await page.evaluate(async () => {
    if(!document.getElementById('mask').classList.contains('hidden'))document.getElementById('okBtn').click();
    const log = [];
    save.lv = 40; save.packs.shiny = 10; renderPacks();
    window._od = drawCard;
    drawCard = (p) => { const c = window._od(p); log.push(c.rare + '@' + save.packs.shiny); return c; };
    startOpen('shiny');
    $('pack3d').click();
    await new Promise(r => setTimeout(r, 380));
    $('pack3d').click(); $('pack3d').click(); $('pack3d').click();
    await new Promise(r => setTimeout(r, 1400));
    drawCard = window._od;
    return { log, cells: document.querySelectorAll('#stagedGrid .stagedCell').length, packs: save.packs.shiny, draws: save.draws };
  });
  console.log('run' + run, JSON.stringify(r));
  await page.close();
}
await browser.close();
