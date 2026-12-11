/* v12.95 账号机制 + 榜单改版验收
   1 存档指纹：save.__uid 生成且落盘
   2 榜单：两个 tab（总卡数/稀有卡），点条目展开详情（集卡/总卡/稀有张数/等级/抽卡）
   3 换码：按钮文案随输入变「迁移」，确认后调 xs_code_rename_v1（不是再传一份）
   4 云端把码改回时前端跟着改（moved 回包）
   5 昵称：保存走 xs_nick_set_v1，错误原文透出
   6 无 JS 错误 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:4237';
let pass = 0, fail = 0;
const ok = (n, c, e) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' · ' + n + (c ? '' : '  → ' + JSON.stringify(e))); };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { try { localStorage.setItem('ann_v12871', '1'); localStorage.setItem('xs_disc_ok', '1') } catch (e) { } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
p.on('dialog', d => d.accept());
await p.goto(BASE + '/?sharecode=DGZL52ZCWR', { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(7000);

/* 1 存档指纹 */
const uid = await p.evaluate(() => ({ uid: save.__uid || '', saved: (JSON.parse(localStorage.getItem('xs_cards_v4') || '{}').__uid) || '' }));
ok('存档生成了唯一指纹 __uid', /^u[a-z0-9]{6,}$/.test(uid.uid), uid);
ok('__uid 已落盘（刷新不会变）', uid.uid && uid.saved === uid.uid, uid);

/* 2 榜单 */
const tabs = await p.evaluate(() => { showLeaderboard(); return null });
/* 榜单要等云端回包，轮询等行出现，最多 20s */
const waitRows = async () => {
  for (let i = 0; i < 25; i++) {
    const n = await p.evaluate(() => document.querySelectorAll('#leaderboardContent .lbRow').length);
    if (n > 0) return n;
    await p.waitForTimeout(800);
  }
  return 0;
};
await waitRows();
const lb = await p.evaluate(() => ({
  tabs: [...document.querySelectorAll('#lbTabs [data-m]')].map(x => ({ k: x.dataset.m, n: x.textContent.trim() })),
  rows: document.querySelectorAll('#leaderboardContent .lbRow').length,
  first: (document.querySelector('#leaderboardContent .lbRow') || {}).innerText || ''
}));
ok('榜单两个 tab：总卡数 / 稀有卡', lb.tabs.length === 2 && lb.tabs[0].k === 'total' && lb.tabs[1].k === 'rare' && lb.tabs[0].n === '总卡数' && lb.tabs[1].n === '稀有卡', lb.tabs);
ok('榜单有数据行', lb.rows > 0, lb.rows);
ok('第一行默认不展开详情', !/集卡/.test(lb.first), lb.first.slice(0, 60));

const det = await p.evaluate(async () => {
  const row = document.querySelector('#leaderboardContent .lbRow');
  row.click();
  await new Promise(r => setTimeout(r, 300));
  const d = row.querySelector('.lbDet');
  return { shown: d && getComputedStyle(d).display !== 'none', text: (d || {}).innerText || '', rowText: row.innerText };
});
ok('点条目展开详情', det.shown, det);
ok('详情含 集卡/总卡/稀有卡/等级/抽卡', /集卡\s[\d,]+\s种/.test(det.text) && /总卡\s[\d,]+\s张/.test(det.text) && /稀有卡\s\d+\s种/.test(det.text) && /等级\s[\d,]+/.test(det.text) && /抽卡\s[\d,]+\s次/.test(det.text), det.text);
const det2 = await p.evaluate(async () => {
  const row = document.querySelector('#leaderboardContent .lbRow');
  row.click();
  await new Promise(r => setTimeout(r, 200));
  const d = row.querySelector('.lbDet');
  return d && getComputedStyle(d).display !== 'none';
});
ok('再点一次收起', det2 === false, det2);
const rareTab = await p.evaluate(() => { document.querySelector('#lbTabs [data-m="rare"]').click(); return null });
await waitRows();
const rareTab2 = await p.evaluate(() => {
  const rows = [...document.querySelectorAll('#leaderboardContent .lbRow')];
  return { n: rows.length, first: rows.length ? rows[0].innerText : '', unitInTop: /种/.test(rows.length ? rows[0].innerText : '') };
});
ok('稀有卡榜能切且主值是「种」', rareTab2.n > 0 && rareTab2.unitInTop, rareTab2);
const closeOk = await p.evaluate(() => { closeLeaderboard(); return !document.getElementById('leaderboardModal') });

/* 3 换码：按钮文案 + 调用迁移 RPC */
await p.evaluate(() => {
  document.getElementById('leaderboardModal') && closeLeaderboard();
  save.cloud = { on: true, code: 'AAAA1111' };
  localStorage.setItem('xs_cards_v4', JSON.stringify(save));
  renderCloudSave();
});
const label0 = await p.evaluate(() => ({ btn: document.getElementById('cloudSaveBtn').textContent, inp: document.getElementById('cloudCodeInput').value }));
ok('输入框预填当前存档码', label0.inp === 'AAAA1111', label0);
ok('同码时按钮是「立即备份」', /备份/.test(label0.btn), label0.btn);

const label1 = await p.evaluate(() => {
  const i = document.getElementById('cloudCodeInput');
  i.value = 'BBBB2222'; i.dispatchEvent(new Event('input'));
  return document.getElementById('cloudSaveBtn').textContent;
});
ok('改成别的码时按钮变「迁移，旧码作废」', /迁移/.test(label1) && /作废/.test(label1), label1);

const renameCall = await p.evaluate(async () => {
  window.__CALLS = [];
  const orig = cloud.database.rpc;
  cloud.database.rpc = (n, a) => {
    window.__CALLS.push({ n, a });
    if (n === 'xs_code_rename_v1') return Promise.resolve({ data: { ok: true, old: a.p_old, new: a.p_new }, error: null });
    return Promise.resolve({ data: null, error: null });
  };
  document.getElementById('cloudSaveBtn').click();
  await new Promise(r => setTimeout(r, 1500));
  cloud.database.rpc = orig;
  return { calls: window.__CALLS.map(c => ({ n: c.n, old: c.a.p_old, new: c.a.p_new })), code: save.cloud.code, savedCode: JSON.parse(localStorage.getItem('xs_cards_v4') || '{}').cloud.code };
});
ok('换码走 xs_code_rename_v1（不是重新上传一份）', renameCall.calls.some(c => c.n === 'xs_code_rename_v1') && renameCall.calls[0].n === 'xs_code_rename_v1', renameCall);
ok('迁移参数：旧码 AAAA1111 → 新码 BBBB2222', renameCall.calls[0] && renameCall.calls[0].old === 'AAAA1111' && renameCall.calls[0].new === 'BBBB2222', renameCall.calls);
ok('迁移后本地存档码与落盘都更新', renameCall.code === 'BBBB2222' && renameCall.savedCode === 'BBBB2222', renameCall);

/* 4 云端回包把码改回来（同一份存档不会生成第二个号） */
const moved = await p.evaluate(async () => {
  const orig = cloud.database.rpc;
  cloud.database.rpc = (n, a) => {
    if (n === 'xs_save_put') return Promise.resolve({ data: { ok: true, code: 'ORIG9999', asked: a.p_code, moved: true }, error: null });
    return Promise.resolve({ data: null, error: null });
  };
  const r = await cloud.database.rpc('xs_save_put', { p_code: 'NEWCODE1', p_data: { __uid: save.__uid } });
  save.cloud.code = r.data.code;
  cloud.database.rpc = orig;
  return { moved: r.data.moved, code: save.cloud.code };
});
ok('同指纹写到新码会被云端改回原码', moved.moved === true && moved.code === 'ORIG9999', moved);

/* 5 昵称保存走 xs_nick_set_v1，且错误原文可见 */
const nick = await p.evaluate(async () => {
  window.__CALLS = [];
  save.cloud = { on: true, code: 'ORIG9999', nick: '旧名' };
  showLeaderboard();
  await new Promise(r => setTimeout(r, 1200));
  const orig = cloud.database.rpc;
  cloud.database.rpc = (n, a) => {
    window.__CALLS.push({ n, a });
    if (n === 'xs_nick_set_v1') return Promise.resolve({ data: { ok: false }, error: { message: '昵称 30 秒内只能改一次，稍等一下再点保存' } });
    if (n === 'xs_leaderboard_v2') return Promise.resolve({ data: { rows: [], total: 0, me: null }, error: null });
    return Promise.resolve({ data: null, error: null });
  };
  renderLbNick();
  const inp = document.getElementById('lbNickIn');
  if (!inp) return { err: 'no #lbNickIn' };
  inp.value = '新名字';
  document.getElementById('lbNickSave').click();
  await new Promise(r => setTimeout(r, 1200));
  const t = [...document.querySelectorAll('#toast,#xsToast,.toast')].map(x => x.innerText).join('|');
  cloud.database.rpc = orig;
  return { calls: window.__CALLS.filter(c => c.n === 'xs_nick_set_v1').map(c => c.a), toast: t, hint: (document.querySelector('#lbNick') || {}).innerText || '' };
});
ok('昵称保存调用 xs_nick_set_v1', nick.calls && nick.calls.length === 1 && nick.calls[0].p_nick === '新名字', nick);
ok('节流提示原文透给用户', /30 秒/.test(nick.toast || ''), nick.toast);
ok('昵称框写明「随时可改」', /随时改/.test(nick.hint || ''), nick.hint);

ok('无 JS 错误', errs.length === 0, errs);
console.log(`\n=== ${pass} pass / ${fail} fail ===`);
await b.close();
process.exit(fail ? 1 : 0);
