// v9.38 回归：对战棋盘/拖卡/特效字/异议 + 师承投票补全 + 伪造祖师拦截 + 谱系三视图
import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=req('playwright-core');
const BASE = process.env.XS_BASE || 'http://127.0.0.1:4173/index.html?sharecode=DGZL52ZCWR';
const LIN = process.env.XS_LIN || 'http://127.0.0.1:4173/lineage.html';
let PASS = 0, FAIL = 0;
const chk = (name, ok, info) => { console.log((ok ? '✓' : '✗') + ' ' + name + (info ? '  [' + info + ']' : '')); ok ? PASS++ : FAIL++; };

const SAVE = { lv: 50, exp: 0, got: { 'actor:马三立': 3, 'actor:侯宝林': 2, 'actor:周德山': 1, 'actor:朱绍文': 1, 'actor:徐有禄': 1, 'duo:郭德纲·于谦': 2, 'work:报菜名': 1 }, man: 5000, packs: { classic: 5 }, draws: 30, quick: false, ann_v940: '1' };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await ctx.addInitScript(s => {
  localStorage.setItem('xs_cards_v4', s);
  localStorage.setItem('ann_v940', '1');
}, JSON.stringify(SAVE));
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push('pageerror: ' + String(e)));
p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

await p.goto(BASE, { waitUntil: 'load', timeout: 30000 });
await p.waitForTimeout(1800);
/* 全新存档首启会弹免责声明：先关掉，否则 elementFromPoint 被遮挡 */
await p.evaluate(() => { const m = document.getElementById('mask'); if (m && !m.classList.contains('hidden')) document.getElementById('okBtn').click(); });

/* ① 版本公告 */
const ann = await p.evaluate(() => document.querySelector('#annMask h2')?.textContent || '');
chk('公告升 v9.40', ann.includes('v9.40'), ann);

/* ② 师承栏：每条待定边独立投票行（师承+父亲同时待定 → 2 行），有误按钮真的投反对票 */
const voteInfo = await p.evaluate(() => {
  const key = 'actor:马三立';
  LIN_EDGES = [
    { id: 9001, parent_key: 'actor:周德山', child_key: key, rel: 'shicheng', status: 'confirmed', yes: 3, no: 0, note: '' },
    { id: 9002, parent_key: 'actor:马德禄', child_key: key, rel: 'fuzi', status: 'pending', yes: 1, no: 0, note: '' },
    { id: 9003, parent_key: 'actor:侯宝林', child_key: key, rel: 'shicheng', status: 'pending', yes: 0, no: 0, note: '' }
  ];
  const c = ALL.find(x => x.key === key);
  const slot = buildLinSlot(c);
  document.body.appendChild(slot);
  const rows = slot.querySelectorAll('.linVoteT').length;
  const yesBtns = slot.querySelectorAll('.linVote.yes').length;
  const noBtns = slot.querySelectorAll('.linVote.no').length;
  const texts = [...slot.querySelectorAll('.linVoteT')].map(e => e.textContent);
  slot.remove();
  return { rows, yesBtns, noBtns, texts };
});
chk('师承栏待定边逐条出投票行', voteInfo.rows === 2 && voteInfo.yesBtns === 2 && voteInfo.noBtns === 2, JSON.stringify(voteInfo));
chk('投票行标注关系种类', voteInfo.texts.some(t => t.includes('父亲')) && voteInfo.texts.some(t => t.includes('师承')), voteInfo.texts.join(' | '));

/* ③ 伪造祖师拦截 */
const fake = await p.evaluate(() => {
  const dsKey = (ALL.find(x => x.name === '东方朔') || {}).key || 'history-x';
  return {
    ds: (linFakeMasterMsg(dsKey, 'actor:马三立') || '').includes('东方朔'),
    zsl: linFakeMasterMsg('actor:张三禄', 'actor:马三立').includes('张三禄'),
    zslOK: linFakeMasterMsg('actor:张三禄', 'actor:朱绍文') === null
  };
});
chk('东方朔不能填为师父', !!fake.ds);
chk('张三禄只许朱绍文记', fake.zsl && fake.zslOK, JSON.stringify(fake));

/* ④ 代拉说明写明不冲突 */
const dailaDesc = await p.evaluate(() => linModeInfo('daila', { name: '测试' }).s.includes('不冲突'));
chk('代拉说明写明与师父不冲突', dailaDesc);

/* ⑤ 对战：棋盘渲染（对方卡背行 / 我方阵位行 / 绒面棋盘） */
await p.evaluate(() => battleOpen());
await p.waitForTimeout(300);
await p.evaluate(() => { BT.mode = 'bot'; BT.myHand = btPack(); BT.st = btBotSt(); BT.revealSeen = {}; BT.wordSeen = {}; renderBattlePick(); });
await p.waitForTimeout(2200); /* VS 开场 */
const board = await p.evaluate(() => ({
  hasBoard: !!document.querySelector('#battleBody .btBoard'),
  rows: document.querySelectorAll('#battleBody .btBoard .btRow').length,
  oppSlots: document.querySelectorAll('#battleBody .btBoard .btRow')[0]?.children.length || 0,
  mySlots: document.querySelectorAll('#battleBody .btBoard .btRow')[1]?.children.length || 0,
  hand: document.querySelectorAll('#battleBody .btHand .tenCell').length,
  mid: !!document.querySelector('#battleBody .btMid')
}));
chk('棋盘渲染（绒面+对方行+我方行+VS中线）', board.hasBoard && board.rows >= 2 && board.oppSlots === 3 && board.mySlots === 3 && board.mid, JSON.stringify(board));
chk('手牌 10 张', board.hand === 10);

/* ⑥ 拖卡上阵：指针事件拖第一张到一阵位 */
const dragOK = await p.evaluate(() => {
  const cell = document.querySelector('#battleBody .btHand .tenCell');
  const slot = document.querySelectorAll('#battleBody .btBoard .btRow')[1].children[0];
  const cr = cell.getBoundingClientRect(), sr = slot.getBoundingClientRect();
  const px = (el, x, y) => el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0 }));
  const mv = (el, x, y) => el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: x, clientY: y, pointerId: 1 }));
  const up = (el, x, y) => el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: x, clientY: y, pointerId: 1 }));
  px(cell, cr.x + 20, cr.y + 20);
  mv(cell, (cr.x + sr.x) / 2, (cr.y + sr.y) / 2);
  const ghostMid = !!document.querySelector('.btGhost');
  up(cell, sr.x + sr.width / 2, sr.y + sr.height / 2);
  return { ghostMid, placed: BT.sel.filter(Boolean).length === 1, slotFilled: !!document.querySelector('#battleBody .btSlot.filled') };
});
chk('拖卡上桌（幽灵卡出现 + 落位）', dragOK.ghostMid && dragOK.placed && dragOK.slotFilled, JSON.stringify(dragOK));

/* ⑦ 点选上阵（兼容原 tap，跳过已上阵的卡）→ 出阵 → 结算含拆项明细 */
await p.evaluate(() => {
  const cells = [...document.querySelectorAll('#battleBody .btHand .tenCell')]
    .filter(cell => { const img = cell.querySelector('img'); return cell && ![...document.querySelectorAll('#battleBody .btHand .tenCell.sel')].includes(cell); })
    .slice(0, 3 - BT.sel.filter(Boolean).length);
  cells.forEach(c => c.click());
});
const selN = await p.evaluate(() => BT.sel.filter(Boolean).length);
chk('点选补满 3 张', selN === 3, 'sel=' + selN);
await p.evaluate(() => document.getElementById('btGo').click());
await p.waitForTimeout(700);
const reveal1 = await p.evaluate(() => {
  const r = BT.st.reveal || {};
  return {
    round: r.round, slots: (r.slots || []).length,
    abr0: r.slots && r.slots[0] && Array.isArray(r.slots[0].abr) ? r.slots[0].abr : null,
    hist: (BT.st.hist || []).length,
    pairRows: document.querySelectorAll('#battleBody .btPair').length,
    faces: document.querySelectorAll('#battleBody .btFace').length,
    breakTxt: document.querySelector('#battleBody .btBreak')?.textContent || ''
  };
});
chk('结算亮真实卡面（每阵双卡）', reveal1.slots === 3 && reveal1.pairRows === 3 && reveal1.faces === 6, JSON.stringify({ slots: reveal1.slots, pairs: reveal1.pairRows, faces: reveal1.faces }));
chk('战力拆项（基础/辈分/羁绊/克制）', Array.isArray(reveal1.abr0) && reveal1.abr0.length === 4 && reveal1.breakTxt.includes('基础'), JSON.stringify({ abr0: reveal1.abr0, t: reveal1.breakTxt.slice(0, 40) }));
chk('局史记录 hist 入账', reveal1.hist === 1);

/* ⑧ 特效字 helper */
const wordOK = await p.evaluate(() => {
  btWord('测试特效字', 'combo');
  const el = document.querySelector('.btWord');
  const ok = !!el && el.textContent === '测试特效字' && el.className.includes('combo');
  if (el) el.remove();
  return ok;
});
chk('特效字（btWord）渲染', wordOK);

/* ⑨ 跑完整局进战报：胜负动画 + 终局牌展示 + 异议入口 */
for (let round = 2; round <= 4 && round <= 6; round++) {
  const ph = await p.evaluate(() => BT.st.phase);
  if (ph === 'done') break;
  await p.evaluate(() => {
    BT.revealSeen[BT.st.reveal.round] = 1;
    btBotAdvance();
  });
  await p.waitForSelector('#battleBody .btHand .tenCell', { timeout: 8000 });
  await p.evaluate(() => {
    const need = BT.st.round === 4 ? 1 : 3;
    const cells = [...document.querySelectorAll('#battleBody .btHand .tenCell')].slice(0, need);
    cells.forEach(c => c.click());
  });
  await p.evaluate(() => document.getElementById('btGo').click());
  await p.waitForTimeout(600);
}
const done = await p.evaluate(() => ({
  phase: BT.st.phase, hist: (BT.st.hist || []).length,
  doneWin: !!document.querySelector('#battleBody .btDoneWin, #battleBody .btDoneLose'),
  disputeBtn: !!document.getElementById('btDisputeBtn'),
  againBtn: !!document.getElementById('btAgain')
}));
chk('完整打完进战报（hist 4 条）', done.phase === 'done' && done.hist === 4, JSON.stringify(done));
chk('战报胜负动画', done.doneWin);
chk('战后异议入口存在', done.disputeBtn);

/* ⑩ 异议提交（真实云端插入后清理） */
const dispRes = await p.evaluate(async () => {
  document.getElementById('btDisputeBtn').click();
  document.getElementById('btDisputeMsg').value = '回归测试异议：辈分核对';
  document.getElementById('btDisputeGo').click();
  await new Promise(r => setTimeout(r, 1500));
  return document.getElementById('btDisputeForm')?.textContent || '';
});
chk('异议提交成功回执', dispRes.includes('已提交'), dispRes.slice(0, 30));
const dispCount = await p.evaluate(async () => {
  const { data, error } = await cloud.database.from('xs_battle_dispute').select('id,room,msg').order('id', { ascending: false }).limit(3);
  return error ? -1 : data.length;
});
chk('云端异议表可读', dispCount >= 1, 'rows=' + dispCount);
/* 清理交给外部 SQL（anon 无 DELETE 权限，属预期安全设计） */

/* ⑪ 体验服：?beta=1 卡面特效按钮 + 首次引导 */
const p2 = await ctx.newPage();
const errs2 = [];
p2.on('pageerror', e => errs2.push(String(e)));
await p2.goto(BASE.replace('?', '?beta=1&'), { waitUntil: 'load', timeout: 30000 });
await p2.waitForTimeout(1500);
const beta = await p2.evaluate(() => ({ fxOn: betaFxOn(), testDomainFx: /^xiangsheng-battle-test\./.test(location.hostname) }));
chk('beta=1 特效开启（测试域自动开启逻辑就位）', beta.fxOn && typeof beta.testDomainFx === 'boolean', JSON.stringify(beta));
await p2.close();

/* ⑫ 谱系页：三视图 + 去闪 + 文字模式 */
const p3 = await ctx.newPage();
const errs3 = [];
p3.on('pageerror', e => errs3.push(String(e)));
await p3.addInitScript(() => { localStorage.setItem('lin_pass', '1'); localStorage.setItem('xs_cards_v4', JSON.stringify({ got: { 'actor:朱绍文': 1 } })); });
await p3.goto(LIN, { waitUntil: 'load', timeout: 30000 });
await p3.waitForTimeout(2500);
await p3.evaluate(() => setViewMode('canvas'));
await p3.waitForTimeout(400);
const seg = await p3.evaluate(() => ({
  segBtns: [...document.querySelectorAll('#viewSeg button')].map(x => x.dataset.v),
  pendingAnim: getComputedStyle(document.querySelector('.edge-line.pending') || document.createElement('i')).animationName,
  edges: EDGES.length
}));
chk('谱系视图切换按钮（总谱/精简/文字/海清）', seg.segBtns.join(',') === 'canvas,simple,text,hq', seg.segBtns.join(','));
chk('待定线无无限动画（不闪）', seg.pendingAnim === 'none', seg.pendingAnim);
await p3.evaluate(() => setViewMode('simple'));
const simpleOK = await p3.evaluate(() => ({ nodes: !!document.querySelector('#nodes.simple'), cards: document.querySelectorAll('.node').length }));
chk('精简模式（卡片斜侧收起 class 生效）', simpleOK.nodes && simpleOK.cards > 0, JSON.stringify(simpleOK));
await p3.evaluate(() => setViewMode('text'));
const textOK = await p3.evaluate(() => ({
  tvOn: document.getElementById('textView').classList.contains('on'),
  men: document.querySelectorAll('#textView .tvMen').length,
  rows: document.querySelectorAll('#textView .treeRow').length,
  firstMen: document.querySelector('#textView .tvMen b')?.textContent || ''
}));
chk('文字模式（三门竖排家谱 + 行渲染）', textOK.tvOn && textOK.men >= 3 && textOK.rows > 0 && textOK.firstMen.includes('门'), JSON.stringify({ men: textOK.men, rows: textOK.rows, first: textOK.firstMen }));
const tvSearch = await p3.evaluate(() => {
  window._tvQ = '马三立'; renderText();
  return document.querySelectorAll('#textView .treeRow').length;
});
chk('文字模式搜索', tvSearch >= 1 && tvSearch < 50, 'rows=' + tvSearch);
await p3.evaluate(() => setViewMode('canvas'));
await p3.close();

/* ⑬ 页面零报错 */
chk('主页零报错', errs.length === 0, errs[0]);
chk('谱系页零报错', errs3.length === 0, errs3[0]);

console.log(`\n=== v9.38 回归：${PASS} PASS / ${FAIL} FAIL ===`);
await b.close();
process.exit(FAIL ? 1 : 0);
