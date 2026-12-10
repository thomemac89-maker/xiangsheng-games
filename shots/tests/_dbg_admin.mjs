import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p = await ctx.newPage();
p.on('pageerror', e => console.log('PAGEERR', String(e).slice(0, 160)));
await p.addInitScript(() => {
  setInterval(() => {
    const a = document.getElementById('annMask'); if (a) a.style.display = 'none';
  }, 250);
});
await p.goto('http://127.0.0.1:4220/index.html#admin', { waitUntil: 'load', timeout: 120000 });
await p.waitForTimeout(7000);
const info = await p.evaluate(() => {
  const ar = document.getElementById('adminRoot');
  const tab = document.querySelector('.aTab[data-p="grade"]');
  return {
    hash: location.hash,
    bodyClass: document.body.className,
    adminRootDisplay: ar ? getComputedStyle(ar).display : 'none-node',
    adminRootInline: ar ? ar.getAttribute('style') : '',
    tabFound: !!tab,
    tabRect: tab ? tab.getBoundingClientRect().toJSON() : null,
    tabsVisible: tab ? getComputedStyle(tab).display + '/' + getComputedStyle(tab.parentElement).display : '',
    loginWall: !!document.querySelector('#rvLogin, .rvLogin, #reviewLogin')
  };
});
console.log(JSON.stringify(info, null, 1));
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/ad_video/frames/dbg_admin.png' });
await b.close();
