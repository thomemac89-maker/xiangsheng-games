import { chromium } from 'playwright';
import fs from 'node:fs';
const b = await chromium.launch();
const results = [];
function ok(name, cond, extra) { results.push([name, !!cond, extra]); console.log((cond ? 'PASS ' : 'FAIL ') + name, cond ? '' : JSON.stringify(extra || '')); }

/* ---------- 场景 1：自动同步 / 版本号 / 历史回滚 / 转移码 ---------- */
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const errs = [], saveCalls = [];
  let rev = 0, mode = 'ok', saveNo = 0;
  p.on('pageerror', e => errs.push(String(e.message).slice(0, 200)));
  p.on('dialog', d => d.accept().catch(() => { }));
  await p.route('**/.cloud/database/rest/**', r => {
    const u = r.request().url();
    let post = {}; try { post = r.request().postDataJSON() || {}; } catch (e) { }
    const fn = (u.split('/rpc/')[1] || '').split('?')[0];
    const json = body => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (!fn && u.includes('xs_dp_saves')) {
      if (mode === 'conflict-newer' && u.includes('uid=eq.')) return json([{ uid: 'utestv52', nick: '测试侠', rev: rev, code: 'QA2CODE3', ts: new Date().toISOString(), data: { fulls: { p001: 1 }, halfs: {}, cu: 9000, park: { name: '云端大园', nights: 9999, total: 99999999 } } }]);
      return json([]);
    }
    if (fn === 'xs_dp_save_v2' || fn === 'xs_dp_save_v1') {
      saveCalls.push({ fn, body: post });
      if (mode === 'stale') return json({ ok: false, code: 'stale_park', rev, score: 50, nfull: 2, nights: 12 });
      if (mode === 'conflict-newer') return json({ ok: false, code: 'conflict', rev: rev, score: 99999, nfull: 9999, nights: 999, cu: 9999 });
      if (post.p_rev !== undefined && typeof post.p_rev === 'number' && post.p_rev !== rev) return json({ ok: false, code: 'conflict', rev, score: 30, nfull: 2, nights: 5 });
      rev++;
      return json({ ok: true, rev, code: 'QA2CODE3', ts: new Date().toISOString() });
    }
    if (fn === 'xs_dp_mine_v1') return json({ ok: true, done: [] });
    if (fn === 'xs_dp_sync_v1') return json({ ok: true });
    if (fn === 'xs_dp_pairs_v1') return json({ ok: true, list: [] });
    if (fn === 'xs_dp_legend_get_v2') return json({ ok: true, n: 0, left: 20, holders: [] });
    if (fn === 'xs_dp_hist_list_v1') return json({ ok: true, list: [
      { id: 22, rev: 2, reason: 'auto', ts: '2026-12-23T14:20:00+08:00', cu: 320, nfull: 12, name: '旧园子', nights: 30, total: 900000 },
      { id: 21, rev: 1, reason: 'manual', ts: '2026-12-22T10:00:00+08:00', cu: 200, nfull: 9, name: '更早园', nights: 20, total: 500000 }
    ] });
    if (fn === 'xs_dp_restore_v1') return json({ ok: true, uid: 'utestv52', rev: rev + 1, code: 'QA2CODE3', nick: '测试侠', data: {
      fulls: { p001: 1, p002: 1, p003: 1 }, halfs: {}, cu: 320, ms: 0, pk: { p001: 1 }, dt: {},
      park: { name: '旧园子', level: 2, seats: 80, nights: 30, total: 900000, sign: 1200, cash: 50000, day: 5, season: 2, cur: 0, spots: [{ id: 'L1', nm: '总号', level: 2, sign: 1200, seats: 80 }], lineup: [null, null, null, null, null], history: [] },
      st: { op: 1, of: 2, sw: 3, hb: 4, how: 1, gd: 1, sd: 5 }, ach: { a1: 1 }
    } });
    if (fn === 'xs_dp_code_v1') return json({ ok: true, code: 'QA2CODE3' });
    if (fn === 'xs_dp_board_v1') return json({ ok: true, open: [] });
    if (fn === 'xs_dp_park_board_v2' || fn === 'xs_dp_park_board_v1') return json({ ok: true, n: 0, list: [], me: null });
    return json({ ok: true, list: [], open: [], holders: [], done: [] });
  });

  await p.goto('http://127.0.0.1:8811/index.html?v=52', { waitUntil: 'load' });
  await p.waitForFunction(() => !!(window.__qa && document.querySelector('#main') && document.querySelector('#main').children.length), { timeout: 15000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => document.querySelectorAll('#mask.on,#guide.on,#p2Mask.on,#codex.on,#ach.on').forEach(x => x.classList.remove('on')));

  /* 1) 不点上传，改存档后自动推 */
  await p.evaluate(() => {
    const S = window.__qa.state();
    S.fulls = { p001: 1, p002: 1 }; S.halfs = { p003_a: 1 }; S.cu = 120; S.park = { name: '自动园', level: 1, seats: 40, nights: 5, total: 200000, sign: 500, cash: 8000, cur: 0, spots: [{ id: 'L1', nm: '总号', level: 1, sign: 500, seats: 40 }], lineup: [null, null, null, null, null], history: [] };
    window.__qa.save();
  });
  await p.waitForTimeout(4600);
  const c1 = saveCalls[0] || {};
  ok('S1 改存档后 4 秒内自动调用 save_v2（无需手点上传）', c1.fn === 'xs_dp_save_v2' && c1.body.p_reason === 'auto' && c1.body.p_rev === undefined && !!c1.body.p_data.fulls.p001 && c1.body.p_data.st !== undefined,
    { c1: { fn: c1.fn, reason: c1.body && c1.body.p_reason, rev: c1.body && c1.body.p_rev, keys: c1.body && c1.body.p_data && Object.keys(c1.body.p_data) } });

  /* 2) 第二次改动带上版本号 rev=1 */
  await p.evaluate(() => { const S = window.__qa.state(); S.fulls.p004 = 1; S.cu = 140; window.__qa.save(); });
  await p.waitForTimeout(13500);
  const c2 = saveCalls[1] || {};
  ok('S2 第二次自动同步带上服务端返回的 p_rev=1（乐观锁）', saveCalls.length >= 2 && c2.body.p_rev === 1 && c2.body.p_data.fulls.p004 === 1, { n: saveCalls.length, p_rev: c2.body && c2.body.p_rev });
  const st1 = await p.evaluate(() => window.DANG_AUTOSYNC.status());
  ok('S3 同步状态显示已备份时间', /已自动备份/.test(st1), st1);

  /* 3) 服务端拒写（stale_park）：不覆盖、不报错，状态可见 */
  mode = 'stale';
  await p.evaluate(() => { const S = window.__qa.state(); S.fulls.p005 = 1; window.__qa.save(); });
  await p.waitForTimeout(13500);
  mode = 'ok';
  await p.evaluate(() => {
    document.querySelectorAll('#mask.on,#guide.on').forEach(x => x.classList.remove('on'));
    const more = document.querySelector('[data-t="more"]'); if (more) more.click();
  });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const x = document.querySelector('#mSave'); if (x) x.click(); });
  await p.waitForTimeout(700);
  const panel = await p.evaluate(() => ({
    open: !!document.querySelector('#syncLine'), line: (document.querySelector('#syncLine') || {}).textContent || '',
    myCode: (document.querySelector('#myCode') || {}).textContent || '', wb: !!document.querySelector('#wbBtn'), wx: !!document.querySelector('#wxBtn'),
    hist: !!document.querySelector('#histBtn'), link: !!document.querySelector('#linkBtn')
  }));
  ok('S4 存档面板显示拒写状态、8 位转移码、账号与历史入口', panel.open && /云端已有更高进度/.test(panel.line) && panel.myCode.trim() === 'QA2CODE3' && panel.wb && panel.wx && panel.hist && panel.link, panel);
  await p.screenshot({ path: 'shots_v52_sheet.png' });

  /* 4) 历史版本列表与回滚 */
  await p.click('#histBtn');
  await p.waitForTimeout(500);
  const hist = await p.evaluate(() => ({ items: document.querySelectorAll('#histBox [data-hid]').length, txt: (document.querySelector('#histBox') || {}).innerText || '' }));
  ok('S5 历史版本列出两条并可回滚', hist.items === 2 && /旧园子/.test(hist.txt) && /回到这版/.test(hist.txt), hist);
  await p.click('#histBox [data-hid]');
  await p.waitForTimeout(1400);
  const afterRestore = await p.evaluate(() => {
    const S = window.__qa.state();
    return { fulls: Object.keys(S.fulls).length, cu: S.cu, name: S.park && S.park.name, nights: S.park && S.park.nights, st: S.st && S.st.sw, ach: S.ach && S.ach.a1, toast: (document.querySelector('#toast') || {}).textContent || '', mask: !!document.querySelector('#mask.on') };
  });
  ok('S6 回滚后状态、成就一并恢复', afterRestore.fulls === 3 && afterRestore.cu === 320 && afterRestore.name === '旧园子' && afterRestore.nights === 30 && afterRestore.st === 3 && afterRestore.ach === 1, afterRestore);

  /* 5) 云端有更新进度时冲突提示，不覆盖云端 */
  mode = 'conflict-newer';
  saveCalls.length = 0;
  await p.evaluate(() => { const S = window.__qa.state(); S.fulls.p006 = 1; window.__qa.save(); });
  await p.waitForTimeout(5200);
  mode = 'ok';
  const st2 = await p.evaluate(() => window.DANG_AUTOSYNC.status());
  ok('S7 云端进度更高时停手并提示去取回', saveCalls.length === 1 && /云端有更新的进度/.test(st2), { n: saveCalls.length, st2 });
  ok('S8 全程无页面异常', errs.length === 0, errs);
  await ctx.close();
}

/* ---------- 场景 2：新设备点转移链接 ?take=CODE 自动接回 ---------- */
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e.message).slice(0, 200)));
  p.on('dialog', d => d.accept().catch(() => { }));
  const oldRow = { uid: 'olduser001', nick: '老玩家', rev: 7, code: 'QA2CODE3', ts: '2026-12-23T12:00:00+08:00', data: {
    fulls: Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['p' + String(i + 1).padStart(3, '0'), 1])), halfs: {}, cu: 500, ms: 2, pk: { p001: 1 }, dt: {}, st: { sw: 9 }, ach: { a1: 1 },
    park: { name: '老园子', level: 3, seats: 120, nights: 55, total: 1800000, sign: 2000, cash: 90000, day: 8, season: 3, cur: 0, spots: [{ id: 'L1', nm: '总号', level: 3, sign: 2000, seats: 120 }], lineup: [null, null, null, null, null], history: [] } } };
  await p.route('**/.cloud/database/rest/**', r => {
    const u = r.request().url();
    const json = body => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    const fn = (u.split('/rpc/')[1] || '').split('?')[0];
    if (!fn && u.includes('or=')) return json([oldRow]);
    if (!fn && u.includes('xs_dp_saves')) return json([]);
    if (fn === 'xs_dp_save_v2') return json({ ok: true, rev: 8, code: 'QA2CODE3' });
    if (fn === 'xs_dp_sync_v1') return json({ ok: true });
    if (fn === 'xs_dp_mine_v1') return json({ ok: true, done: [] });
    if (fn === 'xs_dp_pairs_v1') return json({ ok: true, list: [] });
    if (fn === 'xs_dp_legend_get_v2') return json({ ok: true, n: 0, left: 20, holders: [] });
    return json({ ok: true, list: [], open: [], n: 0, me: null });
  });
  await p.goto('http://127.0.0.1:8811/index.html?v=52&sharecode=TEST&take=QA2CODE3', { waitUntil: 'load' });
  await p.waitForFunction(() => !!(window.__qa && document.querySelector('#main') && document.querySelector('#main').children.length), { timeout: 15000 });
  await p.waitForTimeout(3600);
  const st = await p.evaluate(() => {
    const S = window.__qa.state();
    return { uid: window.DANG_CLOUD.uid, nick: window.DANG_CLOUD.nick, nfull: Object.keys(S.fulls).length, cu: S.cu, name: S.park && S.park.name, nights: S.park && S.park.nights, stSw: S.st && S.st.sw, url: location.href, toast: (document.querySelector('#toast') || {}).textContent || '' };
  });
  ok('S9 新设备打开转移链接自动接回旧档（uid/昵称/卡册/园子/成就）', st.uid === 'olduser001' && st.nick === '老玩家' && st.nfull === 12 && st.cu === 500 && st.name === '老园子' && st.nights === 55 && st.stSw === 9, st);
  ok('S10 接回后 URL 去掉 take 参数且无异常', !/take=/.test(st.url) && errs.length === 0, { url: st.url, errs });
  await ctx.close();
}

const pass = results.filter(x => x[1]).length;
console.log(`\nQA_V52 ${pass}/${results.length} ${pass === results.length ? 'QA_PASS' : 'QA_FAIL'}`);
if (pass !== results.length) process.exitCode = 1;
await b.close();
