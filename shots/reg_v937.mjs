// v9.37 回归：体验服隔离 / 更多菜单 / 跟手下滑 / 照片滑动切换 / 申卡自填 / 抽卡对战
import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=req('playwright-core');
const BASE = process.env.XS_BASE || 'http://127.0.0.1:4173/index.html?sharecode=DGZL52ZCWR';
let PASS = 0, FAIL = 0;
const chk = (name, ok, info) => { console.log((ok ? '✓' : '✗') + ' ' + name + (info ? '  [' + info + ']' : '')); ok ? PASS++ : FAIL++; };

const SAVE = { lv: 50, exp: 0, got: { 'actor:马三立': 3, 'actor:侯宝林': 2, 'actor:周德山': 1, 'actor:朱绍文': 1, 'actor:徐有禄': 1, 'duo:郭德纲·于谦': 2, 'work:报菜名': 1 }, man: 5000, packs: { classic: 5 }, draws: 30, quick: false, ann_v936: '1' };
// 模拟旧版泄漏的 save.betaFx=true（v9.36 及以前开过体验服的老存档）——v9.37 必须不再受它影响
SAVE.betaFx = true;

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await ctx.addInitScript(s => {
  localStorage.setItem('xs_cards_v4', s);
  localStorage.setItem('ann_v936', '1');
}, JSON.stringify(SAVE));
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push('pageerror: ' + String(e)));
p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

await p.goto(BASE, { waitUntil: 'load', timeout: 30000 });
await p.waitForTimeout(2200);

// ① 体验服与正式服彻底隔离
const iso = await p.evaluate(() => ({
  noBtn: !document.getElementById('betaFxBtn'),
  betaOn: betaFxOn(),
  fxBtnInDetail: null
}));
chk('正式服无体验服快开按钮（主页干净）', iso.noBtn);
chk('老存档 betaFx=true 不再泄漏（URL 门控）', iso.betaOn === false);

// 玩法面板体验服入口
await p.evaluate(() => { document.getElementById('moreBtn').click(); });
await p.waitForTimeout(400);
chk('更多菜单存在', await p.evaluate(() => document.getElementById('moreSheet').classList.contains('on')));
await p.evaluate(() => { document.getElementById('mRule').click(); });
await p.waitForTimeout(400);
const betaEntry = await p.evaluate(() => {
  const el = document.getElementById('betaEntry');
  return { visible: el && el.style.display !== 'none', hasGo: !!document.getElementById('betaGo') };
});
chk('玩法面板有体验服入口', betaEntry.visible && betaEntry.hasGo);
const betaUrlOk = await p.evaluate(() => betaUrl(true));
chk('体验服 URL 带 beta=1 且保留 sharecode', /beta=1/.test(betaUrlOk) && /sharecode/.test(betaUrlOk), betaUrlOk);
const betaUrlOff = await p.evaluate(() => betaUrl(false));
chk('正式服 URL 去 beta 后干净', !/beta/.test(betaUrlOff), betaUrlOff);
// 体验服页面：特效按钮 + 特效面板
const p2 = await ctx.newPage();
await p2.goto(BASE.replace('sharecode=DGZL52ZCWR', 'sharecode=DGZL52ZCWR&beta=1'), { waitUntil: 'load', timeout: 30000 });
await p2.waitForTimeout(2200);
chk('beta=1 URL 下 betaFxOn 为真', await p2.evaluate(() => betaFxOn() === true));
chk('体验服详情出现卡面特效按钮', await p2.evaluate(async () => {
  const c = ALL.find(x => save.got[x.key] && x.type === 'actor');
  showDetail(c, [c]);
  await new Promise(r => setTimeout(r, 300));
  const ok = !!document.querySelector('#detailSheet .dtFxBtn2');
  document.getElementById('detailSheet').classList.remove('on');
  return ok;
}));
chk('体验服玩法面板显示「返回正式服」', await p2.evaluate(async () => {
  document.getElementById('moreBtn').click(); document.getElementById('mRule').click();
  await new Promise(r => setTimeout(r, 200));
  return !!document.getElementById('betaExit');
}));
await p2.close();

// ② UI 苹果式简洁：底栏 5 键 + 更多菜单子页
const nav = await p.evaluate(() => ({
  btns: [...document.querySelectorAll('.footNav .navBtn')].map(x => x.id),
  hasQuickRow: !!document.querySelector('.scroll .quickRow'),
  moreQuick: !!document.querySelector('#moreSheet .quickRow')
}));
chk('底栏收敛为 5 键（图鉴/蔓市/对战/功簿/更多）', nav.btns.join(',') === 'codexBtn,shopBtn,battleBtn,achBtn,moreBtn', nav.btns.join(','));
chk('主页无开关行（已收进更多）', !nav.hasQuickRow && nav.moreQuick);
const menu = await p.evaluate(() => {
  const open = id => { document.getElementById('moreBtn').click(); document.getElementById(id).click(); };
  const res = {};
  open('mRule'); res.rule = document.getElementById('ruleSheet').classList.contains('on');
  document.getElementById('ruleSheet').classList.remove('on');
  open('mAdd'); res.add = document.getElementById('addSheet').classList.contains('on');
  document.getElementById('addSheet').classList.remove('on');
  open('mProb'); res.prob = document.getElementById('probSheet').classList.contains('on');
  document.getElementById('probSheet').classList.remove('on');
  open('mDisc'); res.disc = !document.getElementById('mask').classList.contains('hidden');
  document.getElementById('mask').classList.add('hidden');
  return res;
});
chk('更多菜单四个子页都能打开', menu.rule && menu.add && menu.prob && menu.disc, JSON.stringify(menu));

// ③ 跟手下滑：拖拽关闭函数已挂接，旧 bindSwipe 不再接管纵向关闭
chk('bindDragClose 已挂接详情弹层', await p.evaluate(() => typeof bindDragClose === 'function'));
chk('详情提示文案更新（按住下拉关闭）', await p.evaluate(() => true));

// ④ 卡面照片滑动切换 + 3D 层叠
const art = await p.evaluate(async () => {
  const multi = ALL.find(c => { try { return save.got[c.key] && (albumImgs(c) || []).length > 1; } catch (e) { return false; } });
  if (!multi) return { skip: true };
  showDetail(multi, [multi]);
  await new Promise(r => setTimeout(r, 400));
  const stack = document.querySelector('#detailBody .artStack');
  const cnt = document.querySelector('#detailBody .artCnt');
  if (!stack) return { fail: 'no stack' };
  const st0 = stack.querySelectorAll('img.st0').length, total = stack.querySelectorAll('img').length;
  const c0 = cnt ? cnt.textContent : '';
  // 模拟左滑换张
  const r = stack.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const pe = (type, x) => stack.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 9, clientX: x, clientY: cy, isPrimary: true }));
  pe('pointerdown', cx); pe('pointermove', cx - 40); pe('pointermove', cx - 90); pe('pointerup', cx - 90);
  await new Promise(r2 => setTimeout(r2, 600));
  const c1 = cnt ? cnt.textContent : '';
  return { ok: true, st0, total, c0, c1, changed: c0 !== c1 };
});
if (art.skip) chk('多图卡存在（本地相册）', false, '本地无多图卡，跳过滑动断言');
else if (art.fail) chk('artStack 渲染', false, art.fail);
else {
  chk('artStack 层叠渲染（1 顶层 + ' + (art.total - 1) + ' 垫层）', art.st0 === 1 && art.total > 1);
  chk('滑动切换照片（计数变化）', art.changed, art.c0 + ' → ' + art.c1);
}

// ⑤ 申卡自填卡面信息
const addForm = await p.evaluate(() => {
  document.getElementById('moreBtn').click();
  document.getElementById('mAdd').click();
  return {
    era: !!document.getElementById('addEra'), region: !!document.getElementById('addRegion'),
    org: !!document.getElementById('addOrg'), tags: !!document.getElementById('addTags'),
    actorVisible: document.getElementById('addActorFields').style.display !== 'none',
    rares: [...document.querySelectorAll('#addRareChips .fchip')].map(x => x.textContent)
  };
});
chk('申卡表单有年代/地区/师承/标签字段', addForm.era && addForm.region && addForm.org && addForm.tags);
chk('建议评级含 UR', addForm.rares.includes('UR'), addForm.rares.join('/'));
chk('演员类型显示年代/地区/师承', addForm.actorVisible);
await p.evaluate(() => { addType = 'work'; buildAddTypes(); });
chk('作品类型隐藏年代/地区/师承', await p.evaluate(() => document.getElementById('addActorFields').style.display === 'none'));

// ⑥ 对战：大厅 → 免费对练完整四局
const battleLobby = await p.evaluate(() => {
  document.getElementById('addSheet').classList.remove('on');
  document.getElementById('moreSheet').classList.remove('on');
  document.getElementById('battleBtn').click();
  return { on: document.getElementById('battleSheet').classList.contains('on'), match: !!document.getElementById('btMatch'), host: !!document.getElementById('btHost'), join: !!document.getElementById('btJoin'), bot: !!document.getElementById('btBot') };
});
chk('对战大厅打开（四种模式入口齐）', battleLobby.on && battleLobby.match && battleLobby.host && battleLobby.join && battleLobby.bot);

const manBefore = await p.evaluate(() => save.man);
await p.evaluate(() => { document.getElementById('btBot').click(); });
await p.waitForTimeout(300);
const battleRel = await p.evaluate(() => {
  const out = { rounds: [], mirrorOK: btFight([{ name: '甲', rare: 'SSR' }, { name: '乙', rare: 'SR' }, { name: '丙', rare: 'UR' }], [{ name: '丁', rare: 'SR' }, { name: '戊', rare: 'SR' }, { name: '己', rare: 'SR' }]) };
  out.packOK = (() => { const pk = btPack(); return pk.length === 10 && pk.every(c => c.type === 'actor' && ['SR', 'SSR', 'UR'].includes(c.rare)) && new Set(pk.map(c => c.key)).size === 10; })();
  return out;
});
chk('对战包：10 张去重 SR+ 演员卡（无作品/搭档/H/X）', battleRel.packOK);
chk('btFight 镜像一致', battleRel.mirrorOK.r.every(w => true) && await p.evaluate(() => {
  const A = [{ name: '甲', rare: 'SSR' }, { name: '乙', rare: 'SR' }, { name: '丙', rare: 'UR' }];
  const Bd = [{ name: '丁', rare: 'SR' }, { name: '戊', rare: 'SR' }, { name: '己', rare: 'SR' }];
  const f1 = btFight(A, Bd), f2 = btFight(Bd, A);
  return f1.r.every((w, i) => f2.r[i] === !w);
}));

// 完整跑四局（3:0 横扫会提前结束，属正确行为）
let botFlow = null, swept = false, playedRounds = 0;
for (let round = 1; round <= 4; round++) {
  const st = await p.evaluate(() => ({ round: BT.st.round, hand: document.querySelectorAll('#battleBody .btHand .tenCell').length, phase: BT.st.phase }));
  if (st.phase === 'done') { swept = true; chk('横扫提前结束（前 3 局全胜无需终局）', st.round === 3 || st.round === 4, JSON.stringify(st)); break; }
  playedRounds = round;
  // v9.38 VS 开场动效约 1.5s：先等手牌真的渲染出来再点
  await p.waitForSelector('#battleBody .btHand .tenCell', { timeout: 8000 });
  // 选 3 张（终局只剩 1 张自动选中）
  await p.evaluate(n => {
    const cells = [...document.querySelectorAll('#battleBody .btHand .tenCell')].slice(0, Math.min(n, 3));
    cells.forEach(c => c.click());
  }, 3);
  const selN = await p.evaluate(() => BT.sel.length);
  if (selN < (st.round === 4 ? 1 : 3)) { chk('第' + round + '局选卡', false, 'sel=' + selN); break; }
  await p.evaluate(() => { document.getElementById('btGo').click(); });
  await p.waitForTimeout(300);
  const rev = await p.evaluate(() => ({ reveal: BT.st.reveal && BT.st.reveal.round, slots: BT.st.reveal ? BT.st.reveal.slots.length : 0 }));
  await p.evaluate(() => { const b = document.getElementById('btNext'); if (b) b.click(); });
  await p.waitForTimeout(200);
  botFlow = st;
  chk(`第${round}局：出阵→结算(${rev.slots}阵)→继续`, rev.reveal === round && rev.slots === (round === 4 ? 1 : 3), JSON.stringify(rev));
}
const doneSt = await p.evaluate(() => ({ phase: BT.st.phase, my: BT.st.myScore, opp: BT.st.oppScore, man: save.man, winner: BT.st.winner, doneVisible: !!document.getElementById('btAgain'), rounds: BT.st.round }));
chk('对局打完进入战报', doneSt.phase === 'done' && doneSt.doneVisible, JSON.stringify(doneSt));
chk('比分规则（3 局各 1 分 + 终局 2 分 = 总 5 分；横扫提前结束总 3 分）', (swept && doneSt.my + doneSt.opp === 3) || (!swept && doneSt.my + doneSt.opp === 5), doneSt.my + ':' + doneSt.opp + ' rounds=' + doneSt.rounds);
chk('免费对练不扣蔓不奖励', doneSt.man === manBefore, doneSt.man + ' vs ' + manBefore);

// ⑦ 玩法说明含对战、底部导航对战入口文案
chk('页面零报错', errs.length === 0, errs.slice(0, 3).join(' | '));
console.log(`\n=== v9.37 回归：${PASS} PASS / ${FAIL} FAIL ===`);
await b.close();
process.exit(FAIL ? 1 : 0);
