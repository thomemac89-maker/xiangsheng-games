/** 验证「陈旧页面没有内联 SDK」时的兜底：应当先请求同源 wbc-sdk.js（已降级），cloud 能建起来 */
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');

const ORIGIN = 'http://127.0.0.1:4201';
let html = fs.readFileSync('deploy-xs/index.html', 'utf8');
// 抠掉内联 SDK 块，模拟「微信缓存了老页面 / 内联缺失」
const stripped = html.replace(/<script>([\s\S]*?)<\/script>/g, (m, body) => body.trimStart().startsWith('var WorkBuddyCloud=') ? '<script>/*sdk stripped*/</script>' : m);
if (stripped === html) { console.log('✗ 没找到内联 SDK 块'); process.exit(1); }

const b = await chromium.launch({channel: 'msedge', headless: true});
const ctx = await b.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
const p = await ctx.newPage();
const reqs = [], errs = [];
p.on('request', r => { const u = r.url(); if (u.includes('wbc-sdk') || u.includes('jsdelivr')) reqs.push(u.replace(ORIGIN, '')); });
p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
await p.route('**/index.html', route => route.fulfill({status: 200, contentType: 'text/html; charset=utf-8', body: stripped}));
await p.goto(ORIGIN + '/index.html', {waitUntil: 'load', timeout: 60000});
await p.waitForTimeout(6000);
const st = await p.evaluate(() => ({sdk: typeof window.WorkBuddyCloud, cloud: !!cloud, err: typeof CLOUD_INIT_ERR !== 'undefined' ? CLOUD_INIT_ERR : null, all: ALL.length}));
console.log('请求:', JSON.stringify(reqs));
console.log('状态:', JSON.stringify(st), ' pageerror:', errs.length);
await b.close();
const firstLocal = reqs.findIndex(u => u.startsWith('/wbc-sdk.js'));
const cdnHit = reqs.some(u => u.includes('jsdelivr'));
const ok = firstLocal === 0 && st.sdk === 'object' && st.cloud === true && !cdnHit && errs.length === 0;
console.log(ok ? '\n✓ 兜底走同源降级 SDK，cloud 正常建立，未触碰 CDN' : '\n✗ 兜底行为不符合预期');
process.exit(ok ? 0 : 1);
