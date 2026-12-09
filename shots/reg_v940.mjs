// v9.40 回归：三门金字塔总谱 / 溯源 / 海清页 / 折叠 / 师承投票后缀 / 卡面特效入口 / 打赏入口 /
//            对战：终局单卡判定 / 明牌情报 / 押包袱 / 幽灵卡不炸框
import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const BASE = process.env.XS_BASE || 'http://127.0.0.1:4173/index.html?sharecode=DGZL52ZCWR';
const LIN = process.env.XS_LIN || 'http://127.0.0.1:4173/lineage.html';
let PASS = 0, FAIL = 0;
const chk = (n, ok, info) => { console.log((ok ? '✓' : '✗') + ' ' + n + (info ? '  [' + info + ']' : '')); ok ? PASS++ : FAIL++; };

const SAVE = { lv: 50, exp: 0, got: { 'actor:马三立': 6, 'actor:侯宝林': 3, 'actor:朱绍文': 2, 'actor:徐有禄': 1 }, man: 9000, packs: { classic: 5 }, draws: 30 };
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await ctx.addInitScript(s => {
  localStorage.setItem('xs_cards_v4', s);
  localStorage.setItem('ann_v940', '1');
  localStorage.setItem('lin_pass', '1');
  localStorage.removeItem('xs_fxUsed');
}, JSON.stringify(SAVE));
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
p.on('dialog', d => d.accept());
await p.goto(BASE, { waitUntil: 'load', timeout: 30000 });
await p.waitForTimeout(1500);
await p.evaluate(() => document.querySelectorAll('.mask.on').forEach(m => m.classList.remove('on')));

/* ───── ① 谱系：三门金字塔 ───── */
const p3 = await ctx.newPage();
const errs3 = []; p3.on('pageerror', e => errs3.push(String(e).slice(0, 160)));
await p3.goto(LIN, { waitUntil: 'load', timeout: 30000 });
await p3.waitForTimeout(3200);

const tree = await p3.evaluate(() => {
  const keys = Object.keys(TREE.par);
  const multi = keys.filter(k => { const n = EDGES.filter(e => e.child_key === k && ['shicheng', 'tiaomen', 'fuzi'].includes(e.rel)).length; return n > 1; });
  const apex = APEX_KEY.filter(k => TREE.gen[k] === 1);
  const nonApexGen1 = keys.filter(k => TREE.reach[k] && TREE.gen[k] === 1 && APEX_KEY.indexOf(k) < 0);
  return {
    apex, nonApexGen1: nonApexGen1.length, childrenOfApex: APEX_KEY.map(k => (TREE.kids[k] || []).filter(c => TREE.reach[c]).length),
    hasZhang: !!TREE.gen['actor:张三禄'], multiParents: multi.length,
    reach: keys.filter(k => TREE.reach[k]).length, hq: TREE.hq.length
  };
});
chk('塔尖恰好三个人（朱/沈/阿）', tree.apex.length === 3, tree.apex.join(','));
chk('塔尖各开一门（三支都有人）', tree.childrenOfApex.every(n => n > 0), tree.childrenOfApex.join('/'));
chk('张三禄不再入金字塔（只作艺祖注脚）', !tree.hasZhang);
chk('非塔尖节点全部挂在门下（无游离第一代）', tree.nonApexGen1 === 0, 'gen1杂项=' + tree.nonApexGen1);
const chain = await p3.evaluate(() => {
  const c = traceUp('actor:岳云鹏');
  return { len: c.length, top: nmOf(c[0]), names: c.map(nmOf).join('>') };
});
chk('溯源直通塔尖（岳云鹏→朱绍文）', chain.top === '朱绍文' && chain.len >= 6, chain.names);

await p3.evaluate(() => setViewMode('canvas'));
await p3.waitForTimeout(400);
await p3.evaluate(() => showTrace('actor:郭德纲'));
await p3.waitForTimeout(500);
const traceUI = await p3.evaluate(() => ({
  on: document.getElementById('traceMask').classList.contains('on'),
  rows: document.querySelectorAll('#traceBody .traceRow').length,
  top: document.querySelector('#traceBody .traceRow .tn')?.textContent || '',
  hl: document.querySelectorAll('#nodes .node.chain').length
}));
chk('长按→溯源弹层（链+高亮）', traceUI.on && traceUI.rows >= 5 && traceUI.hl >= 5, JSON.stringify(traceUI));
await p3.evaluate(() => { document.getElementById('traceMask').classList.remove('on'); clearChain(); });

/* 海清 · 待考 单独一页 */
await p3.evaluate(() => setViewMode('hq'));
await p3.waitForTimeout(500);
const hq = await p3.evaluate(() => ({
  rows: document.querySelectorAll('.hqRow').length,
  inTree: TREE.hq.filter(k => TREE.reach[k]).length,
  hasBtn: !!document.querySelector('.hqBtn')
}));
chk('海清/待考单独一页（不进金字塔）', hq.rows > 0 && hq.inTree === 0 && hq.hasBtn, JSON.stringify(hq));

/* 折叠：默认只铺到第 2/3 代，点开可展开 */
await p3.evaluate(() => { window._tvQ = ''; setViewMode('canvas'); EXPAND = new Set(APEX_KEY); saveExpand(); layoutTree(); render(); fit(); });
await p3.waitForTimeout(400);
const col = await p3.evaluate(() => {
  const before = document.querySelectorAll('#nodes .node').length;
  const maxGen = Math.max(...[...document.querySelectorAll('#nodes .node')].map(n => +n.dataset.gen));
  const btn = [...document.querySelectorAll('#nodes .node')].find(n => n.querySelector('.expTag'));
  if (btn) btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 10, pointerId: 1 }));
  if (btn) dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 10, clientY: 10, pointerId: 1 }));
  return { before, maxGen, hasExpBtn: !!btn };
});
await p3.waitForTimeout(500);
const col2 = await p3.evaluate(() => document.querySelectorAll('#nodes .node').length);
chk('金字塔默认折叠（可展开一支）', col.hasExpBtn && col2 > col.before, `before=${col.before} maxGen=${col.maxGen} after=${col2}`);

/* ───── ② 图鉴师承投票：后缀 + 高对比 ───── */
const vote = await p.evaluate(async () => {
  // 造一条代拉 + 一条父亲待定，看投票行文案
  LIN_EDGES = [
    { id: 9101, child_key: 'actor:马三立', parent_key: 'actor:周德山', rel: 'shicheng', status: 'confirmed', yes: 3, no: 0, note: '' },
    { id: 9102, child_key: 'actor:马三立', parent_key: 'actor:侯宝林', rel: 'daila', status: 'pending', yes: 1, no: 0, note: '' },
    { id: 9103, child_key: 'actor:马三立', parent_key: 'actor:马德禄', rel: 'fuzi', status: 'pending', yes: 2, no: 0, note: '' }
  ];
  const c = ALL.find(x => x.key === 'actor:马三立');
  const el = buildLinSlot(c);
  document.body.appendChild(el);
  const txt = [...el.querySelectorAll('.linVoteT')].map(x => x.textContent.trim());
  const btn = el.querySelector('button.linVote.yes');
  let brightness = '', bg = '';
  if (btn) { const cs = getComputedStyle(btn); brightness = cs.color; bg = cs.backgroundColor + '|' + cs.backgroundImage.slice(0, 24); }
  el.remove();
  return { txt, brightness, bg };
});
chk('投票行写明「（代拉师弟）」等关系后缀', vote.txt.some(t => t.includes('代拉师弟')) && vote.txt.some(t => t.includes('父亲')), vote.txt.join(' | '));
chk('认可按钮高对比（浅字+深底）', /rgb\(2[0-9]{2}|rgb\(1[0-9]{2}/.test(vote.brightness), vote.brightness + ' / ' + vote.bg);

/* ───── ③ 卡面特效入口：非体验服也能看到，且在卡下 ───── */
await p.evaluate(() => { document.querySelector('#codexBtn') && codexBtn.onclick(); });
await p.waitForTimeout(700);
await p.evaluate(() => { const c = [...document.querySelectorAll('.cell')].find(x => !x.classList.contains('locked')); if (c) c.click(); });
await p.waitForTimeout(1000);
const fx = await p.evaluate(() => {
  const btn = document.querySelector('.dtFxBtn2');
  if (!btn) return { has: false };
  const r = btn.getBoundingClientRect(), card = document.querySelector('.card-stage').getBoundingClientRect();
  return { has: true, belowCard: r.top >= card.bottom - 4, text: btn.textContent.trim(), inView: r.top < innerHeight };
});
chk('卡面特效按钮在卡片正下方且可见', fx.has && fx.belowCard && fx.inView, JSON.stringify(fx));
if (fx.has) {
  await p.evaluate(() => document.querySelector('.dtFxBtn2').click());
  await p.waitForTimeout(500);
  const panel = await p.evaluate(() => ({
    on: document.getElementById('fxSheet').classList.contains('on'),
    chips: document.querySelectorAll('#fxBody [data-fx]').length,
    tex: document.querySelectorAll('#fxBody [data-tex]').length
  }));
  chk('特效面板打开（7 种特效 + 质感）', panel.on && panel.chips === 7 && panel.tex === 3, JSON.stringify(panel));
  await p.evaluate(() => { const el = document.querySelector('#fxBody [data-fx="sepia"]'); if (el) el.click(); });
  await p.waitForTimeout(600);
  const applied = await p.evaluate(() => (document.querySelector('.card-face') || {}).className);
  chk('装备特效后卡面带 fx- class', /fx-sepia/.test(applied || ''), applied);
  await p.evaluate(() => document.getElementById('fxSheet').classList.remove('on'));
  await p.evaluate(() => { const c = $('detailSheet'); if (c) c.classList.remove('on'); });
}

/* ───── ④ 打赏入口回到顶栏 ───── */
const rw = await p.evaluate(() => {
  const btn = document.getElementById('rwTopBtn');
  if (!btn) return { has: false };
  btn.click();
  const a = document.getElementById('rewardSheet').classList.contains('on');
  const b2 = document.getElementById('rwPopMask').classList.contains('on');
  document.querySelectorAll('.mask.on').forEach(m => m.classList.remove('on'));
  return { has: true, opened: a || b2 };
});
chk('顶栏打赏入口可见可点', rw.has && rw.opened, JSON.stringify(rw));

/* ───── ⑤ 对战：终局单卡判定 / 情报 / 包袱 / 幽灵卡 ───── */
const finalFix = await p.evaluate(() => {
  const A = ALL.find(c => c.rare === 'UR' && c.type === 'actor');
  const B = ALL.find(c => c.rare === 'SR' && c.type === 'actor' && c.key !== A.key);
  BT.mode = 'bot'; BT.myHand = [A, B];
  BT.st = btBotSt();
  BT.st.round = 4; BT.st.final = true; BT.st.myScore = 2; BT.st.oppScore = 1;
  BT.st.myCommit = [A.key]; BT.st.oppCommit = [B.key];
  BT.st.myUsed = []; BT.st.oppUsed = [];
  btBotResolve();
  return { winner: BT.st.winner, phase: BT.st.phase, my: BT.st.myScore, opp: BT.st.oppScore, aw: BT.st.reveal ? BT.st.reveal.slots[0].aw : null };
});
chk('终局单卡：场力高者赢（不再被反杀）', finalFix.winner === 'me' && finalFix.aw === true, JSON.stringify(finalFix));

await p.evaluate(() => {
  BT.mode = 'bot'; BT.sel = []; BT.revealSeen = {}; BT.wordSeen = {};
  BT.myHand = btPack(); BT.st = btBotSt(); renderBattlePick();
});
await p.waitForTimeout(500);
const pick = await p.evaluate(() => ({
  intel: !!document.querySelector('.btIntel'),
  peek: (document.querySelector('.btIntelC') || {}).textContent || '',
  bag: !!document.getElementById('btBag'),
  hand: document.querySelectorAll('.btHand .tenCell').length
}));
chk('出阵界面有对方明牌情报', pick.intel && /\d/.test(pick.peek), pick.peek.slice(0, 30));
chk('出阵界面有「押包袱」按钮', pick.bag && pick.hand === 10, JSON.stringify({ bag: pick.bag, hand: pick.hand }));
await p.evaluate(() => document.getElementById('btBag').click());
await p.waitForTimeout(300);
const bagOn = await p.evaluate(() => ({ bag: BT.bag, cls: document.querySelector('.btBagBtn').className }));
chk('包袱可押上（×2 状态）', bagOn.bag === true && /on/.test(bagOn.cls), JSON.stringify(bagOn));

/* 幽灵卡：图片必须被卡框住，不许炸成大图 */
const ghost = await p.evaluate(() => {
  const cell = [...document.querySelectorAll('.btHand .tenCell')].find(x => x.querySelector('img')) || document.querySelector('.btHand .tenCell');
  const r = cell.getBoundingClientRect();
  cell.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.x + 20, clientY: r.y + 20, pointerId: 3 }));
  cell.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: r.x + 60, clientY: r.y - 60, pointerId: 3 }));
  const g = document.querySelector('.btGhost');
  const res = { has: !!g };
  if (g) {
    const gr = g.getBoundingClientRect();
    const img = g.querySelector('img');
    const ir = img ? img.getBoundingClientRect() : null;
    res.ghostW = Math.round(gr.width); res.ghostH = Math.round(gr.height);
    res.imgW = ir ? Math.round(ir.width) : 0;
    res.fit = img ? getComputedStyle(img).objectFit : '';
    cell.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 3 }));
  }
  g && g.remove();
  return res;
});
chk('拖卡幽灵卡图片被卡框住（不炸成大照片）', ghost.has && ghost.ghostW <= 95 && (ghost.imgW === 0 || ghost.imgW <= ghost.ghostW) && ghost.fit === 'cover', JSON.stringify(ghost));

chk('主页零报错', errs.length === 0, errs[0] || '');
chk('谱系页零报错', errs3.length === 0, errs3[0] || '');
console.log(`\n=== v9.40 回归：${PASS} PASS / ${FAIL} FAIL ===`);
await b.close();
process.exit(FAIL ? 1 : 0);
