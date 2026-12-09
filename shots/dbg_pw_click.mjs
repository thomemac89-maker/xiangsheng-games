/* lineage gate：桌面 + 手机模拟 */
import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium, devices } = req('playwright-core');
const BASE = 'https://xiangsheng-cards.app.workbuddy.host/';

async function testGate(label, page) {
  const errs = [];
  page.on('pageerror', e => errs.push('PAGEERROR: ' + String(e).slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
  await page.goto(BASE + 'lineage.html?sharecode=DGZL52ZCWR', { waitUntil: 'load', timeout: 45000 });
  await page.waitForTimeout(2000);
  const st0 = await page.evaluate(() => {
    const g = document.getElementById('gate');
    const ok = document.getElementById('gateOk');
    const r = ok.getBoundingClientRect();
    const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
    const hit = document.elementFromPoint(cx, cy);
    const chain = []; let n = hit;
    while (n && chain.length < 8) { chain.push((n.id || n.className || n.tagName) + (n.className && typeof n.className === 'string' ? '' : '')); n = n.parentElement; }
    return { gateOff: g.classList.contains('off'), gateVisible: getComputedStyle(g).display !== 'none', okRect: { x: r.x, y: r.y, w: r.width, h: r.height }, hit: hit ? (hit.id || hit.className || hit.tagName) : 'none', hitIsOk: hit === ok || (hit && ok.contains(hit)), chain, viewport: innerWidth + 'x' + innerHeight };
  });
  console.log(label, 'state:', JSON.stringify(st0), 'errs:', errs.slice(0, 6));

  // 填口令 → 真实点击
  await page.fill('#gateInput', 'jizhidejichi');
  await page.click('#gateOk', { timeout: 5000 }).catch(e => errs.push('click: ' + e.message.slice(0, 150)));
  await page.waitForTimeout(2000);
  const st1 = await page.evaluate(() => {
    const g = document.getElementById('gate');
    return { gateOff: g.classList.contains('off'), gateVisible: getComputedStyle(g).display !== 'none', nodesRendered: document.querySelectorAll('#nodes .lnode').length };
  });
  console.log(label, 'after click:', JSON.stringify(st1), 'errs:', errs.slice(0, 10));
}

const b = await chromium.launch({ channel: 'msedge', headless: true });
// 桌面
await testGate('[桌面]', await b.newPage());

// 手机模拟（微信内嵌近似：iPhone UA + 触屏）
const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const mp = await ctx.newPage();
await testGate('[手机]', mp);
await b.close();
