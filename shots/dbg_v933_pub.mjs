/* v9.33 诊断：审查站「发布生效」按钮到底卡在哪 */
import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const BASE = 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const logs = [];
p.on('pageerror', e => logs.push('PE: ' + String(e).slice(0, 300)));
p.on('console', m => { if (m.type() === 'error') logs.push('CE: ' + m.text().slice(0, 300)) });
p.on('response', async r => {
  const u = r.url();
  if (/rpc|function|database/i.test(u)) {
    let txt = '';
    try { txt = (await r.text()).slice(0, 400) } catch (_) {}
    logs.push('RESP ' + r.status() + ' ' + u.slice(-90) + ' ' + txt);
  }
});
await p.goto(BASE, { waitUntil: 'load', timeout: 30000 });
await p.waitForTimeout(2000);
await p.fill('#aKey', 'jiachi2026');
await p.click('#aKeyBtn');
await p.waitForTimeout(900);

// 1) 直接 RPC 写入 + 删除，验证云端函数本身
const direct = await p.evaluate(async () => {
  const c = ALL.find(x => x.key === 'actor:阎鹤祥');
  if (!c) return { ok: false, why: 'card not found' };
  let set, list, del;
  try {
    set = await cloud.database.rpc('xs_ov_set', {
      p_secret: ADMIN_KEY, p_kind: 'actor', p_okey: c.key,
      p_row: { desc: c.data[5] }, p_note: 'v933诊断临时'
    });
  } catch (e) { return { ok: false, stage: 'set', err: String(e && e.message || e) } }
  try {
    const l = await cloud.database.rpc('xs_ov_list', { p_secret: ADMIN_KEY });
    list = l.data || [];
  } catch (e) { return { ok: false, stage: 'list', err: String(e && e.message || e), set } }
  const row = list.find(x => x.note === 'v933诊断临时');
  if (row) {
    try { del = await cloud.database.rpc('xs_ov_del', { p_secret: ADMIN_KEY, p_id: row.id }) }
    catch (e) { return { ok: false, stage: 'del', err: String(e && e.message || e), set, id: row.id } }
  }
  return { ok: true, set, id: row && row.id, del };
});
console.log('DIRECT_RPC', JSON.stringify(direct).slice(0, 1200));

// 2) 走 UI 按钮：点任意卡 → 发布生效（内容不改），看按钮/弹窗/回执
await p.evaluate(() => {
  document.querySelector('.aTab[data-p="edit"]').click();
});
await p.waitForTimeout(400);
const uiOpened = await p.evaluate(() => {
  const cell = [...document.querySelectorAll('#aOvAnyList .aPick')].find(x => x.textContent.includes('阎鹤祥')) || document.querySelector('#aOvAnyList .aPick');
  if (!cell) return false;
  cell.click();
  return true;
});
await p.waitForTimeout(400);
const before = await p.evaluate(() => ({
  editor: getComputedStyle(document.getElementById('ovEditor')).display,
  btn: !!document.getElementById('ovGo'),
  btnDisabled: document.getElementById('ovGo')?.disabled,
  desc: document.getElementById('ov_desc')?.value?.slice(0, 40)
}));
console.log('UI_BEFORE', JSON.stringify(before), 'opened', uiOpened);
if (before.btn) {
  await p.evaluate(() => document.getElementById('ovGo').click());
  await p.waitForTimeout(2200);
  const after = await p.evaluate(() => ({
    modal: document.getElementById('ovDone')?.classList.contains('on'),
    title: document.getElementById('ovDoneTitle')?.textContent,
    body: document.getElementById('ovDoneBody')?.textContent?.slice(0, 200),
    verify: document.getElementById('ovDoneVerify')?.textContent?.slice(0, 200),
    btnDisabled: document.getElementById('ovGo')?.disabled,
    toast: document.querySelector('.toast')?.textContent || ''
  }));
  console.log('UI_AFTER', JSON.stringify(after));
  // 清理 UI 产生的临时 override
  await p.evaluate(async () => {
    const l = await cloud.database.rpc('xs_ov_list', { p_secret: ADMIN_KEY });
    const rows = (l.data || []).filter(x => x.note === 'v933诊断临时' || (x.note || '').includes('v933'));
    for (const r of rows) { try { await cloud.database.rpc('xs_ov_del', { p_secret: ADMIN_KEY, p_id: r.id }) } catch (_) {} }
  });
  await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/dbg_v933_pub.png' });
}
console.log('LOGS', JSON.stringify(logs.slice(0, 20), null, 2));
await b.close();
