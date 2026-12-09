import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const URL = 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 180)));
await p.addInitScript(() => { try { localStorage.setItem('ann_v12490', '1'); } catch (e) { } });
await p.goto(URL, { waitUntil: 'load', timeout: 90000 });
await p.waitForFunction(() => typeof cloud !== 'undefined' && cloud && window.ALL && ALL.length > 100, { timeout: 60000 });

await p.evaluate(() => {
  // 让沈春和变成"已拥有"，否则图鉴不渲染师承小标
  save.got['actor:沈春和'] = 1;
  window.__g = { master: 'actor:测试师父甲' };
  const orig = cloud.database.rpc.bind(cloud.database);
  cloud.database.rpc = async (name, args) => {
    if (name === 'xs_lin_graph_v1') return { data: [{ id: 990001, parent_key: window.__g.master, child_key: 'actor:沈春和', rel: 'shicheng', status: 'confirmed', yes: 1, note: '' }] };
    return orig(name, args);
  };
});
await p.evaluate(async () => { await linLoad(true); buildGrid(); });
const readCell = () => p.evaluate(() => {
  const cells = [...document.querySelectorAll('#codexSheet .cell')];
  const c = cells.find(x => x.querySelector('.nm') && x.querySelector('.nm').textContent.includes('沈春和'));
  return { cells: cells.length, clin: c && c.querySelector('.clin') ? c.querySelector('.clin').textContent : 'NONE' };
});
const before = await readCell();

const after = await p.evaluate(async () => {
  window.__g.master = 'actor:测试师父乙';
  XS_LIN_SYNC.notify('probe-grid-save');
  await new Promise(r => setTimeout(r, 4500));
  const cells = [...document.querySelectorAll('#codexSheet .cell')];
  const c = cells.find(x => x.querySelector('.nm') && x.querySelector('.nm').textContent.includes('沈春和'));
  return { cells: cells.length, clin: c && c.querySelector('.clin') ? c.querySelector('.clin').textContent : 'NONE', t: LIN_T };
});
console.log('GRID_BEFORE', JSON.stringify(before));
console.log('GRID_AFTER ', JSON.stringify(after));
console.log('GRID_CHANGED', before.clin !== after.clin, 'ERRS', JSON.stringify(errs.slice(0, 3)));

// 审查站内嵌谱系 iframe 是否存在
const admin = await ctx.newPage();
await admin.goto(URL + '#admin', { waitUntil: 'load', timeout: 90000 });
await admin.waitForTimeout(4000);
const ifr = await admin.evaluate(() => [...document.querySelectorAll('iframe')].map(f => ({ id: f.id, src: (f.src || '').slice(0, 120), hasRefresh: !!(f.contentWindow && typeof f.contentWindow.linRefresh === 'function') })));
console.log('ADMIN_IFRAMES', JSON.stringify(ifr));
await b.close();
