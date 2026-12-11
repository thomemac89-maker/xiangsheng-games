/* v12.95 线上验收：榜单两榜+详情、存档指纹、换码迁移 RPC 可用（打桩，不写线上数据） */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
let pass = 0, fail = 0;
const ok = (n, c, e) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' · ' + n + (c ? '' : '  → ' + JSON.stringify(e))); };
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { try { localStorage.setItem('ann_v12871', '1'); localStorage.setItem('xs_disc_ok', '1') } catch (e) { } });
const p = await ctx.newPage(); const errs = [];
p.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
p.on('dialog', d => d.accept());
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR&_t=' + Date.now(), { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(9000);

ok('线上存档有唯一指纹', /^u[a-z0-9]{6,}$/.test(await p.evaluate(() => save.__uid || '')));
await p.evaluate(() => showLeaderboard());
const waitRows = async () => { for (let i = 0; i < 25; i++) { if (await p.evaluate(() => document.querySelectorAll('#leaderboardContent .lbRow').length)) return true; await p.waitForTimeout(800); } return false; };
await waitRows();
const lb = await p.evaluate(() => ({
  tabs: [...document.querySelectorAll('#lbTabs [data-m]')].map(x => x.textContent.trim()),
  rows: document.querySelectorAll('#leaderboardContent .lbRow').length,
  head: (document.querySelector('#leaderboardContent') || {}).innerText || ''
}));
ok('线上两个 tab 是「总卡数 / 稀有卡」', JSON.stringify(lb.tabs) === '["总卡数","稀有卡"]', lb.tabs);
ok('线上榜单有数据', lb.rows > 0, lb.rows);
ok('线上不再出现等级/抽卡数榜', !/按等级排名|按抽卡数排名/.test(lb.head), lb.head.slice(0, 60));
const det = await p.evaluate(async () => {
  const row = document.querySelector('#leaderboardContent .lbRow'); row.click();
  await new Promise(r => setTimeout(r, 300));
  const d = row.querySelector('.lbDet');
  return { shown: d && getComputedStyle(d).display !== 'none', text: (d || {}).innerText || '' };
});
ok('线上点条目能展开稀有卡详情', det.shown && /稀有卡\s\d+\s种/.test(det.text), det);
/* 换码迁移 RPC 在线上确实存在（打桩拦下，不真改） */
const rpc = await p.evaluate(async () => {
  document.getElementById('leaderboardModal') && closeLeaderboard();
  save.cloud = { on: true, code: 'OLDA1234' };
  renderCloudSave();
  window.__C = [];
  const orig = cloud.database.rpc;
  cloud.database.rpc = (n, a) => { window.__C.push({ n, a }); return Promise.resolve(n === 'xs_code_rename_v1' ? { data: { ok: true }, error: null } : { data: null, error: null }); };
  const i = document.getElementById('cloudCodeInput'); i.value = 'NEWB5678'; i.dispatchEvent(new Event('input'));
  const label = document.getElementById('cloudSaveBtn').textContent;
  document.getElementById('cloudSaveBtn').click();
  await new Promise(r => setTimeout(r, 1200));
  cloud.database.rpc = orig;
  return { label, calls: window.__C.map(c => ({ n: c.n, old: c.a.p_old, new: c.a.p_new })), code: save.cloud.code };
});
ok('线上按钮在换码时提示「迁移，旧码作废」', /迁移/.test(rpc.label), rpc.label);
ok('线上点击后调用 xs_code_rename_v1 且参数正确', rpc.calls.some(c => c.n === 'xs_code_rename_v1' && c.old === 'OLDA1234' && c.new === 'NEWB5678'), rpc.calls);
ok('线上迁移成功后本地码更新', rpc.code === 'NEWB5678', rpc.code);
ok('无 JS 错误', errs.length === 0, errs);
console.log(`\n=== ${pass} pass / ${fail} fail ===`);
await b.close(); process.exit(fail ? 1 : 0);
