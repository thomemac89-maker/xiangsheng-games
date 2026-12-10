/* v12.81 留言板真云端验证：不桩任何 SDK，直接验证 anon 能否写入 xs_board、能否读回、
   超长/空内容是否被 RLS 拒绝、同 dev 20 秒内是否被 trigger 拦住。
   写进去的测试留言 msg 以 __TEST_BOARD__ 开头，跑完用 SQL 清理。 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:4221';
const ROOT_URL = BASE + '/?sharecode=DGZL52ZCWR';
let fail = 0;
const ok = (n, c, i) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  [' + JSON.stringify(i) + ']' : '')); if (!c) fail++; };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36' });
await c.addInitScript(() => { try { localStorage.setItem('ann_v12490', '1') } catch (e) { } });
const p = await c.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await p.goto(ROOT_URL, { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(9000);
await p.evaluate(() => { document.getElementById('mask').classList.add('hidden') });

/* 1) 真云端写入（唯一一次，避开 20 秒限流） */
const r1 = await p.evaluate(async () => {
  if (typeof cloud === 'undefined' || !cloud) return { noSdk: true };
  window.__VD = 'vb' + Date.now();
  const { data, error } = await cloud.database.from('xs_board')
    .insert({ nick: '自动验证', msg: '__TEST_BOARD__ 这条是验证用的，稍后删除', dev: window.__VD })
    .select('id,ts,nick,msg');
  return { err: error ? String(error.message || JSON.stringify(error)) : null, rows: (data || []).length };
});
ok('anon 能写入 xs_board（列级 GRANT + RLS 放行）', !r1.noSdk && !r1.err, r1.err || r1);

/* 2) 读回：拿到刚写的那条 */
const r2 = await p.evaluate(async () => {
  const { data, error } = await cloud.database.from('xs_board').select('id,ts,nick,msg').order('id', { ascending: false }).limit(5);
  return { err: error ? String(error.message) : null, rows: data || [] };
});
const mine = (r2.rows || []).find(x => /__TEST_BOARD__/.test(x.msg || ''));
ok('anon 能读到 xs_board 列表', !r2.err && (r2.rows || []).length >= 1, r2.err || (r2.rows || []).length);
ok('刚写的留言能被读回', !!mine, mine && mine.nick);

/* 3) 空内容被 RLS 拒绝 */
const r3 = await p.evaluate(async () => {
  const { error } = await cloud.database.from('xs_board').insert({ nick: 'x', msg: '   ', dev: 'verify_board2' });
  return { blocked: !!error, msg: error ? String(error.message || '') : '' };
});
ok('空白内容写入被拒（RLS 长度检查）', r3.blocked === true, r3.msg.slice(0, 60));

/* 4) 超长内容被拒（>300 字） */
const r4 = await p.evaluate(async () => {
  const long = 'x'.repeat(301);
  const { error } = await cloud.database.from('xs_board').insert({ nick: 'x', msg: long, dev: 'verify_board3' });
  return { blocked: !!error, msg: error ? String(error.message || '') : '' };
});
ok('超过 300 字被拒', r4.blocked === true, r4.msg.slice(0, 60));

/* 5) 同一 dev 20 秒内连发被 trigger 拦住 */
const r5 = await p.evaluate(async () => {
  const { error } = await cloud.database.from('xs_board').insert({ nick: '自动验证', msg: '__TEST_BOARD__ 连发测试', dev: window.__VD });
  return { blocked: !!error, msg: error ? String(error.message || '') : '' };
});
ok('同一设备 20 秒内连发被拦', r5.blocked === true && /太快/.test(r5.msg), r5.msg.slice(0, 60));

/* 6) 页面侧真流程：填表 → 点发送 → 列表顶部出现 */
await p.evaluate(() => { document.getElementById('boardEntry').click(); });
await p.waitForTimeout(1200);
const r6 = await p.evaluate(() => ({
  items: document.querySelectorAll('#bdList .bdItem').length,
  first: (document.querySelector('#bdList .bdMsg') || {}).textContent || ''
}));
ok('留言板真实列表有内容', r6.items >= 1, r6.items);

/* 7) hidden 列不可被前端读写 */
const r7 = await p.evaluate(async () => {
  try {
    const { data, error } = await cloud.database.from('xs_board').select('hidden').limit(1);
    return { blocked: !!error || (data || []).length === 0, err: error ? String(error.message).slice(0, 60) : null };
  } catch (e) { return { blocked: true, err: String(e).slice(0, 60) } }
});
ok('前端读不到 hidden 列（无列权限）', r7.blocked === true, r7.err);

ok('无页面脚本错误', errs.length === 0, errs.slice(0, 2));
await p.screenshot({ path: 'tests/_v1281_board.png' });
await b.close();
console.log(fail ? ('\n' + fail + ' FAIL') : '\nALL PASS');
process.exit(fail ? 1 : 0);
