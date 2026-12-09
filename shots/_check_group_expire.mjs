import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 200)));

await p.addInitScript(() => { try { localStorage.setItem('ann_v12490', '1'); } catch (e) { } });

// 把过期日改成过去，验证守卫是否生效
await p.route('**/index.html*', async route => {
  let html = fs.readFileSync('C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html', 'utf8');
  const before = html;
  html = html.replace('data-expire="2026-12-15"', 'data-expire="2026-12-01"');
  if (html === before) console.log('!! 替换失败，未找到 data-expire 属性');
  await route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
});

await p.goto('http://127.0.0.1:4193/index.html?sharecode=DGZL52ZCWR', { waitUntil: 'load', timeout: 60000 });
await p.waitForTimeout(2600);

await p.evaluate(() => {
  const e = document.getElementById('annMask'); if (e) { e.style.display = 'none'; }
  document.querySelectorAll('.mask,.sheet,.fxMask').forEach(m => { m.classList.remove('on'); if (m.id !== 'groupSheet') m.style.display = 'none'; });
  const g = document.getElementById('groupSheet'); g.style.display = ''; g.classList.add('on');
});
await p.waitForTimeout(400);

const r = await p.evaluate(() => {
  const aud = document.getElementById('grpAudience');
  return { text: aud.innerText.replace(/\s+/g, ' ').trim(), hasImg: !!aud.querySelector('img') };
});
console.log('EXPIRED_STATE', JSON.stringify(r));

await p.screenshot({ path: 'verify_group_expired.png' });
console.log('ERRS', JSON.stringify(errs.slice(0, 3)));
await b.close();
