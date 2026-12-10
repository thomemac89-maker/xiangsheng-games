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
await p.waitForTimeout(400);
await p.screenshot({ path: '_v1285_home.png' });

/* 桩云端表态数据，让计数与选中态可见 */
await p.evaluate(() => {
  const db = cloud.database; const raw = db.rpc;
  db.rpc = (n, a) => {
    if (n === 'xs_react_get_v1') return Promise.resolve({ data: { like: 128, love: 43, bad: 2, mine: 'love' }, error: null });
    if (n === 'xs_react_v1') return Promise.resolve({ data: { like: 128, love: 44, bad: 2, mine: 'love' }, error: null });
    return raw.call(db, n, a);
  };
  const c = (window.ALL || []).find(x => x.type === 'actor' && x.name) || (window.ALL || [])[0];
  showDetail(c);
});
await p.waitForTimeout(900);
await p.screenshot({ path: '_v1285_react.png' });

/* 留言管理面板 */
await p.evaluate(async () => {
  document.getElementById('detailSheet').classList.remove('on');
  window.__b = [
    { id: 33, ts: new Date().toISOString(), nick: '老王', msg: '这站有意思，天天来抽，谱系做得比我想的细。', hidden: false },
    { id: 32, ts: new Date(Date.now() - 3600e3).toISOString(), nick: null, msg: '某某人的师父是不是写反了？我查到的资料不是这样。', hidden: false },
    { id: 31, ts: new Date(Date.now() - 7200e3).toISOString(), nick: '阿明', msg: '这条不太好听，被作者撤下了。', hidden: true }
  ];
  const db = cloud.database; const raw = db.rpc;
  db.rpc = (n, a) => {
    if (n === 'xs_board_admin_v1') {
      if (a.p_action === 'list') return Promise.resolve({ data: { rows: window.__b, total: 3, hidden: 1 }, error: null });
      const r = window.__b.find(x => x.id === a.p_id); if (r) r.hidden = a.p_action === 'hide';
      return Promise.resolve({ data: { ok: true }, error: null });
    }
    return raw.call(db, n, a);
  };
  document.body.classList.add('adminMode');
  document.getElementById('adminRoot').style.display = 'block';
  document.getElementById('aGate').classList.add('ahidden');
  document.getElementById('aMain').classList.remove('ahidden');
  const tabs = document.getElementById('aTabs').querySelectorAll('.aTab');
  tabs.forEach(t => t.onclick = () => {
    tabs.forEach(x => x.classList.remove('on')); t.classList.add('on');
    document.querySelectorAll('.aPage').forEach(pg => pg.classList.toggle('on', pg.dataset.p === t.dataset.p));
  });
  document.querySelector('.aTab[data-p="board"]').click();
  await bdAdminLoad(true);
  await new Promise(r => setTimeout(r, 400));
});
await p.waitForTimeout(600);
const box = await p.evaluate(() => {
  const el = document.querySelector('.aPage[data-p="board"]');
  el.scrollIntoView({ block: 'start' });
  return true;
});
await p.waitForTimeout(300);
await p.screenshot({ path: '_v1285_admin.png' });

/* 留言板（玩家端）说明文字 */
await p.evaluate(() => {
  document.getElementById('adminRoot').style.display = 'none';
  document.body.classList.remove('adminMode');
  const db = cloud.database; const raw = db.rpc;
  db.rpc = (n, a) => {
    if (n === 'xs_board_view_v1' || n === 'xs_board_stat_v1') return raw.call(db, n, a);
    return raw.call(db, n, a);
  };
  const list = document.getElementById('bdList');
  if (list) {
    list.innerHTML = '';
    [['老王', '这站有意思，天天来抽，谱系做得比我想的细。'], ['匿名', '某某人的师父是不是写反了？我查到的资料不是这样。']].forEach(([n, m], i) => {
      const w = document.createElement('div'); w.className = 'bdItem';
      const t = document.createElement('div'); t.className = 'bdTop';
      const nk = document.createElement('span'); nk.className = 'bdNick'; nk.textContent = n;
      const ts = document.createElement('span'); ts.className = 'bdTs'; ts.textContent = i ? '1 小时前' : '刚刚';
      t.appendChild(nk); t.appendChild(ts);
      const ms = document.createElement('div'); ms.className = 'bdMsg'; ms.textContent = m;
      w.appendChild(t); w.appendChild(ms); list.appendChild(w);
    });
  }
  const e = document.getElementById('bdEmpty'); if (e) e.style.display = 'none';
  document.getElementById('boardSheet').classList.add('on');
});
await p.waitForTimeout(500);
await p.screenshot({ path: '_v1285_board.png' });

await b.close();
console.log('shots done');
