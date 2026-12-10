/* v12.84 截图：申卡面板选「搭档」后的双输入框样子 + 只填甲的拦截提示 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:4221';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => { try { localStorage.setItem('ann_v12490', '1') } catch (e) { } });
const p = await ctx.newPage();
await p.goto(BASE + '/?sharecode=DGZL52ZCWR', { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(9000);
await p.evaluate(() => { try { document.getElementById('mask').classList.add('hidden') } catch (e) { } });
await p.evaluate(() => {
  const db = cloud.database;
  window.__o = db.from; window.__r = db.rpc;
  db.from = (t) => t === 'xs_feedback' ? { insert: () => Promise.resolve({ error: null }) } : window.__o.call(db, t);
  db.rpc = (n, a) => n === 'xs_add_check' ? Promise.resolve({ data: 0, error: null }) : window.__r.call(db, n, a);
  openAddSheet();
  const chips = [...document.querySelectorAll('#addTypeChips .fchip')];
  const t = chips.find(c => c.textContent.trim() === '搭档'); if (t) t.click();
  document.getElementById('addName').value = '侯宝林';
  document.getElementById('addNameB').value = '';
  document.getElementById('addMsg').value = '代表作《关公战秦琼》，相声大师。';
});
await p.waitForTimeout(300);
await p.screenshot({ path: '_v1284_duo_empty.png' });
await p.evaluate(() => { const s = document.getElementById('addSubmit'); s.disabled = false; s.click(); });
await p.waitForTimeout(700);
await p.screenshot({ path: '_v1284_duo_blocked.png' });
await b.close();
console.log('ok');
