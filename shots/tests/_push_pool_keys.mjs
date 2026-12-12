import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const logs = [];
p.on('response', async r => { if (r.url().includes('rpc') || r.url().includes('rest')) logs.push(r.status() + ' ' + r.url().slice(0, 90)) });
await p.goto('http://127.0.0.1:4241/', { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(12000);
const info = await p.evaluate(() => ({
  ver: XS_VER,
  all: ALL.length,
  keysSent: ALL.filter(c => c.rare !== 'SH' && c.rare !== 'ki' && !EXCL_KEYS.includes(c.key)).length,
  keyStamp: (() => { try { return localStorage.getItem('xs_keys_ver') } catch (e) { return null } })(),
  rareStamp: (() => { try { return localStorage.getItem('xs_rare_ver') } catch (e) { return null } })
}));
console.log(JSON.stringify(info, null, 1));
await b.close();
