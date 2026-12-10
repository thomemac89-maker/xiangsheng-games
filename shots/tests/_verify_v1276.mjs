/* v12.76 打赏通道重做：微信路径保留并做到最好用 · 先选金额再选渠道 · 作者手记 · 留言 · 致谢计数 · 定性声明
   真实渲染路径；xs_tip_log 的写/读先桩掉验证前端契约，再用真云端插一条验证 GRANT/RLS，最后清理。 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:4221';
const ROOT_URL = BASE + '/?sharecode=DGZL52ZCWR';
let fail = 0;
const ok = (n, c, i) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  [' + JSON.stringify(i) + ']' : '')); if (!c) fail++; };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const mk = async (ua) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: ua });
  await c.addInitScript(() => { try { localStorage.setItem('ann_v12490', '1') } catch (e) { } });
  return c;
};
const PC_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
const WX_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40';

/* ---------- 一、普通浏览器（非微信） ---------- */
const ctx = await mk(PC_UA);
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await p.goto(ROOT_URL, { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(9000);

/* 1) 首页作者手记 */
const r1 = await p.evaluate(() => {
  const n = document.getElementById('authorNote');
  return { on: !!n && n.classList.contains('on'), text: (document.getElementById('anText') || {}).textContent || '' };
});
ok('首页出现作者手记', r1.on === true);
ok('作者手记有实际内容', r1.text.length > 20, r1.text.slice(0, 30));

/* 2) 免责声明新增定性条款 */
const r2 = await p.evaluate(() => {
  const txt = document.getElementById('mask').innerText;
  return { hasDecl: /不提供任何付费内容/.test(txt), hasGift: /无偿赠与/.test(txt) };
});
ok('免责声明含「不提供任何付费内容」', r2.hasDecl === true);
ok('免责声明含「无偿赠与」', r2.hasGift === true);
/* 新会话会先弹免责声明，挡在一切之上；先关掉它再测面板层级 */
await p.evaluate(() => { document.getElementById('mask').classList.add('hidden') });

/* 3) 打开打赏面板（force 绕过情感弹窗），检查结构与定性文案 */
await p.evaluate(() => rewardOpen(true));
await p.waitForTimeout(400);
const r3 = await p.evaluate(() => ({
  on: document.getElementById('rewardSheet').classList.contains('on'),
  words: (document.querySelector('#rewardSheet .rwWords') || {}).innerText || '',
  decl: (document.querySelector('#rewardSheet .rwDecl') || {}).innerText || '',
  sign: (document.querySelector('#rewardSheet .rwSign') || {}).textContent || '',
  oldKowtow: document.getElementById('rewardSheet').innerText.includes('磕头'),
  oldCost: document.getElementById('rewardSheet').innerText.includes('算力成本实在不低'),
  teams: ['鸡翅','皮克斯','传奇也如风','身骑白马','语霖铃','多多'].filter(n => document.getElementById('rewardSheet').innerText.includes(n)),
  hasAsk: document.getElementById('rewardSheet').innerText.includes('请我们喝碗茶'),
  hasRate: document.getElementById('rewardSheet').innerText.includes('评级'),
  hasMantra: document.getElementById('rewardSheet').innerText.includes('不换概率'),
  ssr: document.getElementById('rewardSheet').innerText.includes('SSR'),
  manMax: document.getElementById('rewardSheet').innerText.includes('蔓最大的'),
  noPu: document.getElementById('rewardSheet').innerText.includes('谱子'),
  noNums: /两千多张|几十年/.test(document.getElementById('rewardSheet').innerText),
  noChao: /吵/.test(document.getElementById('rewardSheet').innerText + document.getElementById('anText').textContent),
  work: ['考证','各方询问','翻老资料','老照片'].filter(k => document.getElementById('rewardSheet').innerText.includes(k)),
  noDraw: /画卡|画出来|画一张/.test(document.getElementById('rewardSheet').innerText)
}));
ok('打赏面板可打开', r3.on === true);
ok('面板六位成员全部署名', r3.teams.length === 6, r3.teams);
ok('面板署名落款为鸡翅', r3.sign.includes('鸡翅'), r3.sign);
ok('面板正文含「请我们喝碗茶」邀约', r3.hasAsk === true);
ok('面板正文提到评级与维护', r3.hasRate === true);
ok('面板评级写 SSR 不写 S', r3.ssr === true);
ok('面板用「蔓最大的」不用「蔓最多的」', r3.manMax === true);
ok('面板不再出现「谱子」自称', r3.noPu === false);
ok('面板不含「两千多张/几十年」等具体量级', r3.noNums === false);
ok('面板与手记不再出现「吵」（是讨论不是争吵）', r3.noChao === false);
ok('面板写清实际下的功夫（考证/各方询问/翻老资料/老照片）', r3.work.length === 4, r3.work);
ok('面板不称卡是「画的」', r3.noDraw === false);
ok('面板已删除条款式定性段（.rwDecl 空）', r3.decl.trim() === '', r3.decl.slice(0, 40));
ok('面板不再出现「不换概率」式条款语言', r3.hasMantra === false);
ok('旧「磕头」文案已移除', r3.oldKowtow === false);
ok('旧「算力成本实在不低」已移除', r3.oldCost === false);

/* 4) 金额选择联动（点 ¥9.9 → 只有它高亮 + hint 带金额） */
const r4 = await p.evaluate(() => {
  const btns = [...document.querySelectorAll('#rwAmts .rwAmt')];
  btns.find(x => x.dataset.amt === '9.9').click();
  const on = btns.filter(x => x.classList.contains('on')).map(x => x.dataset.amt);
  return { on, hint: document.getElementById('rwAmtHint').innerText, pick: RW_PICK };
});
ok('点 ¥9.9 后只有该档高亮', r4.on.length === 1 && r4.on[0] === '9.9', r4.on);
ok('提示文案回显已选金额', r4.hint.includes('9.9'), r4.hint);
ok('RW_PICK 同步为 9.9', r4.pick === 9.9, r4.pick);

/* 5) 微信路径：标题带金额、三步、位置示意、不加好友 */
const r5 = await p.evaluate(() => {
  rwOpen('wx');
  return {
    zoom: document.getElementById('rwZoom').classList.contains('on'),
    title: document.getElementById('rwzTitle').textContent,
    steps: [...document.querySelectorAll('#rwzSteps .st')].map(x => x.innerText.replace(/\s+/g, ' ').trim()),
    warn: (document.querySelector('#rwzSteps .warn') || {}).innerText || '',
    guides: [...document.querySelectorAll('#rwzSteps .wxGuide .gd .lb')].map(x => x.textContent),
    tip: document.getElementById('rwzTip').innerText,
    imgSrc: (document.querySelector('#rwzImgBox img') || {}).src || ''
  };
});
ok('微信层打开', r5.zoom === true);
ok('微信标题带金额', /微信收款 · ¥9\.9/.test(r5.title), r5.title);
ok('微信仍是 3 步引导', r5.steps.length === 3, r5.steps.length);
ok('第 1 步是长按保存', /长按/.test(r5.steps[0]) && /保存图片/.test(r5.steps[0]), r5.steps[0]);
ok('第 2 步点 + 扫一扫', /扫一扫/.test(r5.steps[1]), r5.steps[1]);
ok('第 3 步点相册', /相册/.test(r5.steps[2]), r5.steps[2]);
ok('有两个位置示意图（首页右上 / 扫一扫右下）', r5.guides.length === 2 && /右上/.test(r5.guides[0]) && /右下/.test(r5.guides[1]), r5.guides);
ok('明确「不用加好友」的提示存在', !/加好友/.test(r5.warn) && /相册/.test(r5.warn), r5.warn.slice(0, 30));
ok('微信二维码图片已加载', /rw_wx\.png/.test(r5.imgSrc), r5.imgSrc.slice(-28));

/* 5b) 层级：全屏二维码层必须真的在最上层（此前 .sheet z-index 190 > .rwZoom 120，用户点开看不到大图） */
const r5b = await p.evaluate(() => {
  const z = (id) => parseInt(getComputedStyle(document.getElementById(id)).zIndex || '0', 10);
  const el = document.elementFromPoint(195, 420);
  const inside = !!el && !!el.closest('#rwZoom');
  return { zoom: z('rwZoom'), sheet: z('rewardSheet'), inside, hit: el ? (el.tagName + '.' + el.className) : '' };
});
ok('二维码层 z-index 高于打赏面板', r5b.zoom > r5b.sheet, r5b);
ok('屏幕中心命中的是二维码层而不是面板', r5b.inside === true, r5b.hit);

/* 6) 支付宝路径（非微信）：按钮显示且带金额 */
await p.evaluate(() => { document.getElementById('rwzClose').click(); rwOpen('ali'); });
const r6 = await p.evaluate(() => ({
  title: document.getElementById('rwzTitle').textContent,
  actOn: document.getElementById('rwzAct').classList.contains('on'),
  actTxt: document.getElementById('rwzAct').textContent,
  tip: document.getElementById('rwzTip').innerText
}));
ok('支付宝标题带金额', /支付宝收款 · ¥9\.9/.test(r6.title), r6.title);
ok('浏览器内显示一键按钮', r6.actOn === true);
ok('按钮文案带金额', /去支付宝付 ¥9\.9/.test(r6.actTxt), r6.actTxt);
ok('提示不再谎称「已带金额」以外的假直达', /金额 ¥9\.9/.test(r6.tip), r6.tip);

/* 7) 留言：桩掉云端，验证提交契约 + 成功后按钮锁死 */
const r7a = await p.evaluate(() => {
  document.getElementById('rwzClose').click();
  window.__stub = { inserts: [], count: 3 };
  const db = cloud.database;
  window.__origFrom = db.from;
  window.__origRpc = db.rpc;
  db.rpc = (name, params) => {
    if (name === 'xs_tip_stat_v1') return Promise.resolve({ data: { today: 1, n7: window.__stub.count, all: 30 }, error: null });
    return window.__origRpc.call(db, name, params);
  };
  db.from = (t) => {
    if (t !== 'xs_tip_log') return window.__origFrom.call(db, t);
    return {
      insert: (row) => { window.__stub.inserts.push(row); return Promise.resolve({ error: null }); },
      select: () => ({ gte: () => Promise.resolve({ data: [], count: window.__stub.count }) })
    };
  };
  document.getElementById('rwMsgToggle').click();
  const opened = document.getElementById('rwMsgForm').classList.contains('on');
  document.getElementById('rwMsgNick').value = '测试义士';
  document.getElementById('rwMsgText').value = '这谱子我常来看';
  document.getElementById('rwMsgSend').click();
  return { opened };
});
ok('点「留句话」展开输入框', r7a.opened === true);
await p.waitForTimeout(700);
const r7b = await p.evaluate(() => ({
  inserts: window.__stub.inserts,
  formOpen: document.getElementById('rwMsgForm').classList.contains('on'),
  toggleTxt: document.getElementById('rwMsgToggle').textContent,
  toggleDis: document.getElementById('rwMsgToggle').disabled
}));
ok('提交进 xs_tip_log', r7b.inserts.length === 1, r7b.inserts.length);
ok('提交字段完整（nick/amt/msg/dev）',
  r7b.inserts[0] && r7b.inserts[0].nick === '测试义士' && r7b.inserts[0].amt === 9.9 && /谱子/.test(r7b.inserts[0].msg || '') && 'dev' in r7b.inserts[0],
  r7b.inserts[0]);
ok('成功后表单收起', r7b.formOpen === false);
ok('成功后按钮变「收到了，谢谢你」并锁死', r7b.toggleTxt.includes('收到了') && r7b.toggleDis === true, r7b.toggleTxt);

/* 8) 致谢计数：今天有 1 位 → 优先报今天；今天 0 位 → 回退七天 */
const r8 = await p.evaluate(async () => { await tipStat(); return document.getElementById('rwStat').innerText; });
ok('今天有人时优先报今天', /今天/.test(r8) && /1/.test(r8), r8);
const r8b = await p.evaluate(async () => {
  const db = cloud.database;
  db.rpc = (n) => n === 'xs_tip_stat_v1' ? Promise.resolve({ data: { today: 0, n7: 3, all: 30 }, error: null }) : Promise.resolve({ data: null, error: null });
  await tipStat(); return document.getElementById('rwStat').innerText;
});
ok('今天没人时回退报七天', /七天/.test(r8b) && /3/.test(r8b), r8b);
const r8c = await p.evaluate(async () => {
  const db = cloud.database;
  db.rpc = (n) => n === 'xs_tip_stat_v1' ? Promise.resolve({ data: { today: 0, n7: 0, all: 0 }, error: null }) : Promise.resolve({ data: null, error: null });
  await tipStat(); return document.getElementById('rwStat').innerText.trim();
});
ok('都没人时整行留白（不显示 0）', r8c === '', r8c);

/* 9) 恢复真实 SDK 后插一条真数据：验证列级 INSERT 权限 + RLS 放行 */
const r9 = await p.evaluate(async () => {
  const db = cloud.database; db.from = window.__origFrom; db.rpc = window.__origRpc;
  try {
    const { error } = await cloud.database.from('xs_tip_log').insert({ nick: '实测', amt: 0.9, msg: '__TEST_v1276__', dev: 'verify' });
    const st = await cloud.database.rpc('xs_tip_stat_v1');
    return { insErr: error ? JSON.stringify(error) : null, stat: st && st.data, rpcErr: st && st.error ? JSON.stringify(st.error) : null };
  } catch (e) { return { throw: String(e).slice(0, 160) } }
});
ok('真云端可写入 xs_tip_log（INSERT 权限 + RLS 生效）', !r9.insErr && !r9.throw, r9.insErr || r9.throw);
ok('统计 RPC 可用且能数到刚写的那条', !!r9.stat && typeof r9.stat.n7 === 'number' && r9.stat.n7 >= 1, r9.stat || r9.rpcErr);

/* 10) 前端读不到任何明细（SELECT 权已全部收回） */
const r10 = await p.evaluate(async () => {
  try {
    const { data, error } = await cloud.database.from('xs_tip_log').select('msg,amt').limit(1);
    return { blocked: !!error || (Array.isArray(data) && data.length === 0), err: error ? String(error.message || '').slice(0, 60) : null, n: (data || []).length };
  } catch (e) { return { blocked: true, err: String(e).slice(0, 60) } }
});
ok('前端读不到留言/金额明细（无 SELECT 权限）', r10.blocked === true, r10);

/* 11) 页面无脚本错误 */
ok('无页面脚本错误', errs.length === 0, errs.slice(0, 2));

await p.evaluate(() => { document.getElementById('rwzClose').click(); document.getElementById('rewardSheet').classList.remove('on'); });
await p.screenshot({ path: 'tests/_v1276_home.png' });
await p.evaluate(() => rewardOpen(true));
await p.waitForTimeout(300);
await p.screenshot({ path: 'tests/_v1276_panel.png' });
await p.evaluate(() => rwOpen('wx'));
await p.waitForTimeout(300);
await p.screenshot({ path: 'tests/_v1276_wx.png' });
await ctx.close();

/* ---------- 二、微信内 UA：支付宝按钮必须藏起来、并给出浏览器打开指引 ---------- */
const c2 = await mk(WX_UA);
const p2 = await c2.newPage();
const errs2 = [];
p2.on('pageerror', e => errs2.push(String(e).slice(0, 200)));
await p2.goto(ROOT_URL, { waitUntil: 'load', timeout: 180000 });
await p2.waitForTimeout(9000);
const r12 = await p2.evaluate(() => {
  rewardOpen(true); rwOpen('ali');
  return {
    inWx: IN_WX,
    actOn: document.getElementById('rwzAct').classList.contains('on'),
    tip: document.getElementById('rwzTip').innerText
  };
});
ok('微信 UA 识别生效', r12.inWx === true);
ok('微信内不显示支付宝按钮（避免死路）', r12.actOn === false);
ok('微信内给出「在浏览器打开」指引', /在浏览器打开/.test(r12.tip), r12.tip);
const r13 = await p2.evaluate(() => {
  document.getElementById('rwzClose').click(); rwOpen('wx');
  return document.querySelectorAll('#rwzSteps .st').length;
});
ok('微信内微信路径仍完整可用', r13 === 3, r13);
ok('微信 UA 无脚本错误', errs2.length === 0, errs2.slice(0, 2));
await p2.screenshot({ path: 'tests/_v1276_wx_ua.png' });
await c2.close();

await b.close();
console.log(fail ? `FAIL total=${fail}` : 'ALL PASS');
process.exit(fail ? 1 : 0);
