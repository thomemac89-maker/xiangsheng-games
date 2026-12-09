import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const URL = 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });

function mockEdge(master) {
  return { id: 990001, parent_key: 'actor:' + master, child_key: 'actor:沈春和', rel: 'shicheng', status: 'confirmed', yes: 1, note: '同步审查探针' };
}

// ---------- 1. 玩家端：卡面详情师承是否随通知刷新 ----------
const p1 = await ctx.newPage();
const errs1 = [];
p1.on('pageerror', e => errs1.push(String(e).slice(0, 180)));
await p1.addInitScript(() => { try { localStorage.setItem('ann_v12490', '1'); } catch (e) { } });
await p1.goto(URL, { waitUntil: 'load', timeout: 90000 });
await p1.waitForFunction(() => typeof cloud !== 'undefined' && cloud && window.ALL && ALL.length > 100, { timeout: 60000 });

await p1.evaluate((edge) => {
  window.__probe = { master: edge.parent_key, calls: 0 };
  const orig = cloud.database.rpc.bind(cloud.database);
  cloud.database.rpc = async (name, args) => {
    if (name === 'xs_lin_graph_v1') {
      window.__probe.calls++;
      return { data: [Object.assign({}, window.__probe.edge)] };
    }
    return orig(name, args);
  };
  window.__probe.edge = edge;
}, mockEdge('测试师父甲'));

await p1.evaluate(async () => { await linLoad(true); });
const before = await p1.evaluate(() => {
  const c = ALL.find(x => x.key === 'actor:沈春和');
  showDetail(c);
  const el = document.querySelector('.linSlot');
  return { t: LIN_T, slot: el ? el.innerText.replace(/\s+/g, ' ').slice(0, 220) : 'NO-SLOT', edge: LIN_EDGES.find(e => e.child_key === 'actor:沈春和') && LIN_EDGES.find(e => e.child_key === 'actor:沈春和').parent_key };
});

// 模拟审查站保存：换师父 + 发通知
const after = await p1.evaluate(async () => {
  window.__probe.edge = { id: 990001, parent_key: 'actor:测试师父乙', child_key: 'actor:沈春和', rel: 'shicheng', status: 'confirmed', yes: 1, note: '同步审查探针' };
  LIN_T = 1; // 只要通知链路生效，这个值会被重新拉数据改掉
  XS_LIN_SYNC.notify('probe-review-save');
  await new Promise(r => setTimeout(r, 4500));
  const el = document.querySelector('.linSlot');
  const e = LIN_EDGES.find(x => x.child_key === 'actor:沈春和');
  return { t: LIN_T, calls: window.__probe.calls, slot: el ? el.innerText.replace(/\s+/g, ' ').slice(0, 220) : 'NO-SLOT', edge: e && e.parent_key };
});

console.log('P1_BEFORE', JSON.stringify(before));
console.log('P1_AFTER ', JSON.stringify(after));
console.log('P1_CHANGED', before.edge !== after.edge, 'SLOT_CHANGED', before.slot !== after.slot, 'ERRS', JSON.stringify(errs1.slice(0, 3)));

// ---------- 2. 谱系页：边的师父是否随通知刷新 ----------
const p2 = await ctx.newPage();
const errs2 = [];
p2.on('pageerror', e => errs2.push(String(e).slice(0, 180)));
await p2.goto('https://xiangsheng-cards.app.workbuddy.host/lineage.html?sharecode=DGZL52ZCWR', { waitUntil: 'load', timeout: 90000 });
await p2.waitForFunction(() => typeof cloud !== 'undefined' && cloud, { timeout: 60000 });
await p2.evaluate((edge) => {
  window.__p2 = { edge };
  const orig = cloud.database.rpc.bind(cloud.database);
  cloud.database.rpc = async (name, args) => {
    if (name === 'xs_lin_graph_v1') return { data: [Object.assign({}, window.__p2.edge)] };
    return orig(name, args);
  };
}, mockEdge('测试师父甲'));
await p2.evaluate(async () => { await refresh(true); });
const lbefore = await p2.evaluate(() => {
  const e = EDGES.find(x => x.child_key === 'actor:沈春和');
  return { n: EDGES.length, parent: e && e.parent_key };
});
const lafter = await p2.evaluate(async () => {
  window.__p2.edge = { id: 990001, parent_key: 'actor:测试师父乙', child_key: 'actor:沈春和', rel: 'shicheng', status: 'confirmed', yes: 1, note: '同步审查探针' };
  XS_LIN_SYNC.notify('probe-review-save');
  await new Promise(r => setTimeout(r, 4500));
  const e = EDGES.find(x => x.child_key === 'actor:沈春和');
  return { n: EDGES.length, parent: e && e.parent_key };
});
console.log('P2_BEFORE', JSON.stringify(lbefore));
console.log('P2_AFTER ', JSON.stringify(lafter));
console.log('P2_CHANGED', lbefore.parent !== lafter.parent, 'ERRS', JSON.stringify(errs2.slice(0, 3)));

// ---------- 3. 跨标签：审查站通知是否到达另一个玩家标签 ----------
const p3 = await ctx.newPage();
await p3.addInitScript(() => { try { localStorage.setItem('ann_v12490', '1'); } catch (e) { } });
await p3.goto(URL, { waitUntil: 'load', timeout: 90000 });
await p3.waitForFunction(() => typeof cloud !== 'undefined' && cloud && window.ALL && ALL.length > 100, { timeout: 60000 });
const t0 = await p3.evaluate(() => LIN_T);
await p1.evaluate(() => XS_LIN_SYNC.notify('probe-cross-tab'));
await p3.waitForTimeout(4000);
const t1 = await p3.evaluate(() => LIN_T);
console.log('CROSS_TAB', t0, '->', t1, 'CHANGED', t1 > t0);

await b.close();
