import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

/* 探测新版页面：按站点加载 stage 目录、断云、打印关键状态并截图 */
const STAGE = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/_upg/ui20261229/stage';
const SHOTS = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/_upg/ui20261229/shots';
fs.mkdirSync(SHOTS, { recursive: true });
const SITES = {
  xs: { host: 'xiaolin-cards.app.workbuddy.host', sc: '6DRUXKP7GH' },
  gq: { host: 'guyun-cards.app.workbuddy.host', sc: '2F6KT6XEQY' },
  dang: { host: 'dangjianghu.app.workbuddy.host', sc: 'FT5CDK2BB6' },
  hub: { host: 'xiaolin-hub.app.workbuddy.host', sc: 'FHTOONP6YH' },
};
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json' };
const which = process.argv[2] || 'xs';
const w = +(process.argv[3] || 390), h = +(process.argv[4] || 844);
const s = SITES[which];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600, deviceScaleFactor: 1 });
await ctx.route('**/*', (route) => {
  const u = new URL(route.request().url());
  if (u.hostname === s.host) {
    if (u.pathname.startsWith('/.cloud/')) return route.abort();
    const rel = decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname);
    const fp = path.join(STAGE, which, rel);
    if (fs.existsSync(fp) && fs.statSync(fp).isFile()) return route.fulfill({ status: 200, contentType: MIME[path.extname(fp)] || 'application/octet-stream', body: fs.readFileSync(fp) });
    return route.fulfill({ status: 404, body: 'nf' });
  }
  return route.abort();
});
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|CSP|Refused/i.test(m.text())) errs.push('CONSOLE ' + m.text().slice(0, 160)); });
await page.goto(`https://${s.host}/?sharecode=${s.sc}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
await page.waitForTimeout(2000);
await page.screenshot({ path: path.join(SHOTS, `${which}_${w}.png`) });
/* 点掉首次免责声明 */
const okBtn = page.locator('#okBtn');
if (await okBtn.isVisible().catch(() => false)) { await okBtn.click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(900); }
const lvOk = page.locator('#lvOk');
for (let i = 0; i < 4 && await lvOk.isVisible().catch(() => false); i++) { await lvOk.click({ timeout: 1500 }).catch(() => {}); await page.waitForTimeout(400); }
await page.waitForTimeout(1200);
await page.screenshot({ path: path.join(SHOTS, `${which}_${w}_after.png`) });
const info = await page.evaluate(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && r.bottom > 0 && r.top < innerHeight; };
  const top = [...document.querySelectorAll('body *')].filter(vis).filter((e) => { const cs = getComputedStyle(e); return (cs.position === 'fixed' || cs.position === 'sticky') && +cs.zIndex > 0; }).slice(0, 14).map((e) => e.tagName + '#' + e.id + '.' + String(e.className).slice(0, 40));
  return {
    title: document.title, body: { ...document.body.dataset }, sw: document.documentElement.scrollWidth, iw: innerWidth, sh: document.documentElement.scrollHeight,
    head: !!document.querySelector('.operaHead'), sky: !!document.querySelector('#operaSky'), scene: !!document.querySelector('.playfield'),
    sheetsOn: [...document.querySelectorAll('.on,.mask:not(.hidden),.openMask,.expanded')].map((e) => (e.id || e.className)).slice(0, 10),
    fixedTop: top,
    navBtns: [...document.querySelectorAll('.footNav .navBtn')].map((b) => b.id + ':' + b.textContent.trim().slice(0, 6)),
  };
});
console.log(JSON.stringify(info, null, 1));
console.log('ERRORS:', errs.length ? errs.slice(0, 6).join(' || ') : 'none');
await browser.close();
