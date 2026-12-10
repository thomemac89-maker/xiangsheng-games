/** v12.86 换卡大厅「指定换入卡」验收
 *  1 服务端：want_key 锁定，只有那张卡能换；给别的卡直接拒
 *  2 服务端：want 与挂出卡相同 → 拒
 *  3 服务端：不传 want_key（旧客户端兼容）仍可挂
 *  4 前端：大厅列表显示「只收「X」」；没那张卡的人按钮禁用 + 文案
 *  5 前端：有那张卡的人点按钮 → 确认后直接成交到账
 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL = process.env.XS_URL || 'http://127.0.0.1:4220/index.html?sharecode=DGZL52ZCWR';
const A = 'hall86a', B = 'hall86b', C = 'hall86c';
const b = await chromium.launch({channel: 'msedge', headless: true});
let fail = 0;
const ok = (n, c, i) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  [' + JSON.stringify(i) + ']' : '')); if (!c) fail++; };
async function mkPage(code) {
  const ctx = await b.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('PAGEERROR ' + code + ': ' + e.message));
  await p.goto(URL, {waitUntil: 'load', timeout: 120000});
  await p.waitForTimeout(6000);
  await p.evaluate(async c => {
    const r = await cloud.database.rpc('xs_save_get', {p_code: c});
    if (r && r.data && !r.error) save.got = r.data.got || {};
    save.cloud = {on: true, code: c, nick: 'T' + c};
    localStorage.setItem(SKEY, JSON.stringify(save));
  }, code);
  return p;
}
const pa = await mkPage(A), pb = await mkPage(B), pc = await mkPage(C);

/* ---- 服务端：挂单 ---- */
const put = await pa.evaluate(async () => {
  const r = await cloud.database.rpc('xs_hall_put_v1', {p_code: 'hall86a', p_card_key: 'actor:朱绍文', p_nick: 'T86A', p_want: '', p_want_key: 'actor:伏多多'});
  return r.error ? {err: String(r.error.message || r.error)} : r.data;
});
console.log('挂单', JSON.stringify(put));
ok('A 挂单成功并记下 want_key', put && put.ok && put.id && put.want_key === 'actor:伏多多', put);
const lid = put.id;

const same = await pa.evaluate(async () => {
  const r = await cloud.database.rpc('xs_hall_put_v1', {p_code: 'hall86a', p_card_key: 'actor:朱绍文', p_nick: 'T86A', p_want: '', p_want_key: 'actor:朱绍文'});
  return r.error ? String(r.error.message || r.error) : 'NO-ERROR';
});
ok('想换到的卡=挂出卡 被拒', /want equals offer/.test(same), same);

const legacy = await pa.evaluate(async () => {
  const r = await cloud.database.rpc('xs_hall_put_v1', {p_code: 'hall86a', p_card_key: 'actor:卫莎', p_nick: 'T86A', p_want: '随便'});
  return r.error ? {err: String(r.error.message || r.error)} : r.data;
});
ok('旧客户端 4 参数仍能挂（默认不过滤）', legacy && legacy.ok && legacy.want_key === null, legacy);
if (legacy && legacy.id) await pa.evaluate(async id => { await cloud.database.rpc('xs_hall_cancel_v1', {p_code: 'hall86a', p_id: id}) }, legacy.id);

/* ---- 服务端：给别的卡被拒 ---- */
const wrong = await pc.evaluate(async id => {
  const r = await cloud.database.rpc('xs_hall_take_v1', {p_code: 'hall86c', p_id: id, p_my_key: 'actor:汤金澄', p_nick: 'T86C'});
  return r.error ? String(r.error.message || r.error) : 'NO-ERROR';
}, lid);
ok('没那张卡的人给别的卡被拒', /hall only accepts the wanted card/.test(wrong), wrong);

/* ---- 前端：列表文案 + 按钮态 ---- */
const el = async (p) => p.evaluate(async id => {
  if (!document.getElementById('__swapUI')) openHallPanel();
  await new Promise(r => setTimeout(r, 1600));
  const bt = document.querySelector('[data-take="' + id + '"]');
  if (!bt) return {found: false};
  const card = bt.parentElement;
  return {found: true, txt: card.innerText.replace(/\s+/g, ' '), dis: bt.disabled, label: bt.innerText.trim()};
}, lid);
const e1 = await el(pc);
console.log('C 看到', JSON.stringify(e1));
ok('大厅卡片写明「只收「伏多多」」', e1.found && /只收「伏多多」/.test(e1.txt), e1.txt);
ok('C 没这张卡 → 按钮禁用 + 提示', e1.found && e1.dis === true && /你没有「伏多多」/.test(e1.label), e1.label);
const e2 = await el(pb);
console.log('B 看到', JSON.stringify(e2));
ok('B 有这张卡 → 按钮为「用我的「伏多多」换」', e2.found && e2.dis === false && /用我的「伏多多」换/.test(e2.label), e2.label);

/* ---- 前端：点按钮 → 确认 → 直接成交 ---- */
pb.on('dialog', d => d.accept());
await pb.evaluate(id => { const bt = document.querySelector('[data-take="' + id + '"]'); if (bt) bt.click() }, lid);
await pb.waitForTimeout(4000);
const res = await pb.evaluate(async () => ({got: save.got['actor:朱绍文'] || 0, yd: save.got['actor:伏多多'] || 0}));
console.log('B 到账', JSON.stringify(res));
ok('B 换到朱绍文、伏多多被扣', res.got >= 1 && res.yd === 0, res);

const left = await pb.evaluate(async id => {
  const r = await cloud.database.rpc('xs_hall_list_v1', {p_code: 'hall86b', p_limit: 50});
  const arr = r && Array.isArray(r.data) ? r.data : [];
  return {n: arr.length, stillOpen: arr.some(x => x.id === id)};
}, lid);
ok('成交后挂单不再出现在大厅', left.stillOpen === false, left);

/* ---- 前端：从「求这张卡」进场，想换到的卡已预填，且必须再选一张自己的卡 ---- */
const hang = await pc.evaluate(async () => {
  const old = document.getElementById('__swapUI'); if (old) old.remove();
  openHallPanel('actor:伏多多');
  await new Promise(r => setTimeout(r, 400));
  const wantBtn = document.getElementById('__hallWantPick');
  const hangBtn = document.getElementById('__hallHang');
  const txt = document.getElementById('__swapUI').innerText.replace(/\s+/g, ' ');
  const pre = {hasWantBtn: !!wantBtn, txt, dis: hangBtn ? hangBtn.disabled : null};
  if (wantBtn) wantBtn.click();
  await new Promise(r => setTimeout(r, 700));
  const pk = document.getElementById('__tradePick');
  const pkt = pk ? pk.innerText.replace(/\s+/g, ' ') : '';
  if (pk) pk.remove();
  const old2 = document.getElementById('__swapUI'); if (old2) old2.remove();
  return {...pre, pickTitle: pkt.slice(0, 40), pickHasUnowned: /朱绍文/.test(pkt)};
});
console.log('挂卡页', JSON.stringify(hang));
ok('「求这张卡」进场即预填想换到的卡', hang.hasWantBtn && /想换到[\s\S]*伏多多/.test(hang.txt), hang.txt.slice(0, 80));
ok('还没选自己的卡 → 挂到大厅不可点', hang.dis === true, hang.dis);
ok('选卡器标题为「想换到哪张卡」', /想换到哪张卡/.test(hang.pickTitle), hang.pickTitle);
ok('选卡器含自己没拥有的卡（全卡池）', hang.pickHasUnowned === true, hang.pickHasUnowned);

await b.close();
console.log(fail ? '\n✗ ' + fail + ' 项失败' : '\n✓ v12.86 大厅指定换入卡全过');
process.exit(fail ? 1 : 0);
