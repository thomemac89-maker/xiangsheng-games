import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage();
p.on('pageerror', e => console.log('ERR', e.message, '@', (e.stack || '').match(/index\.html:(\d+:\d+)/)?.[1]));
await p.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html');
await p.waitForTimeout(600);
console.log(await p.evaluate(() => ['shOk','synthEntry','synthList','synthProg','shMask','shName','shTag','shDesc'].map(id => id + ':' + !!document.getElementById(id)).join(' ')));
await b.close();
