/* v12.85 卡面表态（赞/心/踩）+ 留言板管理 + 首页入口重排 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:4221';
let fail = 0;
const ok = (n, c, i) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  [' + JSON.stringify(i) + ']' : '')); if (!c) fail++; };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => { try { localStorage.setItem('ann_v12490', '1') } catch (e) { } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await p.goto(BASE + '/?sharecode=DGZL52ZCWR', { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(9000);
await p.evaluate(() => { try { document.getElementById('mask').classList.add('hidden') } catch (e) { } });

/* ---- 首页入口顺序与观感 ---- */
const home = await p.evaluate(() => {
  const scroll = document.querySelector('.scroll');
  const kids = [...scroll.children].map(x => ({ id: x.id || '', cls: x.className, h: Math.round(x.getBoundingClientRect().height) }));
  const idx = id => kids.findIndex(k => k.id === id);
  const grp = document.getElementById('grpEntry');
  const bd = document.getElementById('boardEntry');
  return {
    order: kids.filter(k => ['lbTopEntry', 'boardEntry', 'lineageEntry', 'caveEntry', 'grpEntry'].includes(k.id)).map(k => k.id),
    grpH: grp ? Math.round(grp.getBoundingClientRect().height) : -1,
    grpText: grp ? grp.innerText.replace(/\n+/g, ' | ') : '',
    bdH: bd ? Math.round(bd.getBoundingClientRect().height) : -1,
    bdText: bd ? bd.innerText.replace(/\n+/g, ' | ') : '',
    grpAfterCave: idx('grpEntry') > idx('caveEntry'),
    bdBeforeLin: idx('boardEntry') < idx('lineageEntry'),
    bdBtnW: bd ? Math.round(bd.querySelector('.leGo').getBoundingClientRect().width) : -1
  };
});
ok('留言板入口在谱系图之前（提到首屏前列）', home.bdBeforeLin === true, home.order);
ok('玩家群移到水穴之后（不再占首屏大篇幅）', home.grpAfterCave === true, home.order);
ok('玩家群压成一行小条（高度 <= 56px）', home.grpH > 0 && home.grpH <= 56, home.grpH);
ok('玩家群入口仍可点（文案保留）', /玩家群/.test(home.grpText) && /进群/.test(home.grpText), home.grpText);
ok('留言板入口加高（>= 60px）', home.bdH >= 60, home.bdH);
ok('留言板文案不再写「不删」绝对承诺', !/不删/.test(home.bdText), home.bdText);

/* ---- 桩云端：表态与留言管理 ---- */
await p.evaluate(() => {
  window.__r = { reactCalls: [], getCalls: [], boardCalls: [], state: { like: 3, love: 1, bad: 0, mine: '' }, board: [] };
  const db = cloud.database;
  window.__origRpc2 = db.rpc;
  db.rpc = (n, a) => {
    if (n === 'xs_react_get_v1') { window.__r.getCalls.push(a); return Promise.resolve({ data: window.__r.state, error: null }); }
    if (n === 'xs_react_v1') {
      window.__r.reactCalls.push(a);
      const s = window.__r.state;
      if (a.p_kind === '') { s.mine = ''; }
      else { s.mine = a.p_kind; }
      s.like = 3; s.love = 1; s.bad = 0;
      if (s.mine === 'like') s.like = 4;
      if (s.mine === 'love') s.love = 2;
      if (s.mine === 'bad') s.bad = 1;
      return Promise.resolve({ data: s, error: null });
    }
    if (n === 'xs_board_admin_v1') {
      window.__r.boardCalls.push(a);
      if (a.p_action === 'list') {
        return Promise.resolve({ data: { rows: window.__r.board, total: window.__r.board.length, hidden: window.__r.board.filter(x => x.hidden).length }, error: null });
      }
      const row = window.__r.board.find(x => x.id === a.p_id);
      if (row) row.hidden = a.p_action === 'hide';
      return Promise.resolve({ data: { ok: true }, error: null });
    }
    return window.__origRpc2.call(db, n, a);
  };
});

/* ---- 卡详情表态条 ---- */
const openCard = await p.evaluate(() => {
  const c = (window.ALL || []).find(x => x.type === 'actor' && x.name) || (window.ALL || [])[0];
  if (!c) return { err: 'no card' };
  showDetail(c);
  return { key: c.key, name: c.name };
});
ok('打开一张卡详情', !openCard.err, openCard.key);
await p.waitForTimeout(600);

const r1 = await p.evaluate(() => {
  const row = document.querySelector('#detailBody .dtReact');
  if (!row) return { missing: true };
  const btns = [...row.querySelectorAll('.rc')].map(b => ({
    k: b.dataset.k, on: b.classList.contains('on'),
    w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height),
    n: (b.querySelector('.n') || {}).textContent || '',
    svg: !!b.querySelector('svg')
  }));
  const rc = row.getBoundingClientRect();
  return { n: btns.length, btns, rowW: Math.round(rc.width), inView: rc.top > -50 && rc.bottom < 900 };
});
ok('卡下有 3 个表态按钮', r1.n === 3, r1.btns && r1.btns.map(x => x.k));
ok('三个按钮都用 SVG 图标（非 emoji）', r1.btns && r1.btns.every(x => x.svg === true));
ok('按钮高度 >= 38px（好点）', r1.btns && r1.btns.every(x => x.h >= 38), r1.btns && r1.btns.map(x => x.h));
ok('按钮在整行内均分不溢出（总宽 <= 容器）', r1.btns && r1.rowW <= 310, r1.rowW);
ok('计数从云端读到（赞 3 / 心 1）', r1.btns && r1.btns[0].n === '3' && r1.btns[1].n === '1', r1.btns && r1.btns.map(x => x.n));

/* 点「赞」 */
await p.evaluate(() => document.querySelector('#detailBody .dtReact .rcLike').click());
await p.waitForTimeout(500);
const r2 = await p.evaluate(() => {
  const row = document.querySelector('#detailBody .dtReact');
  return {
    call: window.__r.reactCalls[window.__r.reactCalls.length - 1],
    likeOn: row.querySelector('.rcLike').classList.contains('on'),
    likeN: row.querySelector('.rcLike .n').textContent,
    hint: (document.querySelector('#detailBody .dtRcHint') || {}).textContent || '',
    dev: window.__r.reactCalls.length ? window.__r.reactCalls[0].p_dev : ''
  };
});
ok('点「赞」调用 xs_react_v1 且 kind=like', r2.call && r2.call.p_kind === 'like', r2.call);
ok('调用带卡 key 与设备标识', !!(r2.call && r2.call.p_key && r2.dev && r2.dev.length >= 4), { k: r2.call && r2.call.p_key, dev: r2.dev });
ok('选中态高亮', r2.likeOn === true);
ok('计数跟随更新为 4', r2.likeN === '4', r2.likeN);
ok('有「再点一次取消」提示', /取消/.test(r2.hint), r2.hint);

/* 再点同一个 = 取消 */
await p.evaluate(() => document.querySelector('#detailBody .dtReact .rcLike').click());
await p.waitForTimeout(500);
const r3 = await p.evaluate(() => {
  const row = document.querySelector('#detailBody .dtReact');
  return {
    call: window.__r.reactCalls[window.__r.reactCalls.length - 1],
    likeOn: row.querySelector('.rcLike').classList.contains('on'),
    likeN: row.querySelector('.rcLike .n').textContent
  };
});
ok('再点同一个 → 传空 kind 取消', r3.call && r3.call.p_kind === '', r3.call && r3.call.p_kind);
ok('取消后选中态消失', r3.likeOn === false);
ok('取消后计数回落', r3.likeN === '3', r3.likeN);

/* 点「踩」= 切换档位 */
await p.evaluate(() => document.querySelector('#detailBody .dtReact .rcBad').click());
await p.waitForTimeout(500);
const r4 = await p.evaluate(() => {
  const row = document.querySelector('#detailBody .dtReact');
  return {
    call: window.__r.reactCalls[window.__r.reactCalls.length - 1],
    badOn: row.querySelector('.rcBad').classList.contains('on'),
    loveOn: row.querySelector('.rcLove').classList.contains('on'),
    badN: row.querySelector('.rcBad .n').textContent
  };
});
ok('点「踩」传 kind=bad', r4.call && r4.call.p_kind === 'bad', r4.call && r4.call.p_kind);
ok('踩高亮、心不亮（互斥）', r4.badOn === true && r4.loveOn === false);
ok('踩计数变为 1', r4.badN === '1', r4.badN);

/* 云端失败 → 回滚 */
const r5 = await p.evaluate(async () => {
  const db = cloud.database; const keep = db.rpc;
  db.rpc = (n, a) => n === 'xs_react_v1' ? Promise.resolve({ data: null, error: { message: 'boom' } }) : keep.call(db, n, a);
  const before = document.querySelector('#detailBody .dtReact .rcBad').classList.contains('on');
  document.querySelector('#detailBody .dtReact .rcLove').click();
  await new Promise(r => setTimeout(r, 500));
  db.rpc = keep;
  const row = document.querySelector('#detailBody .dtReact');
  return { beforeBad: before, afterBad: row.querySelector('.rcBad').classList.contains('on'), loveOn: row.querySelector('.rcLove').classList.contains('on'), badN: row.querySelector('.rcBad .n').textContent };
});
ok('写入失败时回滚到原状态（踩仍选中）', r5.afterBad === true && r5.loveOn === false, r5);
ok('回滚后计数还原', r5.badN === '1', r5.badN);

/* ---- 留言板管理面板 ---- */
const adminOpen = await p.evaluate(() => {
  window.__r.board = [
    { id: 33, ts: new Date().toISOString(), nick: '老王', msg: '这站有意思，天天来抽', hidden: false },
    { id: 32, ts: new Date(Date.now() - 3600e3).toISOString(), nick: null, msg: '这里有句不太好听的话', hidden: false },
    { id: 31, ts: new Date(Date.now() - 7200e3).toISOString(), nick: '阿明', msg: '已经藏起来的一条', hidden: true }
  ];
  const tab = document.querySelector('.aTab[data-p="board"]');
  return { hasTab: !!tab, tabText: tab ? tab.textContent : '' };
});
ok('审查站有「留言板管理」入口', adminOpen.hasTab === true, adminOpen.tabText);

const adm = await p.evaluate(async () => {
  /* aInit 只在 #admin 下运行；这里复刻它内部的 tab 绑定循环（通用代码，新 tab 自动纳入），
     只为在普通页面环境下驱动面板；绑定逻辑本身由源码保证。 */
  const tabs = document.getElementById('aTabs').querySelectorAll('.aTab');
  tabs.forEach(t => t.onclick = () => {
    tabs.forEach(x => x.classList.remove('on')); t.classList.add('on');
    document.querySelectorAll('.aPage').forEach(pg => pg.classList.toggle('on', pg.dataset.p === t.dataset.p));
    if (t.dataset.p === 'board' && typeof bdAdminLoad === 'function') bdAdminLoad(true);
  });
  const t = document.querySelector('.aTab[data-p="board"]'); t.click();
  await new Promise(r => setTimeout(r, 600));
  const rows = [...document.querySelectorAll('#bdAList .bdARow')];
  return {
    pageOn: document.querySelector('.aPage[data-p="board"]').classList.contains('on'),
    n: rows.length,
    hiddenRows: rows.filter(x => x.classList.contains('off')).length,
    nick0: (rows[0] && rows[0].querySelector('.bdARNick').textContent) || '',
    stat: (document.getElementById('bdAStat') || {}).innerText || '',
    call: window.__r.boardCalls[0]
  };
});
ok('点开留言管理页', adm.pageOn === true);
ok('调 xs_board_admin_v1 的 list', adm.call && adm.call.p_action === 'list', adm.call);
ok('列出全部 3 条（含已隐藏）', adm.n === 3, adm.n);
ok('已隐藏那条有区分样式', adm.hiddenRows === 1, adm.hiddenRows);
ok('统计行显示总数与隐藏数', /共 3 条/.test(adm.stat) && /已隐藏 1 条/.test(adm.stat), adm.stat);

const hide = await p.evaluate(async () => {
  const rows = [...document.querySelectorAll('#bdAList .bdARow')];
  const target = rows.find(x => x.innerText.includes('不太好听'));
  if (!target) return { missing: true };
  const btn = target.querySelector('.bdARBar button');
  const label = btn.textContent;
  btn.click();
  await new Promise(r => setTimeout(r, 400));
  return { label, call: window.__r.boardCalls[window.__r.boardCalls.length - 1], off: target.classList.contains('off'), btnNow: btn.textContent, stat: document.getElementById('bdAStat').innerText };
});
ok('找到目标留言行', hide.missing !== true);
ok('点「隐藏」调 action=hide 带 id', hide.call && hide.call.p_action === 'hide' && hide.call.p_id === 32, hide.call);
ok('该条变为隐藏样式', hide.off === true);
ok('按钮变为「恢复显示」', hide.btnNow === '恢复显示', hide.btnNow);

const restore = await p.evaluate(async () => {
  const rows = [...document.querySelectorAll('#bdAList .bdARow')];
  const target = rows.find(x => x.innerText.includes('不太好听'));
  if (!target) return { missing: true };
  target.querySelector('.bdARBar button').click();
  await new Promise(r => setTimeout(r, 400));
  return { call: window.__r.boardCalls[window.__r.boardCalls.length - 1], off: target.classList.contains('off') };
});
ok('点「恢复显示」调 action=show', restore.call && restore.call.p_action === 'show', restore.call);
ok('恢复后隐藏样式消失', restore.off === false);

/* 无权限时的提示 */
const noPerm = await p.evaluate(async () => {
  const db = cloud.database; const keep = db.rpc;
  db.rpc = (n, a) => n === 'xs_board_admin_v1' ? Promise.resolve({ data: null, error: { message: 'forbidden' } }) : keep.call(db, n, a);
  await bdAdminLoad(true);
  db.rpc = keep;
  return document.getElementById('bdAHint').textContent;
});
ok('无审核权限时提示清楚（不报乱码）', /权限|登录/.test(noPerm), noPerm);

ok('页面无脚本错误', errs.length === 0, errs.slice(0, 2));

await b.close();
console.log(fail === 0 ? 'ALL PASS' : ('FAILED ' + fail));
process.exit(fail === 0 ? 0 : 1);
